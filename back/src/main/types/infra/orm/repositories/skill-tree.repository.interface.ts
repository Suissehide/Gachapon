import type {
  SkillConfig,
  SkillEdge,
  SkillEffectType,
  SkillNodeLevel,
  UserSkill,
} from '../../../../../generated/client'
import type { UserUpgradeEffects } from '../../../domain/economy/economy.types'
import type { PrimaTransactionClient } from '../client'
import type { LocalizedSkillBranch, LocalizedSkillNode } from '../localized'

export type SkillNodeWithLevelsAndEdges = LocalizedSkillNode & {
  levels: SkillNodeLevel[]
  edgesFrom: SkillEdge[]
  edgesTo: SkillEdge[]
}

export type SkillBranchWithNodes = LocalizedSkillBranch & {
  nodes: SkillNodeWithLevelsAndEdges[]
}

export interface ISkillTreeRepository {
  getEffectsForUser(
    userId: string,
    tx?: PrimaTransactionClient,
  ): Promise<UserUpgradeEffects>
  getFullTree(): Promise<SkillBranchWithNodes[]>
  getUserSkills(
    userId: string,
    tx?: PrimaTransactionClient,
  ): Promise<UserSkill[]>
  getSkillConfig(): Promise<SkillConfig>
  upsertUserSkillInTx(
    tx: PrimaTransactionClient,
    userId: string,
    nodeId: string,
    level: number,
  ): Promise<UserSkill>
  deleteUserSkillsInTx(
    tx: PrimaTransactionClient,
    userId: string,
  ): Promise<void>
  getTotalInvestedPoints(
    userId: string,
    tx?: PrimaTransactionClient,
  ): Promise<number>
  // Admin CRUD
  createBranch(data: {
    nameFr: string
    nameEn: string
    descriptionFr: string
    descriptionEn: string
    icon: string
    color: string
    order: number
  }): Promise<LocalizedSkillBranch>
  updateBranch(
    id: string,
    data: Partial<{
      nameFr: string
      nameEn: string
      descriptionFr: string
      descriptionEn: string
      icon: string
      color: string
      order: number
    }>,
  ): Promise<LocalizedSkillBranch>
  deleteBranch(id: string): Promise<void>
  createNode(data: {
    branchId: string
    nameFr: string
    nameEn: string
    descriptionFr: string
    descriptionEn: string
    icon: string
    maxLevel: number
    effectType: SkillEffectType
    posX: number
    posY: number
    levels: {
      level: number
      effect: number
      cost?: number
      malus?: number | null
    }[]
  }): Promise<LocalizedSkillNode>
  updateNode(
    id: string,
    data: Partial<{
      branchId: string
      nameFr: string
      nameEn: string
      descriptionFr: string
      descriptionEn: string
      icon: string
      maxLevel: number
      effectType: SkillEffectType
      posX: number
      posY: number
      levels: {
        level: number
        effect: number
        cost?: number
        malus?: number | null
      }[]
    }>,
  ): Promise<LocalizedSkillNode>
  deleteNode(id: string): Promise<void>
  createEdge(
    fromNodeId: string,
    toNodeId: string,
    minLevel: number,
    sourceHandle?: string,
    targetHandle?: string,
  ): Promise<SkillEdge>
  deleteEdge(fromNodeId: string, toNodeId: string): Promise<void>
  updateSkillConfig(
    data: Partial<{ resetCostPerPoint: number }>,
  ): Promise<SkillConfig>
}
