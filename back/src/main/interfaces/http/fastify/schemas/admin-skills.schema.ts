import { z } from 'zod/v4'

import { SkillEffectType } from '../../../../../generated/client'

export const createBranchSchema = z.object({
  nameFr: z.string().min(1),
  nameEn: z.string().min(1),
  descriptionFr: z.string(),
  descriptionEn: z.string(),
  icon: z.string().min(1),
  color: z.string().min(1),
  order: z.int().nonnegative(),
})

export const updateBranchSchema = createBranchSchema.partial()

export const branchIdParamSchema = z.object({ id: z.string().min(1) })

/**
 * Plafond de niveaux par nœud, au-dessus du plus haut nœud du seed (15) :
 * un plafond plus bas rendrait ces nœuds ineditables depuis l'admin.
 */
const MAX_NODE_LEVEL = 20

export const createNodeSchema = z.object({
  branchId: z.string().min(1),
  nameFr: z.string().min(1),
  nameEn: z.string().min(1),
  descriptionFr: z.string(),
  descriptionEn: z.string(),
  icon: z.string().min(1),
  maxLevel: z.int().min(1).max(MAX_NODE_LEVEL),
  effectType: z.enum(
    Object.values(SkillEffectType) as [SkillEffectType, ...SkillEffectType[]],
  ),
  posX: z.int(),
  posY: z.int(),
  levels: z
    .array(
      z.object({
        level: z.int().min(1).max(MAX_NODE_LEVEL),
        effect: z.number(),
        cost: z.int().min(1).default(1),
        malus: z.number().nullable().optional(),
      }),
    )
    .min(1),
})

export const updateNodeSchema = createNodeSchema.partial()

export const nodeIdParamSchema = z.object({ id: z.string().min(1) })

export const createEdgeSchema = z.object({
  fromNodeId: z.string().min(1),
  toNodeId: z.string().min(1),
  minLevel: z.int().min(1).default(1),
  sourceHandle: z.string().optional(),
  targetHandle: z.string().optional(),
})

export const edgeParamSchema = z.object({
  fromNodeId: z.string().min(1),
  toNodeId: z.string().min(1),
})

export const updateConfigSchema = z.object({
  resetCostPerPoint: z.int().nonnegative(),
})
