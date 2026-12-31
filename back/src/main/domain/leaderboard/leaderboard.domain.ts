import { errorMessage } from '../../infra/i18n/error-messages'
import type { IocContainer } from '../../types/application/ioc'
import type {
  CollectorEntry,
  CombatEntry,
  ILeaderboardDomain,
  LeaderboardResponse,
  LeaderboardSort,
  PrestigeEntry,
  PrestigeLeaderboardResponse,
  PrestigeTier,
  TeamEntry,
} from '../../types/domain/leaderboard/leaderboard.domain.interface'
import { LEADERBOARD_PAGE_SIZE } from '../../types/domain/leaderboard/leaderboard.domain.interface'
import type { ConfigServiceInterface } from '../../types/infra/config/config.service.interface'
import type {
  CollectorRankingRowWithLevel,
  ILeaderboardRepository,
  PrestigeRankingRow,
  TeamForRanking,
} from '../../types/infra/orm/repositories/leaderboard.repository.interface'
import type { UserRepositoryInterface } from '../../types/infra/orm/repositories/user.repository.interface'
import type { RedisClientInterface } from '../../types/infra/redis/redis-client'
import type { EquipmentBonuses } from '../combat/combat-stats.domain'
import { computeFinalStats } from '../combat/combat-stats.domain'
import { gridCardBase, gridCardPower } from '../combat/grid/grid-card-power'
import {
  computeSetBonuses,
  SET_BONUS_CONFIG_KEYS,
  setBonusesFromConfig,
} from '../equipment/set-bonuses'
import { TOWER_ELEMENTS, TOWER_FLOOR_COUNT } from '../tower/tower-slots'

/** Une seule clé, partagée par la page Classement et par le rang de la fiche. */
const TEAM_RANKING_CACHE_KEY = 'leaderboard:teams:ranking'
/** Assez court pour qu'un joueur ne voie jamais un rang qu'il sente figé. */
const TEAM_RANKING_TTL_SECONDS = 60

/**
 * Où commence un rang de prestige dans le classement « prestige d'abord » :
 * le nombre de classés au-dessus, et l'effectif du rang lui-même.
 */
function tierWindow(tiers: PrestigeTier[], prestigeRank: number) {
  let above = 0
  for (const t of tiers) {
    if (t.prestigeRank > prestigeRank) {
      above += t.count
    }
  }
  const count = tiers.find((t) => t.prestigeRank === prestigeRank)?.count ?? 0
  return { above, count }
}

/** Une équipe notée, réduite à ce que les deux vues affichent. */
type RankedTeam = Omit<TeamEntry, 'rank'>

export class LeaderboardDomain implements ILeaderboardDomain {
  readonly #leaderboardRepository: ILeaderboardRepository
  readonly #userRepository: UserRepositoryInterface
  readonly #configService: ConfigServiceInterface
  readonly #redis: RedisClientInterface
  readonly #storageClient: IocContainer['storageClient']

  constructor({
    leaderboardRepository,
    userRepository,
    configService,
    redisClient,
    storageClient,
  }: IocContainer) {
    this.#leaderboardRepository = leaderboardRepository
    this.#userRepository = userRepository
    this.#configService = configService
    this.#redis = redisClient
    this.#storageClient = storageClient
  }

  async getCollectorsLeaderboard(
    currentUserId: string,
    page: number,
    sort: LeaderboardSort = 'progress',
    prestige?: number,
  ): Promise<PrestigeLeaderboardResponse<CollectorEntry>> {
    // Un filtre de prestige n'a de sens que dans l'ordre « prestige d'abord » :
    // c'est lui qui rend les rangs du filtre contigus dans le classement.
    const filtered = prestige !== undefined
    const byPrestige = filtered || sort === 'prestige'
    const offset = (page - 1) * LEADERBOARD_PAGE_SIZE
    const { total, variantEligible } =
      await this.#leaderboardRepository.countActiveCards()
    const totalPossibleVariants = total - variantEligible + variantEligible * 3

    const [topRows, prestigeTiers] = await Promise.all([
      this.#leaderboardRepository.getCollectorRankingWithLevel(
        LEADERBOARD_PAGE_SIZE,
        offset,
        byPrestige,
        prestige,
      ),
      this.#leaderboardRepository.countCollectorsByPrestige(),
    ])
    const window = filtered
      ? tierWindow(prestigeTiers, prestige)
      : { above: 0, count: prestigeTiers.reduce((sum, t) => sum + t.count, 0) }
    const totalCount = window.count
    const topUserIds = topRows.map((r) => r.userId)

    const includesMe = topUserIds.includes(currentUserId)
    const userIdsToFetch = includesMe
      ? topUserIds
      : [...topUserIds, currentUserId]

    const users = await this.#userRepository.findManyByIds(userIdsToFetch)
    const userMap = new Map(users.map((u) => [u.id, u]))
    const [pulls, pullsThisPrestige] = await Promise.all([
      this.#leaderboardRepository.countPullsByUsers(userIdsToFetch),
      this.#leaderboardRepository.countPullsSincePrestigeByUsers(
        userIdsToFetch,
      ),
    ])
    const legendaries =
      await this.#leaderboardRepository.countLegendariesByUsers(userIdsToFetch)

    const toEntry = (
      row: CollectorRankingRowWithLevel,
      rank: number,
    ): CollectorEntry => {
      const u = userMap.get(row.userId)
      const distinctCards = Number(row.distinctCards)
      const totalVariants = Number(row.totalVariants)
      return {
        rank,
        user: {
          id: row.userId,
          username: u?.username ?? errorMessage('user.unknownUsernameFallback'),
          level: row.level,
          avatar: u?.avatar ?? null,
          prestigeRank: row.prestigeRank,
        },
        cardPercentage:
          total > 0 ? Math.round((distinctCards / total) * 100) : 0,
        variantPercentage:
          totalPossibleVariants > 0
            ? Math.round((totalVariants / totalPossibleVariants) * 100)
            : 0,
        pulls: pulls.get(row.userId) ?? 0,
        pullsThisPrestige: pullsThisPrestige.get(row.userId) ?? 0,
        legendaries: legendaries.get(row.userId) ?? 0,
      }
    }

    const entries = topRows.map((r, i) =>
      toEntry(r, window.above + offset + i + 1),
    )

    let currentUserEntry: CollectorEntry | null = null
    if (!includesMe) {
      const myRow =
        await this.#leaderboardRepository.getCurrentUserCollectorRow(
          currentUserId,
        )
      // Filtré sur un autre rang de prestige que le mien : je n'y figure pas.
      if (myRow && (!filtered || myRow.prestigeRank === prestige)) {
        const ahead = await this.#leaderboardRepository.countCollectorsAhead(
          {
            userId: currentUserId,
            distinctCards: Number(myRow.distinctCards),
            totalVariants: Number(myRow.totalVariants),
            prestigeRank: myRow.prestigeRank,
          },
          byPrestige,
        )
        currentUserEntry = toEntry(myRow, ahead + 1)
      }
    }

    return {
      entries,
      currentUserEntry,
      totalCount,
      page,
      pageSize: LEADERBOARD_PAGE_SIZE,
      prestigeTiers,
    }
  }

  /**
   * Le classement d'équipes, trié, MÉMORISÉ. Une passe de calcul par minute
   * pour tout le monde, au lieu d'une par chargement de page.
   *
   * Le calcul complet est lourd et ne se scope pas : il matérialise en
   * mémoire les cartes possédées de TOUS les membres de TOUTES les équipes,
   * plus l'historique de tirages, et il faut tout cela même pour ne rendre
   * qu'UN rang. Or la fiche d'équipe est devenue la page d'atterrissage de
   * la section, rechargée au montage et au retour de focus, jusqu'à trois
   * équipes par joueur. Un rang vieux d'une minute est imperceptible ; le
   * calcul, lui, ne l'est pas.
   *
   * Un seul mémo pour les DEUX appelants (la page Classement et le rang de
   * la fiche) : deux caches, c'est deux échelles qui divergent.
   */
  async #rankedTeams(refresh = false): Promise<RankedTeam[]> {
    if (!refresh) {
      const cached = await this.#redis.get(TEAM_RANKING_CACHE_KEY)
      if (cached !== null) {
        return JSON.parse(cached) as RankedTeam[]
      }
    }
    const scored = await this.#scoreTeams()
    await this.#redis.set(
      TEAM_RANKING_CACHE_KEY,
      JSON.stringify(scored),
      TEAM_RANKING_TTL_SECONDS,
    )
    return scored
  }

  /**
   * Le classement d'équipes, trié, SANS troncature ni mise en forme.
   * Extrait de `getTeamsLeaderboard` pour que `getTeamRank` (le rang global
   * affiché sur la fiche d'équipe) lise exactement le même barème : deux
   * classements d'équipes divergeraient au premier ajustement.
   *
   * Ne renvoie de chaque équipe que ce que les deux vues consomment — pas
   * `memberIds`, qui ne sert qu'au calcul et qui gonflerait le mémo autant
   * qu'il y a de joueurs.
   */
  async #scoreTeams(): Promise<RankedTeam[]> {
    const teams = await this.#leaderboardRepository.getTeamsForRanking()
    if (teams.length === 0) {
      return []
    }

    const { total, variantEligible } =
      await this.#leaderboardRepository.countActiveCards()
    const totalPossibleVariants = total - variantEligible + variantEligible * 3

    const allMemberIds = [...new Set(teams.flatMap((t) => t.memberIds))]
    const memberCards =
      await this.#leaderboardRepository.getUserCardsByUserIds(allMemberIds)
    const pullsByMember =
      await this.#leaderboardRepository.countPullsByUsers(allMemberIds)

    // Group member cards by userId for fast lookup.
    const cardsByUser = new Map<string, typeof memberCards>()
    for (const uc of memberCards) {
      const list = cardsByUser.get(uc.userId) ?? []
      list.push(uc)
      cardsByUser.set(uc.userId, list)
    }

    const scoreTeam = (team: TeamForRanking) => {
      // Collective unique cards: dedupe by cardId across all members.
      const distinctCardIds = new Set<string>()
      const distinctVariantKeys = new Set<string>()
      let pullsTotal = 0
      for (const userId of team.memberIds) {
        for (const uc of cardsByUser.get(userId) ?? []) {
          distinctCardIds.add(uc.cardId)
          distinctVariantKeys.add(`${uc.cardId}:NORMAL`)
          for (const f of uc.finishes) {
            distinctVariantKeys.add(`${uc.cardId}:${f}`)
          }
        }
        pullsTotal += pullsByMember.get(userId) ?? 0
      }
      return {
        team: {
          id: team.id,
          name: team.name,
          slug: team.slug,
          memberCount: team.memberCount,
        },
        cardPercentage:
          total > 0 ? Math.round((distinctCardIds.size / total) * 100) : 0,
        variantPercentage:
          totalPossibleVariants > 0
            ? Math.round(
                (distinctVariantKeys.size / totalPossibleVariants) * 100,
              )
            : 0,
        pullsTotal,
      }
    }

    return teams.map(scoreTeam).sort((a, b) => {
      if (b.cardPercentage !== a.cardPercentage) {
        return b.cardPercentage - a.cardPercentage
      }
      if (b.variantPercentage !== a.variantPercentage) {
        return b.variantPercentage - a.variantPercentage
      }
      return b.pullsTotal - a.pullsTotal
    })
  }

  /**
   * Rang global d'une équipe dans le classement d'équipes — le MÊME que
   * celui de la page Classement, complétion de collection comprise.
   * `null` quand l'équipe n'y figure pas (elle vient d'être supprimée).
   */
  async getTeamRank(teamId: string): Promise<number | null> {
    const ranked = await this.#rankedTeams()
    const index = ranked.findIndex((s) => s.team.id === teamId)
    if (index >= 0) {
      return index + 1
    }
    // Absente du mémo : l'équipe a été créée depuis qu'il a été calculé. Un
    // recalcul tranche, et il ne peut pas s'emballer — il rafraîchit le
    // mémo, et cette route n'est atteinte qu'après un contrôle
    // d'appartenance, donc sur une équipe qui existe.
    const fresh = await this.#rankedTeams(true)
    const freshIndex = fresh.findIndex((s) => s.team.id === teamId)
    return freshIndex >= 0 ? freshIndex + 1 : null
  }

  async getTeamsLeaderboard(
    currentUserId: string,
    page: number,
  ): Promise<LeaderboardResponse<TeamEntry>> {
    const offset = (page - 1) * LEADERBOARD_PAGE_SIZE
    const myTeamId =
      await this.#leaderboardRepository.getTeamIdForUser(currentUserId)
    let scored = await this.#rankedTeams()
    // Même repli que `getTeamRank`, et pour la même raison : une équipe créée
    // depuis le calcul du mémo s'afficherait « non classée » ICI pendant que
    // sa propre fiche, elle, force un rafraîchissement et lui donne un rang.
    // Deux vues qui divergent, c'est exactement ce que la clé partagée existe
    // pour empêcher.
    if (myTeamId !== null && !scored.some((s) => s.team.id === myTeamId)) {
      scored = await this.#rankedTeams(true)
    }
    if (scored.length === 0) {
      return {
        entries: [],
        currentUserEntry: null,
        totalCount: 0,
        page,
        pageSize: LEADERBOARD_PAGE_SIZE,
        currentUserTeamId: myTeamId,
      }
    }

    const entries: TeamEntry[] = scored
      .slice(offset, offset + LEADERBOARD_PAGE_SIZE)
      .map((s, i) => ({ rank: offset + i + 1, ...s }))

    let currentUserEntry: TeamEntry | null = null
    if (myTeamId && !entries.find((e) => e.team.id === myTeamId)) {
      const myIndex = scored.findIndex((s) => s.team.id === myTeamId)
      const myScored = myIndex >= 0 ? scored[myIndex] : undefined
      if (myIndex >= 0 && myScored) {
        currentUserEntry = { rank: myIndex + 1, ...myScored }
      }
    }

    return {
      entries,
      currentUserEntry,
      totalCount: scored.length,
      page,
      pageSize: LEADERBOARD_PAGE_SIZE,
      currentUserTeamId: myTeamId,
    }
  }

  /** Un rang de prestige est permanent : aucun filtre d'activité. */
  async getPrestigeLeaderboard(
    currentUserId: string,
    page: number,
  ): Promise<LeaderboardResponse<PrestigeEntry>> {
    const offset = (page - 1) * LEADERBOARD_PAGE_SIZE
    const [rows, totalCount, myRow] = await Promise.all([
      this.#leaderboardRepository.getPrestigeRanking(
        LEADERBOARD_PAGE_SIZE,
        offset,
      ),
      this.#leaderboardRepository.countPrestiged(),
      this.#leaderboardRepository.getPrestigeRow(currentUserId),
    ])
    const toEntry = (row: PrestigeRankingRow, rank: number): PrestigeEntry => ({
      rank,
      prestigeRank: row.prestigeRank,
      user: {
        id: row.id,
        username: row.username,
        level: row.level,
        avatar: row.avatar,
        prestigeRank: row.prestigeRank,
      },
    })
    const entries = rows.map((r, i) => toEntry(r, offset + i + 1))

    let currentUserEntry: PrestigeEntry | null = null
    if (myRow && !entries.some((e) => e.user.id === currentUserId)) {
      const ahead = await this.#leaderboardRepository.countPrestigedAhead(myRow)
      currentUserEntry = toEntry(myRow, ahead + 1)
    }

    return {
      entries,
      currentUserEntry,
      totalCount,
      page,
      pageSize: LEADERBOARD_PAGE_SIZE,
    }
  }

  async getCombatLeaderboard(
    currentUserId: string,
    page: number,
    sort: LeaderboardSort = 'progress',
    prestige?: number,
  ): Promise<PrestigeLeaderboardResponse<CombatEntry>> {
    const offset = (page - 1) * LEADERBOARD_PAGE_SIZE
    const [maxPalier, stagesOrdered, activeUserIds] = await Promise.all([
      this.#leaderboardRepository.countCampaignStages(),
      this.#leaderboardRepository.getAllCampaignStagesOrdered(),
      this.#leaderboardRepository.getActiveUserIds(),
    ])

    const candidateIds = activeUserIds.includes(currentUserId)
      ? activeUserIds
      : [...activeUserIds, currentUserId]

    if (candidateIds.length === 0) {
      return {
        entries: [],
        currentUserEntry: null,
        totalCount: 0,
        page,
        pageSize: LEADERBOARD_PAGE_SIZE,
        prestigeTiers: [],
      }
    }

    const [progressMap, combatCardsMap, users, baseStatsCfg] =
      await Promise.all([
        this.#leaderboardRepository.getCampaignProgressByUsers(candidateIds),
        this.#leaderboardRepository.getCombatTeamCardsByUsers(candidateIds),
        this.#userRepository.findManyByIds(candidateIds),
        this.#configService.getMany(
          'combat.baseCritRate',
          'combat.baseCritDmg',
          'combat.baseArmorPen',
          'combat.baseLifesteal',
          ...SET_BONUS_CONFIG_KEYS,
        ),
      ])
    const userMap = new Map(users.map((u) => [u.id, u]))
    const baseStats = {
      critRate: baseStatsCfg['combat.baseCritRate'],
      critDmg: baseStatsCfg['combat.baseCritDmg'],
      armorPen: baseStatsCfg['combat.baseArmorPen'],
      lifesteal: baseStatsCfg['combat.baseLifesteal'],
    }
    // Bonus de set — une seule reconstruction pour tout le calcul de classement.
    const setDefs = setBonusesFromConfig(baseStatsCfg)

    const scored = candidateIds.map((userId) => {
      const progress = progressMap.get(userId) ?? null
      const palier = this.#leaderboardRepository.computePalierForProgress(
        progress,
        stagesOrdered,
      )
      const stage =
        progress && palier > 0
          ? `${progress.highestChapter}-${progress.highestIndex}`
          : null
      const cards = combatCardsMap.get(userId) ?? []
      const combatPower = cards.reduce((sum, c) => {
        // Une carte hors roster ne combat pas : elle ne pèse rien.
        const base = gridCardBase(c.card.code)
        if (!base) {
          return sum
        }
        // Bonus de set — comptés sur les pièces portées par CETTE carte.
        const setBonus = computeSetBonuses(c.setKeys, setDefs)
        const stats = computeFinalStats({
          baseHp: base.hp,
          baseAtk: base.atk,
          baseDef: base.def,
          baseSpd: base.spd,
          level: c.level,
          palier: c.palier,
          finishes: c.finishes,
          baseStats,
          equipment: [...(c.equipmentBonuses as EquipmentBonuses[]), setBonus],
        })
        return sum + gridCardPower(stats)
      }, 0)
      const prestigeRank = userMap.get(userId)?.prestigeRank ?? 0
      return { userId, palier, stage, combatPower, prestigeRank }
    })

    const filtered = prestige !== undefined
    const byPrestige = filtered || sort === 'prestige'
    scored.sort((a, b) => {
      // Tri par prestige : on ne compare le combat qu'entre joueurs du même
      // rang de prestige.
      if (byPrestige && b.prestigeRank !== a.prestigeRank) {
        return b.prestigeRank - a.prestigeRank
      }
      if (b.palier !== a.palier) {
        return b.palier - a.palier
      }
      if (b.combatPower !== a.combatPower) {
        return b.combatPower - a.combatPower
      }
      // Départage total : sans lui, deux ex æquo s'échangent d'une requête à
      // l'autre et apparaissent sur deux pages (ou sur aucune).
      return a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0
    })

    const tierCounts = new Map<number, number>()
    for (const s of scored) {
      tierCounts.set(s.prestigeRank, (tierCounts.get(s.prestigeRank) ?? 0) + 1)
    }
    const prestigeTiers: PrestigeTier[] = [...tierCounts]
      .map(([prestigeRank, count]) => ({ prestigeRank, count }))
      .sort((a, b) => b.prestigeRank - a.prestigeRank)

    // Trié prestige d'abord, un rang de prestige est une tranche CONTIGUË :
    // les rangs filtrés restent ceux du classement complet.
    const window = filtered
      ? tierWindow(prestigeTiers, prestige)
      : { above: 0, count: scored.length }
    const visible = scored.slice(window.above, window.above + window.count)

    const shown = visible.slice(offset, offset + LEADERBOARD_PAGE_SIZE)
    const myIndex = visible.findIndex((s) => s.userId === currentUserId)
    // Hors de la page (ou du filtre), ma ligne part à part.
    const mine = shown.some((s) => s.userId === currentUserId)
      ? undefined
      : visible[myIndex]

    // Tours et équipes : pour les seules lignes affichées, elles n'entrent
    // pas dans l'ordre du classement.
    const shownIds = [...shown, ...(mine ? [mine] : [])].map((s) => s.userId)
    const [towerFloorsMap, teamsMap] = await Promise.all([
      this.#leaderboardRepository.getTowerFloorsByUsers(shownIds),
      this.#leaderboardRepository.getCampaignTeamsForDisplay(shownIds),
    ])

    const toEntry = (s: (typeof scored)[number], rank: number): CombatEntry => {
      const u = userMap.get(s.userId)
      const floors = towerFloorsMap.get(s.userId)
      return {
        rank,
        user: {
          id: s.userId,
          username: u?.username ?? errorMessage('user.unknownUsernameFallback'),
          level: u?.level ?? 1,
          avatar: u?.avatar ?? null,
          prestigeRank: u?.prestigeRank ?? 0,
        },
        palier: s.palier,
        stage: s.stage,
        maxPalier,
        towers: TOWER_ELEMENTS.map((element) => ({
          element,
          highestFloor: floors?.get(element) ?? 0,
          totalFloors: TOWER_FLOOR_COUNT,
        })),
        combatPower: Math.round(s.combatPower),
        teamCards: (teamsMap.get(s.userId) ?? []).map(
          ({ imageKey, ...card }) => ({
            ...card,
            imageUrl: imageKey ? this.#storageClient.publicUrl(imageKey) : null,
          }),
        ),
      }
    }

    const entries = shown.map((s, i) =>
      toEntry(s, window.above + offset + i + 1),
    )
    const currentUserEntry = mine
      ? toEntry(mine, window.above + myIndex + 1)
      : null

    return {
      entries,
      currentUserEntry,
      totalCount: window.count,
      page,
      pageSize: LEADERBOARD_PAGE_SIZE,
      prestigeTiers,
    }
  }
}
