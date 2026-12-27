import { z } from 'zod/v4'

import { unlockedAchievementSchema } from './achievements.schemas'
import { cardArchetypeEnum, cardElementEnum } from './admin-cards.schema'

// ── POST /pulls ─────────────────────────────────────────────────────────────

export const pullResponseSchema = z.object({
  card: z.object({
    id: z.string(),
    name: z.string(),
    imageUrl: z.string().nullable(),
    rarity: z.string(),
    element: cardElementEnum.nullable(),
    archetype: cardArchetypeEnum,
    variant: z.string(),
    set: z.object({ id: z.string(), name: z.string() }),
  }),
  wasDuplicate: z.boolean(),
  newFinish: z.boolean(),
  dustEarned: z.number().int(),
  tokensRemaining: z.number().int(),
  pityCurrent: z.number().int(),
  xpGained: z.number().int(),
  unlockedAchievements: z.array(unlockedAchievementSchema).optional(),
  wasFreePull: z.boolean(),
  wasGoldenBall: z.boolean(),
  wasBoostGuarantee: z.boolean(),
})

// ── POST /pulls/batch ────────────────────────────────────────────────────────

export const pullBatchBodySchema = z.object({
  count: z.number().int().min(1).max(10),
})

export const pullBatchResponseSchema = z.object({
  pulls: z.array(
    z.object({
      card: z.object({
        id: z.string(),
        name: z.string(),
        imageUrl: z.string().nullable(),
        rarity: z.string(),
        element: cardElementEnum.nullable(),
        archetype: cardArchetypeEnum,
        variant: z.string(),
        set: z.object({ id: z.string(), name: z.string() }),
      }),
      wasDuplicate: z.boolean(),
      newFinish: z.boolean(),
      dustEarned: z.number().int(),
      pityCurrent: z.number().int(),
      wasFreePull: z.boolean(),
      wasGoldenBall: z.boolean(),
      wasBoostGuarantee: z.boolean(),
      // Succès débloqués par cette carte (affichés au flip de la carte).
      unlockedAchievements: z.array(unlockedAchievementSchema).optional(),
    }),
  ),
  tokensRemaining: z.number().int(),
  xpGained: z.number().int(),
  unlockedAchievements: z.array(unlockedAchievementSchema).optional(),
})

// ── POST /pulls/capsules/:type ──────────────────────────────────────────────

export const capsuleTypeEnum = z.enum([
  'ASTRAL',
  'FIRE',
  'WATER',
  'NATURE',
  'EARTH',
  'COMET',
])

export const pullCapsuleParamsSchema = z.object({ type: capsuleTypeEnum })

export const pullCapsuleResponseSchema = pullBatchResponseSchema.extend({
  capsulesRemaining: z.number().int(),
  capsulePityCurrent: z.number().int(),
})

// ── GET /pulls/history ──────────────────────────────────────────────────────

export const pullsHistoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

// ── GET /pulls/recent ───────────────────────────────────────────────────────

const cardRarityEnum = z.enum([
  'COMMON',
  'UNCOMMON',
  'RARE',
  'EPIC',
  'LEGENDARY',
])

// Comma-separated list (e.g. ?rarities=EPIC,LEGENDARY). Parsed into an
// array on the server side because Fastify only ships strings in querystrings.
const raritiesCsvSchema = z
  .string()
  .transform((raw) =>
    raw
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter((s) => s.length > 0),
  )
  .pipe(z.array(cardRarityEnum))
  .optional()

export const pullsRecentQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  before: z.string().datetime().optional(),
  teamId: z.string().uuid().optional(),
  rarities: raritiesCsvSchema,
})

// ── GET /pulls/rates ────────────────────────────────────────────────────────

export const dropRatesResponseSchema = z.object({
  rates: z.array(z.object({ rarity: cardRarityEnum, pct: z.number() })),
})

// ── GET /capsules ───────────────────────────────────────────────────────────

export const capsulesResponseSchema = z.object({
  capsules: z.array(
    z.object({
      type: capsuleTypeEnum,
      quantity: z.number().int(),
      pityCurrent: z.number().int(),
      pityThreshold: z.number().int(),
    }),
  ),
})

// ── GET /capsules/comet ─────────────────────────────────────────────────────

const cometCardSchema = z.object({
  id: z.string(),
  name: z.string(),
  imageUrl: z.string().nullable(),
  rarity: z.string(),
  element: cardElementEnum.nullable(),
  archetype: cardArchetypeEnum,
  set: z.object({ id: z.string(), name: z.string() }),
})

export const cometCapsuleResponseSchema = z.object({
  current: z.object({ endsAt: z.string(), cards: z.array(cometCardSchema) }),
  next: z.object({ startsAt: z.string(), cards: z.array(cometCardSchema) }),
})

// ── GET /tokens/balance ─────────────────────────────────────────────────────

export const tokensBalanceResponseSchema = z.object({
  tokens: z.number().int(),
  maxStock: z.number().int(),
  nextTokenAt: z.string().nullable(),
  pityCurrent: z.number().int(),
  pityThreshold: z.number().int(),
})

// ── GET /tokens/next-at ─────────────────────────────────────────────────────

export const tokensNextAtResponseSchema = z.object({
  nextTokenAt: z.string().nullable(),
  tokens: z.number().int(),
})

// ── GET /pulls/history (réponse) ────────────────────────────────────────────

export const pullsHistoryResponseSchema = z.object({
  pulls: z.array(
    z.object({
      id: z.string(),
      pulledAt: z.string(),
      wasDuplicate: z.boolean(),
      dustEarned: z.number().int(),
      card: z.object({
        id: z.string(),
        name: z.string(),
        imageUrl: z.string().nullable(),
        rarity: z.string(),
        variant: z.string(),
      }),
    }),
  ),
  total: z.number().int(),
  page: z.number().int(),
  limit: z.number().int(),
})

// ── GET /pulls/recent (réponse) ─────────────────────────────────────────────

export const pullsRecentResponseSchema = z.object({
  entries: z.array(
    z.object({
      username: z.string(),
      cardName: z.string(),
      rarity: z.string(),
      variant: z.string(),
      cardId: z.string(),
      imageUrl: z.string().nullable(),
      setName: z.string(),
      pulledAt: z.string(),
    }),
  ),
  hasMore: z.boolean(),
})
