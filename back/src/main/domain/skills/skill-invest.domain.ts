import Boom from '@hapi/boom'

import { errorMessage } from '../../infra/i18n/error-messages'
import type { PostgresOrm } from '../../infra/orm/postgres-client'
import type { IocContainer } from '../../types/application/ioc'
import type {
  InvestResult,
  ISkillInvestDomain,
} from '../../types/domain/skills/skill-tree.domain.interface'
import type {
  ISkillTreeRepository,
  SkillNodeWithLevelsAndEdges,
} from '../../types/infra/orm/repositories/skill-tree.repository.interface'
import type { UserRepositoryInterface } from '../../types/infra/orm/repositories/user.repository.interface'
import { loadTokenCreditCtx } from '../economy/token-credit'
import { retryOnSerialization } from '../shared/retry-serialization'
import { settleRegenInTx } from './settle-regen'
import { levelCost } from './skill-cost'

export class SkillInvestDomain implements ISkillInvestDomain {
  readonly #skillTreeRepository: ISkillTreeRepository
  readonly #userRepository: UserRepositoryInterface
  readonly #postgresOrm: PostgresOrm
  readonly #combatPointsTx: IocContainer['combatPointsTx']
  readonly #achievementsDomain: IocContainer['achievementsDomain']
  readonly #regenDeps: Parameters<typeof loadTokenCreditCtx>[0]

  constructor({
    skillTreeRepository,
    userRepository,
    postgresOrm,
    combatPointsTx,
    configService,
    teamProgressionDomain,
    achievementsDomain,
  }: IocContainer) {
    this.#skillTreeRepository = skillTreeRepository
    this.#userRepository = userRepository
    this.#postgresOrm = postgresOrm
    this.#combatPointsTx = combatPointsTx
    this.#achievementsDomain = achievementsDomain
    this.#regenDeps = {
      skillTreeRepository,
      configService,
      teamProgressionDomain,
    }
  }

  /**
   * Niveau actuel, prérequis et coût sont lus DANS la transaction : lus
   * avant, une remise à zéro passée entre-temps remboursait tout l'arbre et
   * l'investissement réécrivait quand même le niveau suivant, pour le prix
   * d'un seul.
   */
  async invest(userId: string, nodeId: string): Promise<InvestResult> {
    const tree = await this.#skillTreeRepository.getFullTree()
    const node = tree.flatMap((b) => b.nodes).find((n) => n.id === nodeId)
    if (!node) {
      throw Boom.notFound(errorMessage('skills.nodeNotFound'))
    }

    return retryOnSerialization(async () => {
      const settleCtx = await loadTokenCreditCtx(this.#regenDeps, userId)
      return this.#postgresOrm.executeWithTransactionClient(
        async (tx) => {
          const user = await this.#userRepository.findByIdOrThrowInTx(
            tx,
            userId,
          )
          const userSkills = await this.#skillTreeRepository.getUserSkills(
            userId,
            tx,
          )
          const nextLevel = this.#assertCanInvest(node, userSkills)
          const cost = levelCost(node.levels, nextLevel)
          if (user.skillPoints < cost) {
            throw Boom.paymentRequired(errorMessage('skills.noPointsAvailable'))
          }

          await settleRegenInTx(tx, userId, settleCtx, this.#combatPointsTx)
          const skill = await this.#skillTreeRepository.upsertUserSkillInTx(
            tx,
            userId,
            nodeId,
            nextLevel,
          )
          const updated = await tx.user.update({
            where: { id: userId },
            data: { skillPoints: { decrement: cost } },
            select: { skillPoints: true },
          })
          await this.#achievementsDomain.track(tx, userId, {
            kind: 'SKILL_INVESTED',
            amount: 1,
          })
          if (node.effectType.startsWith('UNLOCK_')) {
            await this.#achievementsDomain.track(tx, userId, {
              kind: 'FEATURE_UNLOCKED',
            })
          }
          return {
            nodeId,
            newLevel: skill.level,
            skillPoints: updated.skillPoints,
          }
        },
        { isolationLevel: 'Serializable', maxWait: 5000, timeout: 10000 },
      )
    })
  }

  /** Niveau visé par l'investissement ; refuse un nœud plein ou verrouillé. */
  #assertCanInvest(
    node: SkillNodeWithLevelsAndEdges,
    userSkills: { nodeId: string; level: number }[],
  ): number {
    const levels = new Map(userSkills.map((s) => [s.nodeId, s.level]))
    const currentLevel = levels.get(node.id) ?? 0
    if (currentLevel >= node.maxLevel) {
      throw Boom.conflict(errorMessage('skills.nodeAlreadyMaxLevel'))
    }
    // Verify prerequisites: all parent nodes must have >= minLevel
    for (const edge of node.edgesTo) {
      if ((levels.get(edge.fromNodeId) ?? 0) < edge.minLevel) {
        throw Boom.forbidden(
          errorMessage('skills.prerequisiteNotMet', {
            node: edge.fromNodeId,
            level: edge.minLevel,
          }),
        )
      }
    }
    return currentLevel + 1
  }
}
