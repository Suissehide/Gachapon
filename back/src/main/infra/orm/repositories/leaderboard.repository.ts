import type { CardElement } from '../../../../generated/client'
import { CAMPAIGN_TEAM_KEY } from '../../../domain/combat/combat-team-keys'
import {
  effectiveEquipmentBonuses,
  type Substat,
} from '../../../domain/equipment/equipment-progression'
import type { IocContainer } from '../../../types/application/ioc'
import type {
  ActiveCardCounts,
  CollectorRankingRowWithLevel,
  CombatTeamCardForDisplay,
  CombatTeamCardForPower,
  ILeaderboardRepository,
  PrestigeRankingRow,
  TeamForRanking,
  UserCardForScoring,
} from '../../../types/infra/orm/repositories/leaderboard.repository.interface'
import type { PostgresPrismaClient } from '../postgres-client'

const PRESTIGE_ROW_SELECT = {
  id: true,
  username: true,
  level: true,
  avatar: true,
  prestigeRank: true,
} as const

export class LeaderboardRepository implements ILeaderboardRepository {
  readonly #prisma: PostgresPrismaClient

  constructor({ postgresOrm }: IocContainer) {
    this.#prisma = postgresOrm.prisma
  }

  /** Ordre total (`id` en dernier) : même départage que `countPrestigedAhead`. */
  getPrestigeRanking(
    limit: number,
    offset: number,
  ): Promise<PrestigeRankingRow[]> {
    return this.#prisma.user.findMany({
      where: { prestigeRank: { gt: 0 } },
      select: PRESTIGE_ROW_SELECT,
      orderBy: [
        { prestigeRank: 'desc' },
        { level: 'desc' },
        { xp: 'desc' },
        { id: 'asc' },
      ],
      take: limit,
      skip: offset,
    })
  }

  getPrestigeRow(userId: string): Promise<PrestigeRankingRow | null> {
    return this.#prisma.user.findFirst({
      where: { id: userId, prestigeRank: { gt: 0 } },
      select: PRESTIGE_ROW_SELECT,
    })
  }

  countPrestiged(): Promise<number> {
    return this.#prisma.user.count({ where: { prestigeRank: { gt: 0 } } })
  }

  async countPrestigedAhead(row: PrestigeRankingRow): Promise<number> {
    const me = await this.#prisma.user.findUniqueOrThrow({
      where: { id: row.id },
      select: { xp: true },
    })
    return this.#prisma.user.count({
      where: {
        OR: [
          { prestigeRank: { gt: row.prestigeRank } },
          { prestigeRank: row.prestigeRank, level: { gt: row.level } },
          {
            prestigeRank: row.prestigeRank,
            level: row.level,
            xp: { gt: me.xp },
          },
          {
            prestigeRank: row.prestigeRank,
            level: row.level,
            xp: me.xp,
            id: { lt: row.id },
          },
        ],
      },
    })
  }

  async countActiveCards(): Promise<ActiveCardCounts> {
    const [total, variantEligible] = await Promise.all([
      this.#prisma.card.count({ where: { set: { isActive: true } } }),
      this.#prisma.card.count({
        where: {
          set: { isActive: true },
          rarity: { in: ['RARE', 'EPIC', 'LEGENDARY'] },
        },
      }),
    ])
    return { total, variantEligible }
  }

  /**
   * C'est la plus grosse charge de la requête de classement : une ligne par
   * carte possédée par chaque membre de chaque équipe. On n'y sélectionne
   * donc QUE ce que le score consomme — l'identité de la carte, son
   * propriétaire, ses vernis. La rareté et la quantité étaient jointes
   * pour personne.
   */
  getUserCardsByUserIds(userIds: string[]): Promise<UserCardForScoring[]> {
    return this.#prisma.userCard.findMany({
      where: { userId: { in: userIds } },
      select: { cardId: true, userId: true, finishes: true },
    })
  }

  /**
   * Le `userId` en dernier critère rend l'ordre TOTAL : sans lui, deux
   * joueurs à égalité pourraient s'échanger d'une requête à l'autre et
   * apparaître sur deux pages (ou sur aucune). `countCollectorsAhead`
   * applique le même départage, pour que le rang hors page tombe juste.
   *
   * Une ligne `UserCard` par carte possédée (unique sur `userId, cardId`) :
   * `COUNT(*)` compte donc déjà les cartes distinctes. `COUNT(DISTINCT …)`
   * donnait le même nombre en triant toute la table, dix fois plus lentement.
   */
  getCollectorRankingWithLevel(
    limit: number,
    offset: number,
    byPrestige = false,
    prestigeRank?: number,
  ): Promise<CollectorRankingRowWithLevel[]> {
    const filtered = prestigeRank !== undefined
    const tier = prestigeRank ?? 0
    // Le tri par prestige ajoute une clé de tête ; sans lui, elle vaut 0 pour
    // tout le monde et l'ordre historique reste intact. Un paramètre lié, pas
    // un fragment SQL concaténé.
    return this.#prisma.$queryRaw<CollectorRankingRowWithLevel[]>`
      SELECT
        uc."userId",
        COUNT(*) AS "distinctCards",
        COUNT(*) + COALESCE(SUM(cardinality(uc."finishes")), 0) AS "totalVariants",
        u."level",
        u."prestigeRank"
      FROM "UserCard" uc
      JOIN "User" u ON u."id" = uc."userId"
      WHERE (${filtered} = false OR u."prestigeRank" = ${tier})
      GROUP BY uc."userId", u."level", u."prestigeRank"
      ORDER BY
        CASE WHEN ${byPrestige} THEN u."prestigeRank" ELSE 0 END DESC,
        "distinctCards" DESC,
        "totalVariants" DESC,
        uc."userId" ASC
      LIMIT ${limit}
      OFFSET ${offset}
    `
  }

  async getCurrentUserCollectorRow(
    userId: string,
  ): Promise<CollectorRankingRowWithLevel | null> {
    const rows = await this.#prisma.$queryRaw<CollectorRankingRowWithLevel[]>`
      SELECT
        uc."userId",
        COUNT(*) AS "distinctCards",
        COUNT(*) + COALESCE(SUM(cardinality(uc."finishes")), 0) AS "totalVariants",
        u."level",
        u."prestigeRank"
      FROM "UserCard" uc
      JOIN "User" u ON u."id" = uc."userId"
      WHERE uc."userId" = ${userId}
      GROUP BY uc."userId", u."level", u."prestigeRank"
    `
    return rows[0] ?? null
  }

  async countCollectorsByPrestige(): Promise<
    { prestigeRank: number; count: number }[]
  > {
    const rows = await this.#prisma.$queryRaw<
      { prestigeRank: number; count: bigint }[]
    >`
      SELECT u."prestigeRank", COUNT(*)::bigint AS count
      FROM "User" u
      WHERE EXISTS (SELECT 1 FROM "UserCard" uc WHERE uc."userId" = u."id")
      GROUP BY u."prestigeRank"
      ORDER BY u."prestigeRank" DESC
    `
    return rows.map((r) => ({
      prestigeRank: r.prestigeRank,
      count: Number(r.count),
    }))
  }

  async countCollectorsAhead(
    {
      userId,
      distinctCards,
      totalVariants,
      prestigeRank,
    }: {
      userId: string
      distinctCards: number
      totalVariants: number
      prestigeRank: number
    },
    byPrestige = false,
  ): Promise<number> {
    // Strict "ahead of me", in the exact order of getCollectorRankingWithLevel:
    // (prestige rank when sorting by prestige,) more distinct cards, then
    // more variants, then the userId tiebreaker. Sans tri par prestige, la
    // clé `p` vaut 0 partout et les deux premières branches s'annulent.
    const myP = byPrestige ? prestigeRank : 0
    const rows = await this.#prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*)::bigint AS count FROM (
        SELECT uc."userId",
               CASE WHEN ${byPrestige} THEN u."prestigeRank" ELSE 0 END AS "p",
               COUNT(*) AS "d",
               COUNT(*) + COALESCE(SUM(cardinality(uc."finishes")), 0) AS "v"
        FROM "UserCard" uc
        JOIN "User" u ON u."id" = uc."userId"
        GROUP BY uc."userId", u."prestigeRank"
      ) sub
      WHERE sub."userId" <> ${userId}
        AND (
          sub."p" > ${myP}
          OR (
            sub."p" = ${myP}
            AND (
              sub."d" > ${distinctCards}
              OR (sub."d" = ${distinctCards} AND sub."v" > ${totalVariants})
              OR (
                sub."d" = ${distinctCards}
                AND sub."v" = ${totalVariants}
                AND sub."userId" < ${userId}
              )
            )
          )
        )
    `
    return Number(rows[0]?.count ?? 0)
  }

  async countPullsByUsers(userIds: string[]): Promise<Map<string, number>> {
    if (userIds.length === 0) {
      return new Map()
    }
    const groups = await this.#prisma.gachaPull.groupBy({
      by: ['userId'],
      where: { userId: { in: userIds } },
      _count: { _all: true },
    })
    return new Map(groups.map((g) => [g.userId, g._count._all]))
  }

  /**
   * Les tirages survivent au prestige ; ceux du prestige en cours sont ceux
   * faits après la dernière archive (posée par `PrestigeDomain#prestige`).
   */
  async countPullsSincePrestigeByUsers(
    userIds: string[],
  ): Promise<Map<string, number>> {
    if (userIds.length === 0) {
      return new Map()
    }
    const rows = await this.#prisma.$queryRaw<
      { userId: string; count: bigint }[]
    >`
      SELECT p."userId", COUNT(*)::bigint AS count
      FROM "GachaPull" p
      LEFT JOIN (
        SELECT "userId", MAX("createdAt") AS "lastAt"
        FROM "PrestigeArchive"
        WHERE "userId" = ANY(${userIds})
        GROUP BY "userId"
      ) a ON a."userId" = p."userId"
      WHERE p."userId" = ANY(${userIds})
        AND (a."lastAt" IS NULL OR p."pulledAt" > a."lastAt")
      GROUP BY p."userId"
    `
    return new Map(rows.map((r) => [r.userId, Number(r.count)]))
  }

  async countLegendariesByUsers(
    userIds: string[],
  ): Promise<Map<string, number>> {
    if (userIds.length === 0) {
      return new Map()
    }
    const groups = await this.#prisma.userCard.groupBy({
      by: ['userId'],
      where: { userId: { in: userIds }, card: { rarity: 'LEGENDARY' } },
      _count: { _all: true },
    })
    return new Map(groups.map((g) => [g.userId, g._count._all]))
  }

  async getTeamsForRanking(): Promise<TeamForRanking[]> {
    const rows = await this.#prisma.team.findMany({
      include: {
        members: { select: { userId: true } },
        _count: { select: { members: true } },
      },
    })
    return rows.map((t) => ({
      id: t.id,
      name: t.name,
      slug: t.slug,
      memberCount: t._count.members,
      memberIds: t.members.map((m) => m.userId),
    }))
  }

  async getTeamIdForUser(userId: string): Promise<string | null> {
    const membership = await this.#prisma.teamMember.findFirst({
      where: { userId },
      select: { teamId: true },
    })
    return membership?.teamId ?? null
  }

  countCampaignStages(): Promise<number> {
    return this.#prisma.campaignStage.count()
  }

  getAllCampaignStagesOrdered(): Promise<{ chapter: number; index: number }[]> {
    return this.#prisma.campaignStage.findMany({
      select: { chapter: true, index: true },
      orderBy: [{ chapter: 'asc' }, { index: 'asc' }],
    })
  }

  async getCampaignProgressByUsers(
    userIds: string[],
  ): Promise<Map<string, { highestChapter: number; highestIndex: number }>> {
    if (userIds.length === 0) {
      return new Map()
    }
    const rows = await this.#prisma.userCampaignProgress.findMany({
      where: { userId: { in: userIds } },
      select: { userId: true, highestChapter: true, highestIndex: true },
    })
    return new Map(
      rows.map((r) => [
        r.userId,
        { highestChapter: r.highestChapter, highestIndex: r.highestIndex },
      ]),
    )
  }

  async getTowerFloorsByUsers(
    userIds: string[],
  ): Promise<Map<string, Map<CardElement, number>>> {
    if (userIds.length === 0) {
      return new Map()
    }
    const rows = await this.#prisma.userTowerProgress.findMany({
      where: { userId: { in: userIds } },
      select: { userId: true, element: true, highestFloor: true },
    })
    const byUser = new Map<string, Map<CardElement, number>>()
    for (const r of rows) {
      const floors = byUser.get(r.userId) ?? new Map<CardElement, number>()
      floors.set(r.element, r.highestFloor)
      byUser.set(r.userId, floors)
    }
    return byUser
  }

  computePalierForProgress(
    progress: { highestChapter: number; highestIndex: number } | null,
    stagesOrdered: { chapter: number; index: number }[],
  ): number {
    if (!progress) {
      return 0
    }
    let count = 0
    for (const s of stagesOrdered) {
      if (
        s.chapter < progress.highestChapter ||
        (s.chapter === progress.highestChapter &&
          s.index <= progress.highestIndex)
      ) {
        count++
      }
    }
    return count
  }

  async getActiveUserIds(): Promise<string[]> {
    // Le classement de combat ne range que les joueurs qui peuvent se battre.
    // L'équipe de CAMPAGNE fait foi : c'est la vitrine, et c'est la racine du
    // repli — les autres modes en héritent tant qu'ils n'ont pas été édités.
    const rows = await this.#prisma.userCombatTeam.findMany({
      where: { key: CAMPAIGN_TEAM_KEY, userCardIds: { isEmpty: false } },
      select: { userId: true },
    })
    return rows.map((r) => r.userId)
  }

  async getCombatTeamCardsByUsers(
    userIds: string[],
  ): Promise<Map<string, CombatTeamCardForPower[]>> {
    if (userIds.length === 0) {
      return new Map()
    }
    // 1) Get users' campaign team (array of UserCard IDs).
    const teams = await this.#prisma.userCombatTeam.findMany({
      where: { userId: { in: userIds }, key: CAMPAIGN_TEAM_KEY },
      select: { userId: true, userCardIds: true },
    })
    const allUserCardIds = teams.flatMap((t) => t.userCardIds)
    if (allUserCardIds.length === 0) {
      return new Map(userIds.map((id) => [id, []]))
    }

    // 2) Get all those UserCards in one query, with card + equipment bonuses.
    const userCards = await this.#prisma.userCard.findMany({
      where: { id: { in: allUserCardIds } },
      select: {
        id: true,
        userId: true,
        level: true,
        palier: true,
        finishes: true,
        card: { select: { code: true } },
        equipment: {
          select: {
            level: true,
            substats: true,
            baseBoost: true,
            equipment: { select: { bonuses: true, setKey: true } },
          },
        },
      },
    })

    // 3) Group by userId.
    const byUser = new Map<string, CombatTeamCardForPower[]>()
    for (const uid of userIds) {
      byUser.set(uid, [])
    }
    for (const uc of userCards) {
      const list = byUser.get(uc.userId) ?? []
      list.push({
        userCardId: uc.id,
        level: uc.level,
        palier: uc.palier,
        finishes: uc.finishes,
        card: uc.card,
        equipmentBonuses: uc.equipment.map(
          (e) =>
            effectiveEquipmentBonuses(
              (e.equipment.bonuses ?? {}) as Record<string, number>,
              e.level,
              (e.substats ?? []) as unknown as Substat[],
              e.baseBoost,
            ) as Record<string, number | undefined>,
        ),
        setKeys: uc.equipment.map((e) => e.equipment.setKey),
      })
      byUser.set(uc.userId, list)
    }
    return byUser
  }

  /**
   * À part de `getCombatTeamCardsByUsers`, qui note TOUS les classés : celle-ci
   * ne sert que les lignes affichées, et garde l'ordre d'alignement.
   */
  async getCampaignTeamsForDisplay(
    userIds: string[],
  ): Promise<Map<string, CombatTeamCardForDisplay[]>> {
    if (userIds.length === 0) {
      return new Map()
    }
    const teams = await this.#prisma.userCombatTeam.findMany({
      where: { userId: { in: userIds }, key: CAMPAIGN_TEAM_KEY },
      select: { userId: true, userCardIds: true },
    })
    const userCards = await this.#prisma.userCard.findMany({
      where: { id: { in: teams.flatMap((t) => t.userCardIds) } },
      select: {
        id: true,
        level: true,
        displayedFinish: true,
        card: { select: { name: true, imageUrl: true, rarity: true } },
      },
    })
    const byId = new Map(userCards.map((uc) => [uc.id, uc]))
    return new Map(
      teams.map((t) => [
        t.userId,
        t.userCardIds.flatMap((id) => {
          const uc = byId.get(id)
          return uc
            ? [
                {
                  userCardId: uc.id,
                  name: uc.card.name,
                  imageKey: uc.card.imageUrl,
                  rarity: uc.card.rarity,
                  variant: uc.displayedFinish,
                  level: uc.level,
                },
              ]
            : []
        }),
      ]),
    )
  }
}
