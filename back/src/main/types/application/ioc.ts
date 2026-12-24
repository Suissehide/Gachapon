import type { AchievementsDomainInterface } from '../../domain/achievements/achievements.domain.interface'
import type { CampaignDomain } from '../../domain/campaign/campaign.domain'
import type { CardAscensionTx } from '../../domain/card-ascension/card-ascension.tx'
import type { CardDustConversionDomain } from '../../domain/card-dust-conversion/card-dust-conversion.domain'
import type { CardLevelingTx } from '../../domain/card-leveling/card-leveling.tx'
import type { CombatTeamTx } from '../../domain/combat/combat-team.tx'
import type { TrainingDummyDomain } from '../../domain/combat/training-dummy.domain'
import type { CombatPointsTx } from '../../domain/combat-points/combat-points.tx'
import type { EquipmentDomain } from '../../domain/equipment/equipment.domain'
import type { ContentTranslationsBootstrap } from '../../domain/i18n/content-translations.bootstrap'
import type { RaidDomain } from '../../domain/raid/raid.domain'
import type { AdminSkillTreeDomain } from '../../domain/skills/admin-skill-tree.domain'
import type { TowerDomain } from '../../domain/tower/tower.domain'
import type { BetDomain } from '../../domain/wagers/bet.domain'
import type { DuelDomain } from '../../domain/wagers/duel.domain'
import type { PostgresOrm } from '../../infra/orm/postgres-client'
import type { ApiKeyRepository } from '../../infra/orm/repositories/api-key.repository'
import type { CardRepository } from '../../infra/orm/repositories/card.repository'
import type { GachaPullRepository } from '../../infra/orm/repositories/gacha-pull.repository'
import type { InvitationRepository } from '../../infra/orm/repositories/invitation.repository'
import type { OAuthAccountRepository } from '../../infra/orm/repositories/oauth-account.repository'
import type { SkillTreeRepository } from '../../infra/orm/repositories/skill-tree.repository'
import type { TeamRepository } from '../../infra/orm/repositories/team.repository'
import type { TeamMemberRepository } from '../../infra/orm/repositories/team-member.repository'
import type { TeamProgressionRepository } from '../../infra/orm/repositories/team-progression.repository'
import type { UserCardRepository } from '../../infra/orm/repositories/user-card.repository'
import type { RefreshTokenRepository } from '../../infra/redis/refresh-token.repository'
import type { WsManager } from '../../interfaces/ws/ws-manager'
import type { IActivityDomain } from '../domain/activity/activity.domain.interface'
import type { IAlchemyDomain } from '../domain/alchemy/alchemy.domain.interface'
import type { AuthDomainInterface } from '../domain/auth/auth.domain.interface'
import type { GuestDomainInterface } from '../domain/auth/guest.domain.interface'
import type { OAuthDomainInterface } from '../domain/auth/oauth.domain.interface'
import type { IWanderingMonsterDomain } from '../domain/campaign/wandering-monster.domain.interface'
import type { ICardBacksDomain } from '../domain/card-backs/card-backs.domain.interface'
import type { ICollectionDomain } from '../domain/collection/collection.domain.interface'
import type { IDailyShopDomain } from '../domain/daily-shop/daily-shop.domain.interface'
import type { GachaDomainInterface } from '../domain/gacha/gacha.domain.interface'
import type { ILeaderboardDomain } from '../domain/leaderboard/leaderboard.domain.interface'
import type { IMachinesDomain } from '../domain/machines/machines.domain.interface'
import type { IOrdersDomain } from '../domain/orders/orders.domain.interface'
import type { IPrestigeDomain } from '../domain/prestige/prestige.domain.interface'
import type { ProfileDomainInterface } from '../domain/profile/profile.domain.interface'
import type { IQuestsDomain } from '../domain/quests/quests.domain.interface'
import type { IRecruitmentDomain } from '../domain/recruitment/recruitment.domain.interface'
import type { IReturnBonusDomain } from '../domain/return-bonus/return-bonus.domain.interface'
import type { RewardsDomainInterface } from '../domain/rewards/rewards.domain.interface'
import type { IShopDomain } from '../domain/shop/shop.domain.interface'
import type {
  ISkillInvestBatchDomain,
  ISkillInvestDomain,
  ISkillResetDomain,
  ISkillTreeDomain,
} from '../domain/skills/skill-tree.domain.interface'
import type { StreakDomainInterface } from '../domain/streak/streak.domain.interface'
import type { TeamDomainInterface } from '../domain/team/team.domain.interface'
import type { ITeamProgressionDomain } from '../domain/team-progression/team-progression.domain.interface'
import type { UserDomainInterface } from '../domain/user/user.domain.interface'
import type { IWishlistDomain } from '../domain/wishlist/wishlist.domain.interface'
import type { JwtServiceInterface } from '../infra/auth/jwt.service'
import type { ConfigServiceInterface } from '../infra/config/config.service.interface'
import type { HttpClientInterface } from '../infra/http/http-client'
import type { IMailService } from '../infra/mail/mail.service.interface'
import type { IAchievementRepository } from '../infra/orm/repositories/achievement.repository.interface'
import type { IActivityEventRepository } from '../infra/orm/repositories/activity-event.repository.interface'
import type { IAdminStatsRepository } from '../infra/orm/repositories/admin-stats.repository.interface'
import type { IAdminTranslationsRepository } from '../infra/orm/repositories/admin-translations.repository.interface'
import type { ICardBackRepository } from '../infra/orm/repositories/card-back.repository.interface'
import type { IJoinRequestRepository } from '../infra/orm/repositories/join-request.repository.interface'
import type { ILeaderboardRepository } from '../infra/orm/repositories/leaderboard.repository.interface'
import type { IMachineRepository } from '../infra/orm/repositories/machine.repository.interface'
import type { IQuestRepository } from '../infra/orm/repositories/quest.repository.interface'
import type { IRaidRepository } from '../infra/orm/repositories/raid.repository.interface'
import type { RewardRepositoryInterface } from '../infra/orm/repositories/reward.repository.interface'
import type { IScoringConfigRepository } from '../infra/orm/repositories/scoring-config.repository.interface'
import type { IShopItemRepository } from '../infra/orm/repositories/shop-item.repository.interface'
import type { IStatsRepository } from '../infra/orm/repositories/stats.repository.interface'
import type { StreakMilestoneRepositoryInterface } from '../infra/orm/repositories/streak-milestone.repository.interface'
import type { ITowerRepository } from '../infra/orm/repositories/tower.repository.interface'
import type { UserRepositoryInterface } from '../infra/orm/repositories/user.repository.interface'
import type { UserAchievementProgressRepositoryInterface } from '../infra/orm/repositories/user-achievement-progress.repository.interface'
import type { IUserBoostRepository } from '../infra/orm/repositories/user-boost.repository.interface'
import type { IUserCapsuleRepository } from '../infra/orm/repositories/user-capsule.repository.interface'
import type { IUserQuestRepository } from '../infra/orm/repositories/user-quest.repository.interface'
import type { UserRewardRepositoryInterface } from '../infra/orm/repositories/user-reward.repository.interface'
import type { IWagerRepository } from '../infra/orm/repositories/wager.repository.interface'
import type { RedisClientInterface } from '../infra/redis/redis-client'
import type { StorageClientInterface } from '../infra/storage/storage-client'
import type { HttpServer } from '../interfaces/http/server'
import type { ErrorHandlerInterface } from '../utils/error-handler'
import type { Logger } from '../utils/logger'
import type { BackgroundTasksInterface } from './background-tasks.interface'
import type { Config } from './config'

export interface IocContainer {
  readonly config: Config
  readonly httpServer: HttpServer
  readonly httpClient: HttpClientInterface
  readonly logger: Logger
  readonly errorHandler: ErrorHandlerInterface
  readonly postgresOrm: PostgresOrm
  readonly configService: ConfigServiceInterface
  readonly backgroundTasks: BackgroundTasksInterface
  readonly redisClient: RedisClientInterface
  readonly storageClient: StorageClientInterface
  readonly jwtService: JwtServiceInterface
  readonly userRepository: UserRepositoryInterface
  readonly userDomain: UserDomainInterface
  readonly authDomain: AuthDomainInterface
  readonly oauthDomain: OAuthDomainInterface
  readonly guestDomain: GuestDomainInterface
  readonly refreshTokenRepository: RefreshTokenRepository
  readonly oauthAccountRepository: OAuthAccountRepository
  readonly apiKeyRepository: ApiKeyRepository
  readonly cardRepository: CardRepository
  readonly userCardRepository: UserCardRepository
  readonly gachaPullRepository: GachaPullRepository
  readonly skillTreeRepository: SkillTreeRepository
  readonly machineRepository: IMachineRepository
  readonly machinesDomain: IMachinesDomain
  readonly scoringConfigRepository: IScoringConfigRepository
  readonly gachaDomain: GachaDomainInterface
  readonly cardDustConversionDomain: CardDustConversionDomain
  readonly cardLevelingTx: CardLevelingTx
  readonly cardAscensionTx: CardAscensionTx
  readonly combatTeamTx: CombatTeamTx
  readonly trainingDummyDomain: TrainingDummyDomain
  readonly combatPointsTx: CombatPointsTx
  readonly campaignDomain: CampaignDomain
  readonly wanderingMonsterDomain: IWanderingMonsterDomain
  readonly equipmentDomain: EquipmentDomain
  readonly towerRepository: ITowerRepository
  readonly towerDomain: TowerDomain
  readonly raidRepository: IRaidRepository
  readonly wagerRepository: IWagerRepository
  readonly raidDomain: RaidDomain
  readonly duelDomain: DuelDomain
  readonly betDomain: BetDomain
  readonly teamRepository: TeamRepository
  readonly teamMemberRepository: TeamMemberRepository
  readonly invitationRepository: InvitationRepository
  readonly joinRequestRepository: IJoinRequestRepository
  readonly recruitmentDomain: IRecruitmentDomain
  readonly teamDomain: TeamDomainInterface
  readonly teamProgressionRepository: TeamProgressionRepository
  readonly teamProgressionDomain: ITeamProgressionDomain
  readonly mailService: IMailService
  readonly rewardRepository: RewardRepositoryInterface
  readonly streakMilestoneRepository: StreakMilestoneRepositoryInterface
  readonly userRewardRepository: UserRewardRepositoryInterface
  readonly userBoostRepository: IUserBoostRepository
  readonly userCapsuleRepository: IUserCapsuleRepository
  readonly streakDomain: StreakDomainInterface
  readonly rewardsDomain: RewardsDomainInterface
  readonly questRepository: IQuestRepository
  readonly userQuestRepository: IUserQuestRepository
  readonly questsDomain: IQuestsDomain
  readonly achievementRepository: IAchievementRepository
  readonly userAchievementProgressRepository: UserAchievementProgressRepositoryInterface
  readonly shopItemRepository: IShopItemRepository
  readonly leaderboardRepository: ILeaderboardRepository
  readonly leaderboardDomain: ILeaderboardDomain
  readonly statsRepository: IStatsRepository
  readonly adminStatsRepository: IAdminStatsRepository
  readonly adminTranslationsRepository: IAdminTranslationsRepository
  readonly collectionDomain: ICollectionDomain
  readonly profileDomain: ProfileDomainInterface
  readonly shopDomain: IShopDomain
  readonly dailyShopDomain: IDailyShopDomain
  readonly ordersDomain: IOrdersDomain
  readonly returnBonusDomain: IReturnBonusDomain
  readonly prestigeDomain: IPrestigeDomain
  readonly alchemyDomain: IAlchemyDomain
  readonly cardBackRepository: ICardBackRepository
  readonly cardBacksDomain: ICardBacksDomain
  readonly skillTreeDomain: ISkillTreeDomain
  readonly skillInvestDomain: ISkillInvestDomain
  readonly skillInvestBatchDomain: ISkillInvestBatchDomain
  readonly skillResetDomain: ISkillResetDomain
  readonly adminSkillTreeDomain: AdminSkillTreeDomain
  readonly achievementsDomain: AchievementsDomainInterface
  readonly wishlistDomain: IWishlistDomain
  readonly activityEventRepository: IActivityEventRepository
  readonly wsManager: WsManager
  readonly activityDomain: IActivityDomain
  readonly contentTranslationsBootstrap: ContentTranslationsBootstrap
}
