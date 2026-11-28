import Boom from '@hapi/boom'

import { errorMessage } from '../../infra/i18n/error-messages'
import type { PostgresOrm } from '../../infra/orm/postgres-client'
import type { IocContainer } from '../../types/application/ioc'
import type {
  InvestResult,
  ISkillInvestDomain,
} from '../../types/domain/skills/skill-tree.domain.interface'
import type { ISkillTreeRepository } from '../../types/infra/orm/repositories/skill-tree.repository.interface'
import type { UserRepositoryInterface } from '../../types/infra/orm/repositories/user.repository.interface'
import { loadTokenCreditCtx } from '../economy/token-credit'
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

  async invest(userId: string, nodeId: string): Promise<InvestResult> {
    const user = await this.#userRepository.findById(userId)
    if (!user) {
      throw Boom.notFound(errorMessage('user.notFound'))
    }
    const tree = await this.#skillTreeRepository.getFullTree()
    const node = tree.flatMap((b) => b.nodes).find((n) => n.id === nodeId)
    if (!node) {
      throw Boom.notFound(errorMessage('skills.nodeNotFound'))
    }

    const userSkills = await this.#skillTreeRepository.getUserSkills(userId)
    const skillMap = Object.fromEntries(
      userSkills.map((s) => [s.nodeId, s.level]),
    )

    const currentLevel = skillMap[nodeId] ?? 0
    if (currentLevel >= node.maxLevel) {
      throw Boom.conflict(errorMessage('skills.nodeAlreadyMaxLevel'))
    }

    const cost = levelCost(node.levels, currentLevel + 1)
    if (user.skillPoints < cost) {
      throw Boom.paymentRequired(errorMessage('skills.noPointsAvailable'))
    }

    // Verify prerequisites: all parent nodes must have >= minLevel
    for (const edge of node.edgesTo) {
      const parentLevel = skillMap[edge.fromNodeId] ?? 0
      if (parentLevel < edge.minLevel) {
        throw Boom.forbidden(
          errorMessage('skills.prerequisiteNotMet', {
            node: edge.fromNodeId,
            level: edge.minLevel,
          }),
        )
      }
    }

    const settleCtx = await loadTokenCreditCtx(this.#regenDeps, userId)
    const result = await this.#postgresOrm.executeWithTransactionClient(
      async (tx) => {
        await settleRegenInTx(tx, userId, settleCtx, this.#combatPointsTx)
        const skill = await this.#skillTreeRepository.upsertUserSkillInTx(
          tx,
          userId,
          nodeId,
          currentLevel + 1,
        )
        // Débit gardé dans la transaction : deux investissements simultanés
        // ne peuvent pas rendre le solde négatif.
        const debited = await tx.user.updateMany({
          where: { id: userId, skillPoints: { gte: cost } },
          data: { skillPoints: { decrement: cost } },
        })
        if (debited.count === 0) {
          throw Boom.paymentRequired(errorMessage('skills.noPointsAvailable'))
        }
        const updated = await tx.user.findUniqueOrThrow({
          where: { id: userId },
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
        return { skill, skillPoints: updated.skillPoints }
      },
      { isolationLevel: 'Serializable', maxWait: 5000, timeout: 10000 },
    )

    return {
      nodeId,
      newLevel: result.skill.level,
      skillPoints: result.skillPoints,
    }
  }
}
