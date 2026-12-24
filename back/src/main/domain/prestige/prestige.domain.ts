import Boom from '@hapi/boom'

import type { Prisma } from '../../../generated/client'
import { errorMessage } from '../../infra/i18n/error-messages'
import type { IocContainer } from '../../types/application/ioc'
import type { ICardBacksDomain } from '../../types/domain/card-backs/card-backs.domain.interface'
import type { IMachinesDomain } from '../../types/domain/machines/machines.domain.interface'
import type {
  IPrestigeDomain,
  PrestigeStatus,
} from '../../types/domain/prestige/prestige.domain.interface'
import type { IQuestsDomain } from '../../types/domain/quests/quests.domain.interface'
import type { ConfigServiceInterface } from '../../types/infra/config/config.service.interface'
import type {
  PostgresORMInterface,
  PrimaTransactionClient,
} from '../../types/infra/orm/client'
import { mondayOfUtcWeek } from '../quests/quest-matching'
import { retryOnSerialization } from '../shared/retry-serialization'
import {
  type PrestigeBlocker,
  prestigeBlocker,
  prestigePoints,
} from './prestige-rules'

const BLOCKER_ERROR = {
  LEVEL: 'prestige.blocked.level',
  CAMPAIGN: 'prestige.blocked.campaign',
  DUEL: 'prestige.blocked.duel',
  BET: 'prestige.blocked.bet',
  PENDING_REWARDS: 'prestige.blocked.pendingRewards',
} as const satisfies Record<PrestigeBlocker, string>

/** Rien de secret dans l'archive : ni mot de passe, ni jetons de vérification ou de reset. */
const ARCHIVE_USER_OMIT = {
  passwordHash: true,
  emailVerificationToken: true,
  emailVerificationTokenExpiresAt: true,
  passwordResetToken: true,
  passwordResetTokenExpiresAt: true,
} as const

export class PrestigeDomain implements IPrestigeDomain {
  readonly #postgresOrm: PostgresORMInterface
  readonly #configService: ConfigServiceInterface
  readonly #questsDomain: IQuestsDomain
  readonly #cardBacksDomain: ICardBacksDomain
  readonly #machinesDomain: IMachinesDomain

  constructor({
    postgresOrm,
    configService,
    questsDomain,
    cardBacksDomain,
    machinesDomain,
  }: Pick<
    IocContainer,
    | 'postgresOrm'
    | 'configService'
    | 'questsDomain'
    | 'cardBacksDomain'
    | 'machinesDomain'
  >) {
    this.#postgresOrm = postgresOrm
    this.#configService = configService
    this.#questsDomain = questsDomain
    this.#cardBacksDomain = cardBacksDomain
    this.#machinesDomain = machinesDomain
  }

  async status(userId: string): Promise<PrestigeStatus> {
    const cfg = await this.#config()
    const state = await this.#readState(this.#postgresOrm.prisma, userId, cfg)
    return this.#toStatus(state, cfg)
  }

  async prestige(
    userId: string,
    confirmUsername: string,
    useFreeToken = false,
  ): Promise<PrestigeStatus> {
    const cfg = await this.#config()
    await retryOnSerialization(() =>
      this.#postgresOrm.executeWithTransactionClient(
        async (tx) => {
          const state = await this.#readState(tx, userId, cfg)
          if (confirmUsername.trim() !== state.username) {
            throw Boom.badRequest(errorMessage('prestige.usernameMismatch'))
          }
          if (useFreeToken && state.freeTokens < 1) {
            throw Boom.conflict(errorMessage('prestige.noFreeToken'))
          }
          const blocker = useFreeToken ? state.tokenBlocker : state.blocker
          if (blocker) {
            throw Boom.conflict(errorMessage(BLOCKER_ERROR[blocker]))
          }
          // Le prestige offert remplace le premier prestige, il ne s'y ajoute
          // pas : tout prestige consomme le jeton, offert ou classique.
          const consumesToken = state.freeTokens > 0
          const newRank = state.rank + 1
          await tx.prestigeArchive.create({
            data: {
              userId,
              rank: newRank,
              snapshot: await this.#snapshot(tx, userId),
            },
          })
          // Les dos et les machines se méritent sur la progression qu'on va
          // effacer : ceux que le joueur n'a pas encore reçus sont attribués ici.
          await this.#cardBacksDomain.syncInTx(tx, userId)
          await this.#machinesDomain.syncInTx(tx, userId)
          await this.#wipe(tx, userId)
          // Valeurs d'un compte neuf : les défauts de colonne, que les
          // migrations tiennent alignés sur le schéma Prisma.
          await tx.$executeRaw`
            UPDATE "User" SET
              "dust" = DEFAULT, "gold" = DEFAULT, "xp" = DEFAULT,
              "level" = DEFAULT, "pityCurrent" = DEFAULT,
              "lastTokenAt" = DEFAULT,
              "lastCombatPointAt" = DEFAULT, "featuredCardIds" = DEFAULT
            WHERE "id" = ${userId}`
          await tx.user.update({
            where: { id: userId },
            data: {
              // On repart plein, jetons comme énergie.
              tokens: cfg.tokenMaxStock,
              combatPoints: cfg.combatPointsMax,
              skillPoints: prestigePoints(newRank, cfg.pointsPerRank),
              prestigeRank: { increment: 1 },
              ...(consumesToken && { freePrestigeTokens: { decrement: 1 } }),
            },
          })
        },
        { isolationLevel: 'Serializable', maxWait: 5000, timeout: 15000 },
      ),
    )
    return this.status(userId)
  }

  async clearGiftNotice(userId: string): Promise<void> {
    await this.#postgresOrm.prisma.user.update({
      where: { id: userId },
      // Le message de correction du rang passe par la même fenêtre.
      data: {
        prestigeGiftNoticePending: false,
        prestigeCorrectionNoticePending: false,
      },
    })
  }

  async #config() {
    const cfg = await this.#configService.getMany(
      'xp.levelCap',
      'tokenMaxStock',
      'combat.pointsMax',
      'prestige.pointsPerRank',
    )
    return {
      levelCap: cfg['xp.levelCap'],
      tokenMaxStock: cfg.tokenMaxStock,
      // L'arbre est vidé au prestige : pas de bonus de réserve à ajouter.
      combatPointsMax: cfg['combat.pointsMax'],
      pointsPerRank: cfg['prestige.pointsPerRank'],
    }
  }

  #toStatus(
    state: {
      rank: number
      blocker: PrestigeBlocker | null
      tokenBlocker: PrestigeBlocker | null
      freeTokens: number
    },
    cfg: { pointsPerRank: number },
  ): PrestigeStatus {
    return {
      rank: state.rank,
      points: prestigePoints(state.rank, cfg.pointsPerRank),
      pointsPerRank: cfg.pointsPerRank,
      blocker: state.blocker,
      freeTokens: state.freeTokens,
      tokenBlocker: state.tokenBlocker,
    }
  }

  async #readState(
    db: PrimaTransactionClient,
    userId: string,
    cfg: { levelCap: number },
  ) {
    const questSourceIds = await this.#questsDomain.claimableSourceIds(userId)
    const [user, campaign, activeDuels, activeBets, pendingRewards] =
      await Promise.all([
        db.user.findUniqueOrThrow({
          where: { id: userId },
          select: {
            username: true,
            level: true,
            prestigeRank: true,
            freePrestigeTokens: true,
          },
        }),
        db.userCampaignProgress.findUnique({
          where: { userId },
          select: { highestChapter: true, highestIndex: true },
        }),
        db.duel.count({
          where: {
            status: { in: ['PENDING', 'ACTIVE'] },
            OR: [{ challengerId: userId }, { opponentId: userId }],
          },
        }),
        db.bet.count({
          where: {
            status: 'ACTIVE',
            OR: [
              { bettorId: userId },
              { targetId: userId },
              { entries: { some: { userId } } },
            ],
          },
        }),
        // Seules comptent les récompenses que le joueur peut réclamer : une
        // récompense QUEST d'une semaine passée ou d'une quête désactivée n'a
        // plus de surface de réclamation et bloquerait le prestige pour toujours.
        db.userReward.count({
          where: {
            userId,
            claimedAt: null,
            OR: [
              { source: { not: 'QUEST' } },
              { sourceId: { in: questSourceIds } },
            ],
          },
        }),
      ])
    const input = {
      level: user.level,
      levelCap: cfg.levelCap,
      campaign,
      activeDuels,
      activeBets,
      pendingRewards,
    }
    return {
      username: user.username,
      rank: user.prestigeRank,
      freeTokens: user.freePrestigeTokens,
      blocker: prestigeBlocker(input),
      tokenBlocker: prestigeBlocker({ ...input, freeToken: true }),
    }
  }

  async #snapshot(
    tx: PrimaTransactionClient,
    userId: string,
  ): Promise<Prisma.InputJsonObject> {
    const where = { userId }
    const [
      user,
      userCards,
      userEquipment,
      userSkills,
      campaignProgress,
      towerProgress,
      combatTeams,
      wishlistCards,
      customerOrders,
      dailyShops,
      boosts,
      capsules,
      wanderingMonsters,
      returnChest,
    ] = await Promise.all([
      tx.user.findUniqueOrThrow({
        where: { id: userId },
        omit: ARCHIVE_USER_OMIT,
      }),
      tx.userCard.findMany({ where }),
      tx.userEquipment.findMany({ where }),
      tx.userSkill.findMany({ where }),
      tx.userCampaignProgress.findUnique({ where }),
      tx.userTowerProgress.findMany({ where }),
      tx.userCombatTeam.findMany({ where }),
      tx.userWishlistCard.findMany({ where }),
      tx.customerOrder.findMany({ where }),
      tx.dailyShop.findMany({ where, include: { items: true } }),
      tx.userBoost.findMany({ where }),
      tx.userCapsule.findMany({ where }),
      tx.wanderingMonster.findMany({ where }),
      tx.returnChest.findUnique({ where }),
    ])
    // Aller-retour JSON : dates en ISO, champs Json imbriqués en valeurs pures.
    return JSON.parse(
      JSON.stringify({
        user,
        userCards,
        userEquipment,
        userSkills,
        campaignProgress,
        towerProgress,
        combatTeams,
        wishlistCards,
        customerOrders,
        dailyShops,
        boosts,
        capsules,
        wanderingMonsters,
        returnChest,
      }),
    )
  }

  async #wipe(tx: PrimaTransactionClient, userId: string): Promise<void> {
    const where = { userId }
    // Équipes et pièces d'équipement pointent vers les cartes : elles partent d'abord.
    await tx.userCombatTeam.deleteMany({ where })
    await tx.userEquipment.deleteMany({ where })
    await tx.userCard.deleteMany({ where })
    await tx.userSkill.deleteMany({ where })
    await tx.userCampaignProgress.deleteMany({ where })
    await tx.userTowerProgress.deleteMany({ where })
    await tx.userWishlistCard.deleteMany({ where })
    await tx.customerOrder.deleteMany({ where })
    await tx.dailyShop.deleteMany({ where })
    await tx.userBoost.deleteMany({ where })
    await tx.userCapsule.deleteMany({ where })
    await tx.wanderingMonster.deleteMany({ where })
    await tx.returnChest.deleteMany({ where })
    // Les succès débloqués se regagnent : leurs compteurs repartent de zéro.
    // Ceux qui ne le sont pas gardent leur avancée.
    await tx.userAchievementProgress.deleteMany({
      where: {
        userId,
        achievement: { userAchievements: { some: { userId } } },
      },
    })
    // Les quêtes uniques et celles de la semaine en cours se refont, leurs
    // récompenses (bonus de semaine compris) sont repayées. Une récompense non
    // réclamée bloque le prestige, seules partent des récompenses déjà touchées.
    const periodKeys = ['oneshot', mondayOfUtcWeek(new Date())]
    await tx.userQuest.deleteMany({
      where: { userId, periodKey: { in: periodKeys } },
    })
    await tx.userReward.deleteMany({
      where: {
        userId,
        source: 'QUEST',
        OR: periodKeys.map((k) => ({ sourceId: { endsWith: `:${k}` } })),
      },
    })
  }
}
