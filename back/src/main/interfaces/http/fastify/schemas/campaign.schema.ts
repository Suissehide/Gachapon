import { z } from 'zod/v4'

const cellSchema = z.object({ q: z.number().int(), r: z.number().int() })

export const boardViewSchema = z.object({
  id: z.string(),
  theme: z.string(),
  cells: z.array(cellSchema),
  obstacles: z.array(cellSchema),
  holes: z.array(cellSchema),
  deployA: z.array(cellSchema),
  deployB: z.array(cellSchema),
})

const stageStatusEnum = z.enum(['cleared', 'current', 'locked'])

const rewardAmountsSchema = z.object({
  gold: z.number().int(),
  dust: z.number().int(),
  xp: z.number().int(),
})

export const farmDropPreviewSchema = z.object({
  equipmentPct: z.number(),
  dustPct: z.number(),
  dustAmount: z.number().int(),
  energyPct: z.number(),
  energyAmount: z.number().int(),
})

export const rewardPreviewSchema = z.object({
  firstClear: rewardAmountsSchema,
  farm: rewardAmountsSchema,
  farmEquipmentChance: z.number(),
  farmCardChance: z.number(),
  farmDrop: farmDropPreviewSchema,
  guaranteedEquipment: z.boolean(),
  guaranteedCard: z.boolean(),
})

export const campaignStageSchema = z.object({
  id: z.string(),
  chapter: z.number().int(),
  index: z.number().int(),
  label: z.string(),
  isBoss: z.boolean(),
  status: stageStatusEnum,
  recommendedPower: z.number(),
  boardId: z.string(),
  rewardPreview: rewardPreviewSchema,
  // Un slot d'ennemi par entrée (ordre = équipe). id stable pour la key React,
  // imageUrl null si pas d'apparence, power = puissance réelle de l'ennemi.
  enemies: z.array(
    z.object({
      id: z.string(),
      imageUrl: z.string().nullable(),
      power: z.number(),
      element: z.string().nullable(),
    }),
  ),
})

export const campaignChapterSchema = z.object({
  chapter: z.number().int(),
  theme: z.string(),
  stages: z.array(campaignStageSchema),
})

export const campaignResponseSchema = z.object({
  highestChapter: z.number().int(),
  highestIndex: z.number().int(),
  chapters: z.array(campaignChapterSchema),
})

export const stageIdParamSchema = z.object({
  stageId: z.string().uuid(),
})

// Fiche de pièce / de carte obtenue. Partagée par le combat unique et le
// balayage : les deux écrans de résultat rendent le même composant côté front,
// donc ils ont besoin de la même charge utile.
export const equipmentDropSchema = z.object({
  userEquipmentId: z.string(),
  equipmentId: z.string(),
  name: z.string(),
  rarity: z.string(),
  slot: z.string(),
  setKey: z.string(),
  level: z.number().int(),
  bonuses: z.record(z.string(), z.number()),
  substats: z.array(z.object({ key: z.string(), value: z.number() })),
  baseBoost: z.number(),
})

export const cardDropSchema = z.object({
  cardId: z.string(),
  name: z.string(),
  rarity: z.string(),
  wasDuplicate: z.boolean(),
  imageUrl: z.string().nullable(),
  element: z.string().nullable(),
  setName: z.string(),
})

export const battleRewardsSchema = z.object({
  gold: z.number().int(),
  dust: z.number().int(),
  xp: z.number().int(),
  xpBefore: z.number().int(),
  levelBefore: z.number().int(),
  isFirstClear: z.boolean(),
  energy: z.number().int(),
  equipmentDrop: equipmentDropSchema.nullable(),
  cardDrop: cardDropSchema.nullable(),
})

// Unités et journal du moteur de grille : leurs types vivent côté domaine,
// où ils sont testés ; le schéma ne les redécrit pas.
const gridUnitsSchema = z.array(z.unknown())

/** Avant le combat : le plateau et les deux équipes posées. */
export const battlePrepResponseSchema = z.object({
  board: boardViewSchema,
  teamA: gridUnitsSchema,
  teamB: gridUnitsSchema,
})

export const battleResponseSchema = z.object({
  won: z.boolean(),
  board: boardViewSchema,
  durationMs: z.number(),
  log: z.array(z.unknown()),
  rewards: battleRewardsSchema.nullable(),
  teamA: gridUnitsSchema,
  teamB: gridUnitsSchema,
})

export const sweepBodySchema = z.object({
  runs: z.number().int().min(1).max(10),
})

// Un lot par passage du balayage, dans l'ordre (`SweepRunLot`,
// equipment-drop.domain.ts) : les index pointent dans `equipmentDrops` /
// `cardDrops`.
const sweepRunLotSchema = z.object({
  outcome: z.enum(['WIN', 'LOSS', 'SKIPPED']),
  dust: z.number().int(),
  energy: z.number().int(),
  equipmentIndex: z.number().int().nullable(),
  cardIndex: z.number().int().nullable(),
})

export const sweepResponseSchema = z.object({
  runs: z.number().int(),
  totalGold: z.number().int(),
  totalDust: z.number().int(),
  totalEnergy: z.number().int(),
  dustDrops: z.array(z.number().int()),
  energyDrops: z.array(z.number().int()),
  totalXp: z.number().int(),
  xpBefore: z.number().int(),
  levelBefore: z.number().int(),
  equipmentDrops: z.array(equipmentDropSchema),
  cardDrops: z.array(cardDropSchema),
  runLots: z.array(sweepRunLotSchema),
  energySpent: z.number().int(),
  energyRefunded: z.number().int(),
})
