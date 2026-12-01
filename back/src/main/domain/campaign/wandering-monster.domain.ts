import type { IocContainer } from '../../types/application/ioc'
import type {
  IWanderingMonsterDomain,
  WandererView,
} from '../../types/domain/campaign/wandering-monster.domain.interface'
import type { PrimaTransactionClient } from '../../types/infra/orm/client'
import { WANDERER_BOARD_ID } from '../content/monsters/encounter-boards'
import {
  encounterPower,
  hasCampaignEncounter,
  wandererEncounter,
} from '../content/monsters/encounters'
import { retryOnSerialization } from '../shared/retry-serialization'
import { isFeatureUnlocked } from '../skills/feature-unlocks'
import {
  enemyNameFromAppearance,
  genericEnemyName,
  resolveEnemyImageUrl,
} from './enemy-appearance'
import {
  activeWandererQuery,
  nextWandererAppearsAt,
  pickMonsterStage,
  pickSpawnDelayMinutes,
} from './wandering-monster-rules'

export class WanderingMonsterDomain implements IWanderingMonsterDomain {
  readonly #postgresOrm: IocContainer['postgresOrm']
  readonly #configService: IocContainer['configService']
  readonly #storageClient: IocContainer['storageClient']
  readonly #config: IocContainer['config']
  readonly #skillTreeRepository: IocContainer['skillTreeRepository']

  constructor({
    postgresOrm,
    configService,
    storageClient,
    config,
    skillTreeRepository,
  }: Pick<
    IocContainer,
    | 'postgresOrm'
    | 'configService'
    | 'storageClient'
    | 'config'
    | 'skillTreeRepository'
  >) {
    this.#postgresOrm = postgresOrm
    this.#configService = configService
    this.#storageClient = storageClient
    this.#config = config
    this.#skillTreeRepository = skillTreeRepository
  }

  async findActive(userId: string, now: Date): Promise<WandererView | null> {
    // Verrouillé : rien n'est planifié ni montré, les passages existants
    // restent en base.
    const effects = await this.#skillTreeRepository.getEffectsForUser(userId)
    if (!isFeatureUnlocked(effects, 'wanderer')) {
      return null
    }
    // Serializable : deux lectures simultanées ne planifient qu'un passage.
    const wm = await retryOnSerialization(() =>
      this.#postgresOrm.executeWithTransactionClient(
        async (tx) => {
          await this.#scheduleNextInTx(
            tx,
            userId,
            now,
            effects.wandererDurationBonus,
          )
          return tx.wanderingMonster.findFirst({
            ...activeWandererQuery(userId, now),
            include: { stage: true },
          })
        },
        { isolationLevel: 'Serializable' },
      ),
    )
    if (!wm) {
      return null
    }

    // Un niveau que le contenu du jeu ne décrit pas n'a pas d'errant.
    if (!hasCampaignEncounter(wm.stage.chapter, wm.stage.index)) {
      return null
    }
    const [solo] = wandererEncounter(wm.stage.chapter, wm.stage.index)
    if (!solo) {
      throw new Error('Monstre errant sans unité')
    }
    return {
      stageId: wm.stageId,
      chapter: wm.stage.chapter,
      index: wm.stage.index,
      stageLabel: wm.stage.label,
      expiresAt: wm.expiresAt.toISOString(),
      name: enemyNameFromAppearance(solo.imageUrl) ?? genericEnemyName(1),
      imageUrl: this.#resolveEnemyImage(solo.imageUrl),
      element: solo.element ?? null,
      recommendedPower: encounterPower([solo]),
      boardId: WANDERER_BOARD_ID,
    }
  }

  /**
   * Planifie le passage suivant quand le dernier est terminé (parti ou
   * vaincu) : le monstre revient en boucle, `wanderer.durationMinutes` à
   * chaque passage. Rien tant qu'un passage est à venir ou en cours.
   */
  async #scheduleNextInTx(
    tx: PrimaTransactionClient,
    userId: string,
    now: Date,
    durationBonusMinutes: number,
  ): Promise<void> {
    const last = await tx.wanderingMonster.findFirst({
      where: { userId },
      orderBy: { appearsAt: 'desc' },
    })
    if (last && last.defeatedAt === null && last.expiresAt > now) {
      return
    }

    // Pas de ligne UserCampaignProgress => compte neuf, jamais entré en
    // campagne : aucun monstre (règle « pas de monstre sans étage battu »).
    const progress = await tx.userCampaignProgress.findUnique({
      where: { userId },
    })
    if (!progress) {
      return
    }

    const stages = await tx.campaignStage.findMany({
      select: { id: true, chapter: true, index: true },
    })
    const picked = pickMonsterStage(stages, progress, Math.random)
    if (!picked) {
      return
    }

    const cfg = await this.#configService.getMany(
      'wanderer.minDelayMinutes',
      'wanderer.maxDelayMinutes',
      'wanderer.durationMinutes',
    )
    const durationMinutes =
      cfg['wanderer.durationMinutes'] + durationBonusMinutes
    const appearsAt = nextWandererAppearsAt(
      last ? (last.defeatedAt ?? last.expiresAt) : null,
      now,
      pickSpawnDelayMinutes(
        cfg['wanderer.minDelayMinutes'],
        cfg['wanderer.maxDelayMinutes'],
        Math.random,
      ),
      durationMinutes,
    )
    await tx.wanderingMonster.create({
      data: {
        userId,
        stageId: picked.id,
        appearsAt,
        expiresAt: new Date(appearsAt.getTime() + durationMinutes * 60_000),
      },
    })
  }

  // Même résolution que CampaignDomain#resolveEnemyImage : préfixe d'env
  // (staging/ en dev) sur la même clé MinIO cards/<appearance>.png.
  #resolveEnemyImage(appearance: string | null | undefined): string | null {
    return resolveEnemyImageUrl(
      appearance,
      (key) => this.#storageClient.publicUrl(key),
      this.#config.isDevelopment ? 'staging/' : '',
    )
  }
}
