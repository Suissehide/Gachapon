import { errorMessage } from '../../infra/i18n/error-messages'
import type { IocContainer } from '../../types/application/ioc'
import type {
  CollectorEntry,
  CombatEntry,
  ILeaderboardDomain,
  LeaderboardResponse,
  PrestigeEntry,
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
import { unitPower } from '../campaign/campaign-power'
import type { EquipmentBonuses } from '../combat/combat-stats.domain'
import { computeFinalStats } from '../combat/combat-stats.domain'
import {
  computeSetBonuses,
  SET_BONUS_CONFIG_KEYS,
  setBonusesFromConfig,
} from '../equipment/set-bonuses'

/** Une seule clé, partagée par la page Classement et par le rang de la fiche. */
const TEAM_RANKING_CACHE_KEY = 'leaderboard:teams:ranking'
/** Assez court pour qu'un joueur ne voie jamais un rang qu'il sente figé. */
const TEAM_RANKING_TTL_SECONDS = 60

/** Une équipe notée, réduite à ce que les deux vues affichent. */
type RankedTeam = Omit<TeamEntry, 'rank'>

export class LeaderboardDomain implements ILeaderboardDomain {
  readonly #leaderboardRepository: ILeaderboardRepository
  readonly #userRepository: UserRepositoryInterface
  readonly #configService: ConfigServiceInterface
  readonly #redis: RedisClientInterface

  constructor({
    leaderboardRepository,
    userRepository,
    configService,
    redisClient,
  }: IocContainer) {
    this.#leaderboardRepository = leaderboardRepository
    this.#userRepository = userRepository
    this.#configService = configService
    this.#redis = redisClient
  }

  async getCollectorsLeaderboard(
    currentUserId: string,
    page: number,
  ): Promise<LeaderboardResponse<CollectorEntry>> {
    const offset = (page - 1) * LEADERBOARD_PAGE_SIZE
    const { total, variantEligible } =
      await this.#leaderboardRepository.countActiveCards()
    const totalPossibleVariants = total - variantEligible + variantEligible * 3

    const [topRows, totalCount] = await Promise.all([
      this.#leaderboardRepository.getCollectorRankingWithLevel(
        LEADERBOARD_PAGE_SIZE,
        offset,
      ),
      this.#leaderboardRepository.countCollectors(),
    ])
    const topUserIds = topRows.map((r) => r.userId)

    const includesMe = topUserIds.includes(currentUserId)
    const userIdsToFetch = includesMe
      ? topUserIds
      : [...topUserIds, currentUserId]

    const users = await this.#userRepository.findManyByIds(userIdsToFetch)
    const userMap = new Map(users.map((u) => [u.id, u]))
    const pulls =
      await this.#leaderboardRepository.countPullsByUsers(userIdsToFetch)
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
          prestigeRank: u?.prestigeRank ?? 0,
        },
        cardPercentage:
          total > 0 ? Math.round((distinctCards / total) * 100) : 0,
        variantPercentage:
          totalPossibleVariants > 0
            ? Math.round((totalVariants / totalPossibleVariants) * 100)
            : 0,
        pulls: pulls.get(row.userId) ?? 0,
        legendaries: legendaries.get(row.userId) ?? 0,
      }
    }

    const entries = topRows.map((r, i) => toEntry(r, offset + i + 1))

    let currentUserEntry: CollectorEntry | null = null
    if (!includesMe) {
      const myRow =
        await this.#leaderboardRepository.getCurrentUserCollectorRow(
          currentUserId,
        )
      if (myRow) {
        const ahead = await this.#leaderboardRepository.countCollectorsAhead(
          currentUserId,
          Number(myRow.distinctCards),
          Number(myRow.totalVariants),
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
  ): Promise<LeaderboardResponse<CombatEntry>> {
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
    // combatPower ne dépend que de hp/atk/def/spd ; les stats de stuff sont
    // requises par computeFinalStats mais sans effet ici (câblage : tâche 6).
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
        // Bonus de set — comptés sur les pièces portées par CETTE carte.
        const setBonus = computeSetBonuses(c.setKeys, setDefs)
        const stats = computeFinalStats({
          baseHp: c.card.baseHp,
          baseAtk: c.card.baseAtk,
          baseDef: c.card.baseDef,
          baseSpd: c.card.baseSpd,
          level: c.level,
          palier: c.palier,
          finishes: c.finishes,
          baseStats,
          equipment: [...(c.equipmentBonuses as EquipmentBonuses[]), setBonus],
        })
        // Même jauge que l'éditeur d'équipe (cardPower côté front) : stats
        // arrondies une à une, puis la vitesse multiplie l'ensemble.
        return (
          sum +
          unitPower({
            baseHp: Math.round(stats.hp),
            baseAtk: Math.round(stats.atk),
            baseDef: Math.round(stats.def),
            baseSpd: Math.round(stats.spd),
          })
        )
      }, 0)
      return { userId, palier, stage, combatPower }
    })

    scored.sort((a, b) => {
      if (b.palier !== a.palier) {
        return b.palier - a.palier
      }
      return b.combatPower - a.combatPower
    })

    const toEntry = (
      s: {
        userId: string
        palier: number
        stage: string | null
        combatPower: number
      },
      rank: number,
    ): CombatEntry => {
      const u = userMap.get(s.userId)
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
        combatPower: Math.round(s.combatPower),
      }
    }

    const entries = scored
      .slice(offset, offset + LEADERBOARD_PAGE_SIZE)
      .map((s, i) => toEntry(s, offset + i + 1))

    let currentUserEntry: CombatEntry | null = null
    if (!entries.find((e) => e.user.id === currentUserId)) {
      const myIndex = scored.findIndex((s) => s.userId === currentUserId)
      const myScored = myIndex >= 0 ? scored[myIndex] : undefined
      if (myScored) {
        currentUserEntry = toEntry(myScored, myIndex + 1)
      }
    }

    return {
      entries,
      currentUserEntry,
      totalCount: scored.length,
      page,
      pageSize: LEADERBOARD_PAGE_SIZE,
    }
  }
}
