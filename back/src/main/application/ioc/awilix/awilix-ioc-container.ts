import { type Cradle, diContainer } from '@fastify/awilix'
import { type AwilixContainer, asClass, asValue } from 'awilix'
import type { Resolver } from 'awilix/lib/resolvers'

import { AchievementsDomain } from '../../../domain/achievements/achievements.domain'
import { ActivityDomain } from '../../../domain/activity/activity.domain'
import { AlchemyDomain } from '../../../domain/alchemy/alchemy.domain'
import { AuthDomain } from '../../../domain/auth/auth.domain'
import { GuestDomain } from '../../../domain/auth/guest.domain'
import { OAuthDomain } from '../../../domain/auth/oauth.domain'
import { CampaignDomain } from '../../../domain/campaign/campaign.domain'
import { WanderingMonsterDomain } from '../../../domain/campaign/wandering-monster.domain'
import { CardAscensionTx } from '../../../domain/card-ascension/card-ascension.tx'
import { CardBacksDomain } from '../../../domain/card-backs/card-backs.domain'
import { CardDustConversionDomain } from '../../../domain/card-dust-conversion/card-dust-conversion.domain'
import { CardLevelingTx } from '../../../domain/card-leveling/card-leveling.tx'
import { CollectionDomain } from '../../../domain/collection/collection.domain'
import { CombatTeamTx } from '../../../domain/combat/combat-team.tx'
import { TrainingDummyDomain } from '../../../domain/combat/training-dummy.domain'
import { CombatPointsTx } from '../../../domain/combat-points/combat-points.tx'
import { DailyShopDomain } from '../../../domain/daily-shop/daily-shop.domain'
import { EquipmentDomain } from '../../../domain/equipment/equipment.domain'
import { GachaDomain } from '../../../domain/gacha/gacha.domain'
import { ContentTranslationsBootstrap } from '../../../domain/i18n/content-translations.bootstrap'
import { LeaderboardDomain } from '../../../domain/leaderboard/leaderboard.domain'
import { MachinesDomain } from '../../../domain/machines/machines.domain'
import { OrdersDomain } from '../../../domain/orders/orders.domain'
import { PrestigeDomain } from '../../../domain/prestige/prestige.domain'
import { ProfileDomain } from '../../../domain/profile/profile.domain'
import { QuestsDomain } from '../../../domain/quests/quests.domain'
import { RaidDomain } from '../../../domain/raid/raid.domain'
import { RecruitmentDomain } from '../../../domain/recruitment/recruitment.domain'
import { ReturnBonusDomain } from '../../../domain/return-bonus/return-bonus.domain'
import { RewardsDomain } from '../../../domain/rewards/rewards.domain'
import { ShopDomain } from '../../../domain/shop/shop.domain'
import { AdminSkillTreeDomain } from '../../../domain/skills/admin-skill-tree.domain'
import { SkillInvestDomain } from '../../../domain/skills/skill-invest.domain'
import { SkillInvestBatchDomain } from '../../../domain/skills/skill-invest-batch.domain'
import { SkillResetDomain } from '../../../domain/skills/skill-reset.domain'
import { SkillTreeDomain } from '../../../domain/skills/skill-tree.domain'
import { StreakDomain } from '../../../domain/streak/streak.domain'
import { TeamDomain } from '../../../domain/team/team.domain'
import { TeamProgressionDomain } from '../../../domain/team-progression/team-progression.domain'
import { TowerDomain } from '../../../domain/tower/tower.domain'
import { UserDomain } from '../../../domain/user/user.domain'
import { BetDomain } from '../../../domain/wagers/bet.domain'
import { DuelDomain } from '../../../domain/wagers/duel.domain'
import { WishlistDomain } from '../../../domain/wishlist/wishlist.domain'
import { JwtService } from '../../../infra/auth/jwt.service'
import { ConfigService } from '../../../infra/config/config.service'
import { HttpClient } from '../../../infra/http/http-client'
import { PinoLogger } from '../../../infra/logger/pino/pino-logger'
import { MailService } from '../../../infra/mail/mail.service'
import { PostgresOrm } from '../../../infra/orm/postgres-client'
import { AchievementRepository } from '../../../infra/orm/repositories/achievement.repository'
import { ActivityEventRepository } from '../../../infra/orm/repositories/activity-event.repository'
import { AdminStatsRepository } from '../../../infra/orm/repositories/admin-stats.repository'
import { AdminTranslationsRepository } from '../../../infra/orm/repositories/admin-translations.repository'
import { ApiKeyRepository } from '../../../infra/orm/repositories/api-key.repository'
import { CardRepository } from '../../../infra/orm/repositories/card.repository'
import { CardBackRepository } from '../../../infra/orm/repositories/card-back.repository'
import { GachaPullRepository } from '../../../infra/orm/repositories/gacha-pull.repository'
import { InvitationRepository } from '../../../infra/orm/repositories/invitation.repository'
import { JoinRequestRepository } from '../../../infra/orm/repositories/join-request.repository'
import { LeaderboardRepository } from '../../../infra/orm/repositories/leaderboard.repository'
import { MachineRepository } from '../../../infra/orm/repositories/machine.repository'
import { OAuthAccountRepository } from '../../../infra/orm/repositories/oauth-account.repository'
import { QuestRepository } from '../../../infra/orm/repositories/quest.repository'
import { RaidRepository } from '../../../infra/orm/repositories/raid.repository'
import { RewardRepository } from '../../../infra/orm/repositories/reward.repository'
import { ScoringConfigRepository } from '../../../infra/orm/repositories/scoring-config.repository'
import { ShopItemRepository } from '../../../infra/orm/repositories/shop-item.repository'
import { SkillTreeRepository } from '../../../infra/orm/repositories/skill-tree.repository'
import { StatsRepository } from '../../../infra/orm/repositories/stats.repository'
import { StreakMilestoneRepository } from '../../../infra/orm/repositories/streak-milestone.repository'
import { TeamRepository } from '../../../infra/orm/repositories/team.repository'
import { TeamMemberRepository } from '../../../infra/orm/repositories/team-member.repository'
import { TeamProgressionRepository } from '../../../infra/orm/repositories/team-progression.repository'
import { TowerRepository } from '../../../infra/orm/repositories/tower.repository'
import { UserRepository } from '../../../infra/orm/repositories/user.repository'
import { UserAchievementProgressRepository } from '../../../infra/orm/repositories/user-achievement-progress.repository'
import { UserBoostRepository } from '../../../infra/orm/repositories/user-boost.repository'
import { UserCapsuleRepository } from '../../../infra/orm/repositories/user-capsule.repository'
import { UserCardRepository } from '../../../infra/orm/repositories/user-card.repository'
import { UserQuestRepository } from '../../../infra/orm/repositories/user-quest.repository'
import { UserRewardRepository } from '../../../infra/orm/repositories/user-reward.repository'
import { WagerRepository } from '../../../infra/orm/repositories/wager.repository'
import { RedisClient } from '../../../infra/redis/redis-client'
import { RefreshTokenRepository } from '../../../infra/redis/refresh-token.repository'
import { MinioClient } from '../../../infra/storage/minio-client'
import { FastifyHttpServer } from '../../../interfaces/http/fastify/fastify-http-server'
import { wsManager } from '../../../interfaces/ws/ws-manager'
import type { IocContainer } from '../../../types/application/ioc'
import { ErrorHandler } from '../../../utils/error-handler'
import { recordToString } from '../../../utils/helper'
import { BackgroundTasks } from '../../background-tasks'
import type { Config } from '../../config'

declare module '@fastify/awilix' {
  interface Cradle extends IocContainer {}
}

class AwilixIocContainer {
  get instances() {
    return diContainer.cradle
  }

  constructor(config: Config) {
    this.#reg('config', asValue(config))
    const container = this.#reg('logger', asClass(PinoLogger).singleton())
    const logger = container.resolve('logger')
    logger.debug('Initializing IoC container…')
    logger.debug(`Loaded config:\n\t${recordToString(config)}`)
    this.#reg('postgresOrm', asClass(PostgresOrm).singleton())
    this.#reg('httpServer', asClass(FastifyHttpServer).singleton())
    this.#reg('httpClient', asClass(HttpClient).singleton())
    this.#reg('errorHandler', asClass(ErrorHandler).singleton())
    this.#reg('redisClient', asClass(RedisClient).singleton())
    this.#reg('configService', asClass(ConfigService).singleton())
    this.#reg('backgroundTasks', asClass(BackgroundTasks).singleton())
    this.#reg('storageClient', asClass(MinioClient).singleton())
    this.#reg('jwtService', asClass(JwtService).singleton())
    this.#reg('userRepository', asClass(UserRepository).singleton())
    this.#reg('userDomain', asClass(UserDomain).singleton())
    this.#reg(
      'refreshTokenRepository',
      asClass(RefreshTokenRepository).singleton(),
    )
    this.#reg(
      'oauthAccountRepository',
      asClass(OAuthAccountRepository).singleton(),
    )
    this.#reg('apiKeyRepository', asClass(ApiKeyRepository).singleton())
    this.#reg('mailService', asClass(MailService).singleton())
    this.#reg('authDomain', asClass(AuthDomain).singleton())
    this.#reg('oauthDomain', asClass(OAuthDomain).singleton())
    this.#reg('guestDomain', asClass(GuestDomain).singleton())
    this.#reg('cardRepository', asClass(CardRepository).singleton())
    this.#reg('userCardRepository', asClass(UserCardRepository).singleton())
    this.#reg('gachaPullRepository', asClass(GachaPullRepository).singleton())
    this.#reg('skillTreeRepository', asClass(SkillTreeRepository).singleton())
    this.#reg('machineRepository', asClass(MachineRepository).singleton())
    this.#reg('machinesDomain', asClass(MachinesDomain).singleton())
    this.#reg(
      'scoringConfigRepository',
      asClass(ScoringConfigRepository).singleton(),
    )
    this.#reg('gachaDomain', asClass(GachaDomain).singleton())
    this.#reg(
      'cardDustConversionDomain',
      asClass(CardDustConversionDomain).singleton(),
    )
    this.#reg('cardLevelingTx', asClass(CardLevelingTx).singleton())
    this.#reg('cardAscensionTx', asClass(CardAscensionTx).singleton())
    this.#reg('combatTeamTx', asClass(CombatTeamTx).singleton())
    this.#reg('trainingDummyDomain', asClass(TrainingDummyDomain).singleton())
    this.#reg('combatPointsTx', asClass(CombatPointsTx).singleton())
    this.#reg('campaignDomain', asClass(CampaignDomain).singleton())
    this.#reg(
      'wanderingMonsterDomain',
      asClass(WanderingMonsterDomain).singleton(),
    )
    this.#reg('equipmentDomain', asClass(EquipmentDomain).singleton())
    this.#reg('towerRepository', asClass(TowerRepository).singleton())
    this.#reg('towerDomain', asClass(TowerDomain).singleton())
    this.#reg('raidRepository', asClass(RaidRepository).singleton())
    this.#reg('wagerRepository', asClass(WagerRepository).singleton())
    this.#reg('raidDomain', asClass(RaidDomain).singleton())
    this.#reg('duelDomain', asClass(DuelDomain).singleton())
    this.#reg('betDomain', asClass(BetDomain).singleton())
    this.#reg('teamRepository', asClass(TeamRepository).singleton())
    this.#reg('teamMemberRepository', asClass(TeamMemberRepository).singleton())
    this.#reg(
      'joinRequestRepository',
      asClass(JoinRequestRepository).singleton(),
    )
    this.#reg('recruitmentDomain', asClass(RecruitmentDomain).singleton())
    this.#reg('invitationRepository', asClass(InvitationRepository).singleton())
    this.#reg('teamDomain', asClass(TeamDomain).singleton())
    this.#reg(
      'teamProgressionRepository',
      asClass(TeamProgressionRepository).singleton(),
    )
    this.#reg(
      'teamProgressionDomain',
      asClass(TeamProgressionDomain).singleton(),
    )
    this.#reg('rewardRepository', asClass(RewardRepository).singleton())
    this.#reg(
      'streakMilestoneRepository',
      asClass(StreakMilestoneRepository).singleton(),
    )
    this.#reg('userRewardRepository', asClass(UserRewardRepository).singleton())
    this.#reg('userBoostRepository', asClass(UserBoostRepository).singleton())
    this.#reg(
      'userCapsuleRepository',
      asClass(UserCapsuleRepository).singleton(),
    )
    this.#reg('rewardsDomain', asClass(RewardsDomain).singleton())
    this.#reg('questRepository', asClass(QuestRepository).singleton())
    this.#reg('userQuestRepository', asClass(UserQuestRepository).singleton())
    this.#reg('questsDomain', asClass(QuestsDomain).singleton())
    this.#reg(
      'achievementRepository',
      asClass(AchievementRepository).singleton(),
    )
    this.#reg(
      'userAchievementProgressRepository',
      asClass(UserAchievementProgressRepository).singleton(),
    )
    this.#reg('shopItemRepository', asClass(ShopItemRepository).singleton())
    this.#reg(
      'leaderboardRepository',
      asClass(LeaderboardRepository).singleton(),
    )
    this.#reg('leaderboardDomain', asClass(LeaderboardDomain).singleton())
    this.#reg('statsRepository', asClass(StatsRepository).singleton())
    this.#reg('adminStatsRepository', asClass(AdminStatsRepository).singleton())
    this.#reg(
      'adminTranslationsRepository',
      asClass(AdminTranslationsRepository).singleton(),
    )
    this.#reg('collectionDomain', asClass(CollectionDomain).singleton())
    this.#reg('profileDomain', asClass(ProfileDomain).singleton())
    this.#reg('shopDomain', asClass(ShopDomain).singleton())
    this.#reg('dailyShopDomain', asClass(DailyShopDomain).singleton())
    this.#reg('ordersDomain', asClass(OrdersDomain).singleton())
    this.#reg('returnBonusDomain', asClass(ReturnBonusDomain).singleton())
    this.#reg('cardBackRepository', asClass(CardBackRepository).singleton())
    this.#reg('cardBacksDomain', asClass(CardBacksDomain).singleton())
    this.#reg('prestigeDomain', asClass(PrestigeDomain).singleton())
    this.#reg('alchemyDomain', asClass(AlchemyDomain).singleton())
    this.#reg('skillTreeDomain', asClass(SkillTreeDomain).singleton())
    this.#reg('skillInvestDomain', asClass(SkillInvestDomain).singleton())
    this.#reg(
      'skillInvestBatchDomain',
      asClass(SkillInvestBatchDomain).singleton(),
    )
    this.#reg('skillResetDomain', asClass(SkillResetDomain).singleton())
    this.#reg('adminSkillTreeDomain', asClass(AdminSkillTreeDomain).singleton())
    this.#reg('achievementsDomain', asClass(AchievementsDomain).singleton())
    // streakDomain depends on achievementsDomain — must be registered after it
    this.#reg('streakDomain', asClass(StreakDomain).singleton())
    this.#reg('wishlistDomain', asClass(WishlistDomain).singleton())
    this.#reg(
      'activityEventRepository',
      asClass(ActivityEventRepository).singleton(),
    )
    this.#reg('wsManager', asValue(wsManager))
    this.#reg('activityDomain', asClass(ActivityDomain).singleton())
    this.#reg(
      'contentTranslationsBootstrap',
      asClass(ContentTranslationsBootstrap).singleton(),
    )
    logger.info('IoC container initialized.')
  }

  #reg<T>(
    key: keyof IocContainer,
    resolver: Resolver<T>,
  ): AwilixContainer<Cradle> {
    return diContainer.register(key as string, resolver)
  }
}

export { AwilixIocContainer }
