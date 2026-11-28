import Boom from '@hapi/boom'

import { errorMessage } from '../../infra/i18n/error-messages'
import type { PostgresOrm } from '../../infra/orm/postgres-client'
import type { IocContainer } from '../../types/application/ioc'
import type {
  InvestBatchResult,
  ISkillInvestBatchDomain,
  SkillAllocation,
} from '../../types/domain/skills/skill-tree.domain.interface'
import type {
  ISkillTreeRepository,
  SkillNodeWithLevelsAndEdges,
} from '../../types/infra/orm/repositories/skill-tree.repository.interface'
import type { UserRepositoryInterface } from '../../types/infra/orm/repositories/user.repository.interface'
import { loadTokenCreditCtx } from '../economy/token-credit'
import { settleRegenInTx } from './settle-regen'
import { levelRangeCost } from './skill-cost'

export class SkillInvestBatchDomain implements ISkillInvestBatchDomain {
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

  async investBatch(
    userId: string,
    allocations: SkillAllocation[],
  ): Promise<InvestBatchResult> {
    // Collapse duplicate nodeIds into a single total-per-node
    const addByNode = new Map<string, number>()
    for (const { nodeId, levels } of allocations) {
      addByNode.set(nodeId, (addByNode.get(nodeId) ?? 0) + levels)
    }

    const requestedLevels = [...addByNode.values()].reduce((a, b) => a + b, 0)
    if (requestedLevels < 1) {
      throw Boom.badRequest(errorMessage('skills.noAllocationsProvided'))
    }

    const user = await this.#userRepository.findById(userId)
    if (!user) {
      throw Boom.notFound(errorMessage('user.notFound'))
    }
    const [tree, userSkills] = await Promise.all([
      this.#skillTreeRepository.getFullTree(),
      this.#skillTreeRepository.getUserSkills(userId),
    ])
    const nodeById = new Map(tree.flatMap((b) => b.nodes).map((n) => [n.id, n]))

    const finalLevel = this.#computeFinalLevels(addByNode, nodeById, userSkills)
    this.#assertPrerequisites(addByNode, nodeById, finalLevel)

    const startLevel = new Map(userSkills.map((s) => [s.nodeId, s.level]))
    let totalPoints = 0
    for (const nodeId of addByNode.keys()) {
      const node = nodeById.get(nodeId)
      totalPoints += levelRangeCost(
        node?.levels ?? [],
        startLevel.get(nodeId) ?? 0,
        finalLevel.get(nodeId) ?? 0,
      )
    }
    if (user.skillPoints < totalPoints) {
      throw Boom.paymentRequired(errorMessage('skills.notEnoughSkillPoints'))
    }

    const settleCtx = await loadTokenCreditCtx(this.#regenDeps, userId)
    const result = await this.#postgresOrm.executeWithTransactionClient(
      async (tx) => {
        await settleRegenInTx(tx, userId, settleCtx, this.#combatPointsTx)
        for (const nodeId of addByNode.keys()) {
          await this.#skillTreeRepository.upsertUserSkillInTx(
            tx,
            userId,
            nodeId,
            finalLevel.get(nodeId) ?? 0,
          )
        }
        // Débit gardé dans la transaction : deux investissements simultanés
        // ne peuvent pas rendre le solde négatif.
        const debited = await tx.user.updateMany({
          where: { id: userId, skillPoints: { gte: totalPoints } },
          data: { skillPoints: { decrement: totalPoints } },
        })
        if (debited.count === 0) {
          throw Boom.paymentRequired(
            errorMessage('skills.notEnoughSkillPoints'),
          )
        }
        const updated = await tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: { skillPoints: true },
        })
        await this.#achievementsDomain.track(tx, userId, {
          kind: 'SKILL_INVESTED',
          amount: requestedLevels,
        })
        for (const nodeId of addByNode.keys()) {
          if (nodeById.get(nodeId)?.effectType.startsWith('UNLOCK_')) {
            await this.#achievementsDomain.track(tx, userId, {
              kind: 'FEATURE_UNLOCKED',
            })
          }
        }
        return updated
      },
      { isolationLevel: 'Serializable', maxWait: 5000, timeout: 10000 },
    )

    return { skillPoints: result.skillPoints }
  }

  /** Saved levels overlaid with the requested additions; validates existence + max level. */
  #computeFinalLevels(
    addByNode: Map<string, number>,
    nodeById: Map<string, SkillNodeWithLevelsAndEdges>,
    userSkills: { nodeId: string; level: number }[],
  ): Map<string, number> {
    const finalLevel = new Map<string, number>(
      userSkills.map((s) => [s.nodeId, s.level]),
    )
    for (const [nodeId, added] of addByNode) {
      const node = nodeById.get(nodeId)
      if (!node) {
        throw Boom.notFound(
          errorMessage('skills.nodeNotFoundWithId', { nodeId }),
        )
      }
      const target = (finalLevel.get(nodeId) ?? 0) + added
      if (target > node.maxLevel) {
        throw Boom.conflict(
          errorMessage('skills.nodeExceedsMaxLevel', { nodeId }),
        )
      }
      finalLevel.set(nodeId, target)
    }
    return finalLevel
  }

  /**
   * Validate prerequisites against the FINAL state. A valid final DAG state
   * always has a valid incremental order, so applying all at once is safe.
   */
  #assertPrerequisites(
    addByNode: Map<string, number>,
    nodeById: Map<string, SkillNodeWithLevelsAndEdges>,
    finalLevel: Map<string, number>,
  ): void {
    for (const nodeId of addByNode.keys()) {
      const node = nodeById.get(nodeId)
      if (!node) {
        continue
      }
      for (const edge of node.edgesTo) {
        if ((finalLevel.get(edge.fromNodeId) ?? 0) < edge.minLevel) {
          throw Boom.forbidden(
            errorMessage('skills.prerequisiteNotMet', {
              node: edge.fromNodeId,
              level: edge.minLevel,
            }),
          )
        }
      }
    }
  }
}
