import { z } from 'zod/v4'

import { towerElementSchema } from './tower.schema'

const boardViewSchema = z.object({
  id: z.string(),
  obstacles: z.array(z.object({ q: z.number().int(), r: z.number().int() })),
})

export const raidTeamParamSchema = z.object({ id: z.string() })

const raidRewardSchema = z.object({
  tokens: z.number().int(),
  dust: z.number().int(),
  gold: z.number().int(),
  xp: z.number().int(),
  cardRarity: z.string().nullable(),
})

export const raidTierViewSchema = z.object({
  pct: z.number().int(),
  reached: z.boolean(),
  reward: raidRewardSchema,
})

const raidUserMiniSchema = z.object({
  id: z.string(),
  username: z.string(),
  avatar: z.string().nullable(),
})

export const raidContributionSchema = z.object({
  user: raidUserMiniSchema,
  damage: z.number().int(),
  attacks: z.number().int(),
})

export const raidViewResponseSchema = z.object({
  id: z.string(),
  weekKey: z.string(),
  endsAt: z.string(),
  boss: z.object({
    name: z.string(),
    element: towerElementSchema,
    imageUrl: z.string().nullable(),
    power: z.number(),
  }),
  maxHp: z.number().int(),
  hp: z.number().int(),
  damageDone: z.number().int(),
  memberCountAtStart: z.number().int(),
  level: z.number().int(),
  killedAt: z.string().nullable(),
  tiers: z.array(raidTierViewSchema),
  me: z.object({
    attacksPerDay: z.number().int(),
    attacksRemainingToday: z.number().int(),
    damage: z.number().int(),
    attacks: z.number().int(),
  }),
  contributions: z.array(raidContributionSchema),
})

export const raidContributionsResponseSchema = z.object({
  contributions: z.array(raidContributionSchema),
})

// Unités du moteur de grille : leur forme est celle du domaine.
const gridUnitsSchema = z.array(z.unknown())

export const raidAttackResponseSchema = z.object({
  board: boardViewSchema,
  durationMs: z.number(),
  log: z.array(z.unknown()),
  teamA: gridUnitsSchema,
  teamB: gridUnitsSchema,
  damage: z.number().int(),
  hpBefore: z.number().int(),
  hpAfter: z.number().int(),
  maxHp: z.number().int(),
  killed: z.boolean(),
  newTiers: z.array(raidTierViewSchema),
  attacksRemainingToday: z.number().int(),
})
