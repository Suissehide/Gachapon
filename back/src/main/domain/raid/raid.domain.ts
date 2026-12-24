import Boom from '@hapi/boom'

import { errorMessage } from '../../infra/i18n/error-messages'
import { getCurrentLocale } from '../../infra/i18n/locale-context'
import type { PostgresOrm } from '../../infra/orm/postgres-client'
import type { TeamRepository } from '../../infra/orm/repositories/team.repository'
import type { TeamMemberRepository } from '../../infra/orm/repositories/team-member.repository'
import type { RaidAttackEvent, WsManager } from '../../interfaces/ws/ws-manager'
import type { Config } from '../../types/application/config'
import type { IocContainer } from '../../types/application/ioc'
import type {
  IRaidDomain,
  RaidAttackResult,
  RaidContribution,
  RaidHistoryEntry,
  RaidMemberStatsView,
  RaidTeamBadge,
  RaidTierView,
  RaidView,
} from '../../types/domain/raid/raid.domain.interface'
import type { TeamWithMembers } from '../../types/domain/team/team.types'
import type { ITeamProgressionDomain } from '../../types/domain/team-progression/team-progression.domain.interface'
import type { ConfigServiceInterface } from '../../types/infra/config/config.service.interface'
import type { PrimaTransactionClient } from '../../types/infra/orm/client'
import type {
  IRaidRepository,
  RaidTierWithReward,
  TeamRaidWithBoss,
} from '../../types/infra/orm/repositories/raid.repository.interface'
import type { StorageClientInterface } from '../../types/infra/storage/storage-client'
import type { Logger } from '../../types/utils/logger'
import { resolveEnemyImageUrl } from '../campaign/enemy-appearance'
import type { CombatStatsBaseline } from '../combat/combat-stats.domain'
import type { CombatTeamTx } from '../combat/combat-team.tx'
import { RAID_TEAM_KEY } from '../combat/combat-team-keys'
import { DEFAULT_BOARD } from '../combat/grid/board'
import { seatUnits } from '../combat/grid/formation'
import { gridDamageTo } from '../combat/grid/grid-damage-log'
import {
  type GridUnit,
  simulateGridBattle,
} from '../combat/grid/grid-simulator'
import { buildPlayerGridUnits } from '../combat/grid/player-units'
import { type BoardView, boardView } from '../content/monsters/encounter-boards'
import { nameEncounter } from '../content/monsters/encounter-names'
import { encounterPower, raidEncounter } from '../content/monsters/encounters'
import { withSpellLines } from '../content/spells/describe-spell'
import {
  SET_BONUS_CONFIG_KEYS,
  setBonusesFromConfig,
} from '../equipment/set-bonuses'
import { retryOnSerialization } from '../shared/retry-serialization'
import { MAX_TEAMS_PER_USER } from '../team/team.domain'
import { perkEffect } from '../team-progression/team-progression-rules'
import type { TowerElement } from '../tower/tower-slots'
import {
  attacksRemaining,
  crossedTiers,
  maxPaidRaidAttacks,
  nextRaidLevel,
  RAID_BOSS_SIM_HP,
  RAID_BOSS_UNIT_ID,
  raidElementForWeek,
  raidMaxHp,
  raidPct,
  raidWeekEndsAt,
  raidWeekKey,
  utcDayStart,
} from './raid-rules'

function tierView(tier: RaidTierWithReward, reached: boolean): RaidTierView {
  return {
    pct: tier.pct,
    reached,
    reward: {
      tokens: tier.reward.tokens,
      dust: tier.reward.dust,
      gold: tier.reward.gold,
      xp: tier.reward.xp,
      cardRarity: tier.reward.cardRarity,
    },
  }
}

export class RaidDomain implements IRaidDomain {
  readonly #configService: ConfigServiceInterface
  readonly #config: Config
  readonly #storageClient: StorageClientInterface
  readonly #teamRepository: TeamRepository
  readonly #teamMemberRepository: TeamMemberRepository
  readonly #raidRepository: IRaidRepository
  readonly #postgresOrm: PostgresOrm
  readonly #wsManager: WsManager
  readonly #logger: Logger
  readonly #teamProgressionDomain: ITeamProgressionDomain
  readonly #combatTeamTx: CombatTeamTx

  constructor({
    configService,
    config,
    storageClient,
    teamRepository,
    teamMemberRepository,
    raidRepository,
    postgresOrm,
    wsManager,
    logger,
    teamProgressionDomain,
    combatTeamTx,
  }: IocContainer) {
    this.#configService = configService
    this.#config = config
    this.#storageClient = storageClient
    this.#teamRepository = teamRepository
    this.#teamMemberRepository = teamMemberRepository
    this.#raidRepository = raidRepository
    this.#postgresOrm = postgresOrm
    this.#teamProgressionDomain = teamProgressionDomain
    this.#wsManager = wsManager
    this.#logger = logger
    this.#combatTeamTx = combatTeamTx
  }

  async getRaid(
    teamId: string,
    userId: string,
    now: Date = new Date(),
  ): Promise<RaidView> {
    const team = await this.#requireMembership(teamId, userId)
    const raid = await this.#ensureRaid(team, now)
    return this.#buildView(raid, team, userId, now)
  }

  /** Le plateau du raid, l'équipe du joueur placée et le boss, avant l'attaque. */
  async prepare(
    teamId: string,
    userId: string,
  ): Promise<{ board: BoardView; teamA: GridUnit[]; teamB: GridUnit[] }> {
    const team = await this.#requireMembership(teamId, userId)
    const raid = await this.#ensureRaid(team, new Date())
    const cfg = await this.#configService.getMany(
      'combat.baseCritRate',
      'combat.baseCritDmg',
      'combat.baseArmorPen',
      'combat.baseLifesteal',
      ...SET_BONUS_CONFIG_KEYS,
    )
    const { teamUnits } = await this.#postgresOrm.executeWithTransactionClient(
      (tx) =>
        this.#buildPlayerTeam(tx, userId, {
          baseStats: {
            critRate: cfg['combat.baseCritRate'],
            critDmg: cfg['combat.baseCritDmg'],
            armorPen: cfg['combat.baseArmorPen'],
            lifesteal: cfg['combat.baseLifesteal'],
          },
          setDefs: setBonusesFromConfig(cfg),
        }),
    )
    const locale = getCurrentLocale() === 'EN' ? 'en' : 'fr'
    return {
      board: boardView(DEFAULT_BOARD),
      teamA: withSpellLines(
        seatUnits(teamUnits, DEFAULT_BOARD.deployA),
        locale,
      ),
      teamB: withSpellLines([this.#buildBossUnit(raid.boss)], locale),
    }
  }

  async getContributions(
    teamId: string,
    userId: string,
  ): Promise<RaidContribution[]> {
    const team = await this.#requireMembership(teamId, userId)
    const raid = await this.#ensureRaid(team, new Date())
    return this.#contributions(raid.id, team)
  }

  /**
   * Une attaque = une bataille à tours limités contre le boss (PV simulés
   * infinis). Les dégâts infligés sont retirés de la barre commune, dans
   * une transaction Serializable (deux coéquipiers peuvent attaquer en
   * même temps). Les lots des paliers atteints sont donnés à TOUS les
   * participants en une insertion idempotente (unicité
   * [userId, source, sourceId]), ce qui couvre aussi le rattrapage d'un
   * membre arrivé après un palier.
   */
  async attack(
    teamId: string,
    userId: string,
    now: Date = new Date(),
  ): Promise<RaidAttackResult> {
    const team = await this.#requireMembership(teamId, userId)
    // `ensured` et pas `raid` : la transaction ci-dessous déclare déjà un
    // `raid`, la ligne rechargée sous verrou. Deux noms distincts pour deux
    // lectures distinctes.
    const ensured = await this.#ensureRaid(team, now)
    const raidId = ensured.id
    // AVANT la transaction : une création de `Reward` dedans lèverait un
    // P2002 non rattrapé par `retryOnSerialization` (qui ne voit que P2034).
    await this.#tiersFor(ensured.level)

    // Config lue AVANT la transaction (pas d'I/O async étranger dans un tx
    // Serializable) — même motif que tower.domain#fight.
    //
    // `raidAttacksBonusForTeam(teamId)`, PAS `effectsForUser(userId)` : ce
    // quota mord sur les PV du boss de CETTE équipe, calibrés par membre.
    // Le scoper au joueur laisserait un rang acheté dans une équipe A
    // apporter des attaques en plus sur le boss d'une équipe B qui n'a
    // jamais investi un point. Même raison pour `used`, compté sur le raid
    // et non sur le joueur : les PV supposent que chaque membre dispose de
    // ses attaques, et les lots de palier se gagnent déjà DANS une équipe
    // (clé `raid.id` plus bas). Un joueur de trois équipes a donc trois
    // quotas, bornés par MAX_TEAMS_PER_USER.
    const [cfg, raidBonus] = await Promise.all([
      this.#configService.getMany(
        'combat.baseCritRate',
        'combat.baseCritDmg',
        'combat.baseArmorPen',
        'combat.baseLifesteal',
        'raid.attacksPerDay',
        'raid.attackGold',
        'raid.attackDust',
        'teamPerk.raid.perRank',
        'teamPerk.raid.maxRank',
        ...SET_BONUS_CONFIG_KEYS,
      ),
      this.#teamProgressionDomain.raidAttacksBonusForTeam(teamId),
    ])
    const setDefs = setBonusesFromConfig(cfg)
    const baseStats: CombatStatsBaseline = {
      critRate: cfg['combat.baseCritRate'],
      critDmg: cfg['combat.baseCritDmg'],
      armorPen: cfg['combat.baseArmorPen'],
      lifesteal: cfg['combat.baseLifesteal'],
    }
    const perDay = cfg['raid.attacksPerDay'] + raidBonus
    const maxPaidPerDay = maxPaidRaidAttacks({
      attacksPerDay: cfg['raid.attacksPerDay'],
      maxBonus: perkEffect(
        'raid',
        cfg['teamPerk.raid.maxRank'],
        cfg['teamPerk.raid.perRank'],
        cfg['teamPerk.raid.maxRank'],
      ),
      maxTeams: MAX_TEAMS_PER_USER,
    })

    const outcome = await retryOnSerialization(() =>
      this.#postgresOrm.executeWithTransactionClient(
        async (tx): Promise<RaidAttackResult> => {
          const raid = await tx.teamRaid.findUnique({
            where: { id: raidId },
            include: { boss: true },
          })
          if (!raid) {
            throw Boom.notFound(errorMessage('raid.notFound'))
          }
          // Un boss mort reste attaquable UNE fois par membre qui n'a pas
          // encore frappé ce raid : le coup n'inflige rien (dégâts plafonnés
          // aux 0 PV restants) mais l'inscrit parmi les participants, donc
          // lui vaut tous les paliers franchis. Sans cela, un kill le
          // premier jour privait le reste de l'équipe de toute la semaine.
          const prior = await tx.raidAttack.count({
            where: { raidId: raid.id, userId },
          })
          if ((raid.killedAt || raid.hp <= 0) && prior > 0) {
            throw Boom.conflict(errorMessage('raid.bossAlreadyDefeated'))
          }

          const used = await tx.raidAttack.count({
            where: {
              raidId: raid.id,
              userId,
              createdAt: { gte: utcDayStart(now) },
            },
          })
          if (used >= perDay) {
            throw Boom.tooManyRequests(errorMessage('raid.noAttacksLeftToday'))
          }

          const { userCardIds, teamUnits: placed } =
            await this.#buildPlayerTeam(tx, userId, {
              baseStats,
              setDefs,
            })

          // Le placement hérité de la campagne peut venir d'un plateau plus
          // large : l'équipe est rassise sur celui du raid.
          const teamUnits = seatUnits(placed, DEFAULT_BOARD.deployA)
          const bossUnit = this.#buildBossUnit(raid.boss)

          const seed = `${userId}:raid:${raid.id}:${now.getTime()}`
          // Règles par défaut du moteur : celles du réglage du contenu.
          // Le combat dure jusqu'à la mort de l'équipe ou la limite de temps.
          const sim = simulateGridBattle({
            board: DEFAULT_BOARD,
            teamA: teamUnits,
            teamB: [bossUnit],
            seed,
          })

          const hpBefore = Number(raid.hp)
          const maxHp = Number(raid.maxHp)
          // On ne comptabilise jamais l'overkill (non-objectif de la spec) :
          // les dégâts enregistrés sont plafonnés aux PV restants avant le
          // coup, pour que hpAfter === hpBefore - damage reste toujours vrai
          // et que la somme des contributions ne dépasse jamais la barre.
          const damage = Math.min(
            Math.round(
              gridDamageTo(sim.log, RAID_BOSS_UNIT_ID, { fromSide: 'A' }),
            ),
            hpBefore,
          )
          const hpAfter = hpBefore - damage
          const killed = hpBefore > 0 && hpAfter === 0

          await tx.teamRaid.update({
            where: { id: raid.id },
            data: { hp: hpAfter, ...(killed ? { killedAt: now } : {}) },
          })
          // Toujours enregistrée, même à 0 dégât : consomme le quota du
          // jour et rend le joueur participant, donc éligible aux paliers.
          await tx.raidAttack.create({
            data: { raidId: raid.id, userId, damage, seed, userCardIds },
          })
          const attackReward = await this.#payAttackInTx(tx, userId, now, {
            gold: cfg['raid.attackGold'],
            dust: cfg['raid.attackDust'],
            maxPerDay: maxPaidPerDay,
          })

          const newTiers = await this.#grantCrossedTiers(
            tx,
            { id: raid.id, weekKey: raid.weekKey, level: raid.level, maxHp },
            userId,
            hpBefore,
            hpAfter,
            prior === 0,
          )

          return {
            board: boardView(DEFAULT_BOARD),
            durationMs: sim.durationMs,
            log: sim.log,
            teamA: teamUnits,
            teamB: [bossUnit],
            damage,
            hpBefore,
            hpAfter,
            maxHp,
            killed,
            newTiers,
            attackReward,
            attacksRemainingToday: attacksRemaining(used + 1, perDay),
          }
        },
        { isolationLevel: 'Serializable' },
      ),
    )

    // Après commit : la barre bouge en direct chez les coéquipiers connectés.
    // Rien à pousser pour un coup sur un boss déjà mort.
    if (outcome.hpBefore === 0) {
      return outcome
    }
    const attacker = team.members.find((m) => m.userId === userId)?.user
    const event: RaidAttackEvent = {
      type: 'raid:attack',
      teamId,
      raidId,
      hp: outcome.hpAfter,
      maxHp: outcome.maxHp,
      attacker: {
        id: userId,
        username:
          attacker?.username ?? errorMessage('wagers.unknownPlayerFallback'),
      },
      damage: outcome.damage,
      killed: outcome.killed,
    }
    for (const member of team.members) {
      this.#wsManager.notify(member.userId, event)
    }

    return outcome
  }

  /**
   * Gain fixe d'une attaque, nul au-delà de `maxPerDay` dans la journée.
   *
   * Compté sur le JOUEUR : dissoudre une équipe emporte son raid et ses
   * attaques (cascade), donc créer, attaquer et dissoudre en boucle rendait
   * un quota neuf à chaque tour.
   */
  async #payAttackInTx(
    tx: PrimaTransactionClient,
    userId: string,
    now: Date,
    pay: { gold: number; dust: number; maxPerDay: number },
  ): Promise<{ gold: number; dust: number }> {
    const today = utcDayStart(now)
    const { raidPaidDay, raidPaidCount } = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { raidPaidDay: true, raidPaidCount: true },
    })
    const paidToday =
      raidPaidDay?.getTime() === today.getTime() ? raidPaidCount : 0
    if (paidToday >= pay.maxPerDay) {
      return { gold: 0, dust: 0 }
    }
    await tx.user.update({
      where: { id: userId },
      data: {
        gold: { increment: pay.gold },
        dust: { increment: pay.dust },
        raidPaidDay: today,
        raidPaidCount: paidToday + 1,
      },
    })
    return { gold: pay.gold, dust: pay.dust }
  }

  /**
   * Équipe de raid du joueur, prête pour la simulation. Refuse une équipe
   * vide ou dont aucune carte n'appartient au joueur.
   */
  async #buildPlayerTeam(
    tx: PrimaTransactionClient,
    userId: string,
    opts: {
      baseStats: CombatStatsBaseline
      setDefs: ReturnType<typeof setBonusesFromConfig>
    },
  ): Promise<{ userCardIds: string[]; teamUnits: GridUnit[] }> {
    const { userCardIds, cells } = await this.#combatTeamTx.resolveIdsInTx(
      tx,
      userId,
      RAID_TEAM_KEY,
    )
    if (userCardIds.length === 0) {
      throw Boom.badRequest(errorMessage('combat.noTeamComposed'))
    }
    const teamUnits = await buildPlayerGridUnits(tx, {
      userId,
      userCardIds,
      cells,
      ...opts,
      publicUrl: (key) => this.#storageClient.publicUrl(key),
    })
    if (teamUnits.length === 0) {
      throw Boom.badRequest(errorMessage('combat.cardsNotOwnedByPlayer'))
    }
    return { userCardIds, teamUnits }
  }

  /** Illustration du boss, lue sur sa ligne en base. */
  #bossImageUrl(boss: { appearance: string | null }): string | null {
    return resolveEnemyImageUrl(
      boss.appearance,
      (key) => this.#storageClient.publicUrl(key),
      this.#config.isDevelopment ? 'staging/' : '',
    )
  }

  /**
   * Le boss de l'élément sur la grille, aux PV sans fond : la barre du raid
   * vit en base, le combat ne fait que mesurer des dégâts.
   */
  #buildBossUnit(boss: {
    name: string
    element: string
    appearance: string | null
  }): GridUnit {
    const [unit] = nameEncounter(
      raidEncounter(boss.element as TowerElement, RAID_BOSS_SIM_HP),
      getCurrentLocale(),
    )
    if (!unit) {
      throw Boom.badImplementation(errorMessage('raid.invalidBossSpec'))
    }
    return { ...unit, name: boss.name, imageUrl: this.#bossImageUrl(boss) }
  }

  /**
   * Verse aux participants les paliers franchis (idempotent) et renvoie
   * ceux que ce coup vient de franchir — ou, pour la PREMIÈRE attaque du
   * joueur sur ce raid, tous ceux qu'il vient de recevoir en rattrapage.
   * Vide si l'attaquant a épuisé ses raids payés de la semaine.
   */
  async #grantCrossedTiers(
    tx: PrimaTransactionClient,
    raid: { id: string; weekKey: string; level: number; maxHp: number },
    attackerId: string,
    hpBefore: number,
    hpAfter: number,
    firstAttack: boolean,
  ): Promise<RaidTierView[]> {
    const tiers = await tx.raidTier.findMany({
      where: { level: raid.level },
      include: { reward: true },
      orderBy: { pct: 'asc' },
    })
    const before = crossedTiers(raid.maxHp - hpBefore, raid.maxHp, tiers)
    const after = crossedTiers(raid.maxHp - hpAfter, raid.maxHp, tiers)
    if (after.length > 0) {
      const participants = await tx.raidAttack.findMany({
        where: { raidId: raid.id },
        distinct: ['userId'],
        select: { userId: true },
      })
      // Clé sur le RAID (raid.id), qui est unique par équipe ET par
      // semaine : les lots de palier se gagnent DANS une équipe, donc un
      // joueur qui joue le raid de plusieurs équipes les gagne dans
      // chacune. Avec la contrainte unique [userId, source, sourceId], un
      // palier donné d'un raid donné n'est jamais versé deux fois, et un
      // joueur arrivé après coup reçoit d'un coup tous les paliers déjà
      // franchis.
      //
      // Le cumul est borné à MAX_TEAMS_PER_USER raids DISTINCTS par
      // semaine, compté sur les lots déjà versés et non sur les équipes :
      // une équipe supprimée emporte son raid et ses attaques (cascade),
      // donc créer, tuer, dissoudre et recréer une équipe offrait un boss
      // neuf de niveau 0 et des lots neufs à chaque cycle. La semaine est
      // dans la clé pour que ce comptage ne dépende d'aucune ligne
      // supprimable.
      const weekPrefix = `${raid.weekKey}:`
      const held = await tx.userReward.findMany({
        where: {
          userId: { in: participants.map((p) => p.userId) },
          source: 'RAID',
          sourceId: { startsWith: weekPrefix },
        },
        select: { userId: true, sourceId: true },
      })
      const raidsByUser = new Map<string, Set<string>>()
      for (const r of held) {
        const raidId = (r.sourceId ?? '').split(':')[1] ?? ''
        const set = raidsByUser.get(r.userId) ?? new Set<string>()
        set.add(raidId)
        raidsByUser.set(r.userId, set)
      }
      const eligible = participants.filter((p) => {
        const raids = raidsByUser.get(p.userId)
        return !raids || raids.has(raid.id) || raids.size < MAX_TEAMS_PER_USER
      })
      await tx.userReward.createMany({
        data: eligible.flatMap((p) =>
          after.map((t) => ({
            userId: p.userId,
            rewardId: t.rewardId,
            source: 'RAID' as const,
            sourceId: `${weekPrefix}${raid.id}:${t.pct}`,
          })),
        ),
        skipDuplicates: true,
      })
      if (!eligible.some((p) => p.userId === attackerId)) {
        return []
      }
    }
    const beforePcts = new Set(before.map((t) => t.pct))
    return after
      .filter((t) => firstAttack || !beforePcts.has(t.pct))
      .map((t) => tierView(t, true))
  }

  /**
   * Le raid EN COURS de plusieurs équipes, réduit à ce qu'une liste
   * affiche. Aucune création paresseuse ici, contrairement à `getRaid` :
   * afficher la liste de ses équipes ne doit pas ouvrir trois raids et
   * figer leurs PV sur l'effectif du moment. Une équipe sans raid cette
   * semaine est simplement absente de la Map.
   */
  async currentRaidBadges(
    teamIds: string[],
    now: Date = new Date(),
  ): Promise<Map<string, RaidTeamBadge>> {
    const raids = await this.#raidRepository.listRaidsForTeams(
      teamIds,
      raidWeekKey(now),
    )
    return new Map(
      raids.map((raid) => [
        raid.teamId,
        {
          bossName: raid.boss.name,
          pct: raidPct(Number(raid.maxHp - raid.hp), Number(raid.maxHp)),
        },
      ]),
    )
  }

  /** Les `limit` dernières semaines révolues, plus récentes d'abord. */
  async getHistory(
    teamId: string,
    limit: number,
    now: Date = new Date(),
  ): Promise<RaidHistoryEntry[]> {
    const raids = await this.#raidRepository.listPastRaids(
      teamId,
      raidWeekKey(now),
      limit,
    )
    return raids.map((raid) => ({
      weekKey: raid.weekKey,
      endsAt: raidWeekEndsAt(raid.weekKey).toISOString(),
      bossName: raid.boss.name,
      bossElement: raid.boss.element as TowerElement,
      maxHp: Number(raid.maxHp),
      level: raid.level,
      damage: Number(raid.maxHp - raid.hp),
      pct: raidPct(Number(raid.maxHp - raid.hp), Number(raid.maxHp)),
      killedAt: raid.killedAt ? raid.killedAt.toISOString() : null,
    }))
  }

  /** Nombre de raids de l'équipe achevés par un kill. */
  countRaidsWon(teamId: string): Promise<number> {
    return this.#raidRepository.countKills(teamId)
  }

  /**
   * Dégâts et attaques restantes de CHAQUE membre sur le raid en cours.
   *
   * Repose sur `#contributions`, l'agrégation que la vue de raid utilise
   * déjà : deux agrégations des mêmes lignes divergeraient au premier
   * changement de règle. Elle ne renvoie que les membres qui ont attaqué —
   * l'appelant complète à 0 ceux qui manquent, il a la liste des membres.
   *
   * Le quota est compté SUR LE RAID de cette équipe, exactement comme au
   * site d'attaque : sans raid ouvert cette semaine, personne n'a encore
   * consommé quoi que ce soit ici.
   */
  async memberRaidStats(
    team: TeamWithMembers,
    now: Date = new Date(),
  ): Promise<RaidMemberStatsView> {
    const memberIds = team.members.map((m) => m.userId)
    const raid = await this.#raidRepository.findRaid(team.id, raidWeekKey(now))
    const [contributions, cfg, raidBonus, usedByUser] = await Promise.all([
      raid ? this.#contributions(raid.id, team) : Promise.resolve([]),
      this.#configService.getMany('raid.attacksPerDay'),
      this.#teamProgressionDomain.raidAttacksBonusForTeam(team.id),
      raid
        ? this.#raidRepository.countAttacksByUsersSince(
            raid.id,
            memberIds,
            utcDayStart(now),
          )
        : Promise.resolve(new Map<string, number>()),
    ])
    const attacksPerDay = cfg['raid.attacksPerDay'] + raidBonus
    const byUserId = new Map(contributions.map((c) => [c.user.id, c]))
    return {
      attacksPerDay,
      members: team.members.map((member) => {
        const contribution = byUserId.get(member.userId)
        return {
          userId: member.userId,
          damage: contribution?.damage ?? 0,
          attacks: contribution?.attacks ?? 0,
          attacksRemainingToday: attacksRemaining(
            usedByUser.get(member.userId) ?? 0,
            attacksPerDay,
          ),
        }
      }),
    }
  }

  async #requireMembership(
    teamId: string,
    userId: string,
  ): Promise<TeamWithMembers> {
    const membership = await this.#teamMemberRepository.findByTeamAndUser(
      teamId,
      userId,
    )
    if (!membership) {
      throw Boom.forbidden(errorMessage('team.notMember'))
    }
    const team = await this.#teamRepository.findById(teamId)
    if (!team) {
      throw Boom.notFound(errorMessage('team.notFound'))
    }
    return team
  }

  /**
   * Raid de la semaine, créé paresseusement. Le nombre de membres est figé
   * ici ; un membre qui arrive plus tard peut attaquer sans changer les PV.
   */
  async #ensureRaid(
    team: TeamWithMembers,
    now: Date,
  ): Promise<TeamRaidWithBoss> {
    const weekKey = raidWeekKey(now)
    const existing = await this.#raidRepository.findRaid(team.id, weekKey)
    if (existing) {
      return existing
    }
    const element = raidElementForWeek(weekKey)
    const boss = await this.#raidRepository.findBossByElement(element)
    if (!boss) {
      // Faute de contenu (migration de seed pas encore appliquée, ou boss
      // supprimé en base), pas une erreur du client : 503, pas 500/4xx, et
      // message générique côté client (le détail va au log serveur, pas au
      // joueur).
      this.#logger.error(
        `Raid : boss manquant pour l'élément ${element} (semaine ${weekKey}) — vérifier la migration seed_raid_content`,
      )
      throw Boom.serverUnavailable(errorMessage('raid.unavailable'))
    }
    const [cfg, last] = await Promise.all([
      this.#configService.getMany(
        'raid.baseHpPerMember',
        'raid.minMembers',
        'raid.levelHpBonusPct',
      ),
      this.#raidRepository.findLastRaidBefore(team.id, weekKey),
    ])
    const memberCount = team.members.length
    const level = nextRaidLevel(last, weekKey)
    return this.#raidRepository.upsertRaid({
      teamId: team.id,
      weekKey,
      bossId: boss.id,
      level,
      maxHp: raidMaxHp(cfg['raid.baseHpPerMember'], memberCount, {
        minMembers: cfg['raid.minMembers'],
        levelBonusPct: cfg['raid.levelHpBonusPct'],
        level,
      }),
      memberCountAtStart: memberCount,
    })
  }

  /**
   * Paliers applicables à un raid de niveau `level`, créés au besoin. Appelée
   * aussi bien à l'affichage qu'à l'attaque : sans cela, un joueur verrait
   * des lots calculés à la volée et en recevrait d'autres, persistés.
   */
  async #tiersFor(level: number): Promise<RaidTierWithReward[]> {
    const cfg = await this.#configService.getMany('raid.levelRewardPct')
    return this.#raidRepository.ensureTiersForLevel(
      level,
      cfg['raid.levelRewardPct'],
    )
  }

  async #contributions(
    raidId: string,
    team: TeamWithMembers,
  ): Promise<RaidContribution[]> {
    const rows = await this.#raidRepository.listContributions(raidId)
    const byUserId = new Map(team.members.map((m) => [m.userId, m.user]))
    return rows.map((r) => {
      const u = byUserId.get(r.userId)
      return {
        // Un membre parti en cours de semaine garde ses dégâts au tableau.
        user: u
          ? { id: u.id, username: u.username, avatar: u.avatar }
          : {
              id: r.userId,
              username: errorMessage('raid.formerMemberFallback'),
              avatar: null,
            },
        damage: r.damage,
        attacks: r.attacks,
      }
    })
  }

  async #buildView(
    raid: TeamRaidWithBoss,
    team: TeamWithMembers,
    userId: string,
    now: Date,
  ): Promise<RaidView> {
    // `raidAttacksBonusForTeam(team.id)`, PAS `effectsForUser(userId)` — même
    // raison qu'au site d'attaque : ce quota appartient à l'équipe dont le
    // boss est affiché, pas au meilleur rang du joueur toutes équipes
    // confondues. Idem pour `usedToday`, compté sur CE raid.
    const [tiers, contributions, cfg, usedToday, raidBonus] = await Promise.all(
      [
        this.#tiersFor(raid.level),
        this.#contributions(raid.id, team),
        this.#configService.getMany('raid.attacksPerDay'),
        this.#raidRepository.countUserAttacksSince(
          raid.id,
          userId,
          utcDayStart(now),
        ),
        this.#teamProgressionDomain.raidAttacksBonusForTeam(team.id),
      ],
    )
    const attacksPerDay = cfg['raid.attacksPerDay'] + raidBonus
    const maxHp = Number(raid.maxHp)
    const hp = Number(raid.hp)
    const damageDone = maxHp - hp
    const reached = new Set(
      crossedTiers(damageDone, maxHp, tiers).map((t) => t.pct),
    )
    const mine = contributions.find((c) => c.user.id === userId)
    return {
      id: raid.id,
      weekKey: raid.weekKey,
      endsAt: raidWeekEndsAt(raid.weekKey).toISOString(),
      boss: {
        name: raid.boss.name,
        element: raid.boss.element as TowerElement,
        imageUrl: this.#bossImageUrl(raid.boss),
        power: encounterPower(
          raidEncounter(raid.boss.element as TowerElement, 1),
        ),
      },
      maxHp,
      hp,
      damageDone,
      memberCountAtStart: raid.memberCountAtStart,
      level: raid.level,
      killedAt: raid.killedAt ? raid.killedAt.toISOString() : null,
      tiers: tiers.map((t) => tierView(t, reached.has(t.pct))),
      me: {
        attacksPerDay,
        attacksRemainingToday: attacksRemaining(usedToday, attacksPerDay),
        damage: mine?.damage ?? 0,
        attacks: mine?.attacks ?? 0,
      },
      contributions,
    }
  }
}
