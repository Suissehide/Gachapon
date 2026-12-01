import { z } from 'zod/v4'

const blockerSchema = z
  .enum(['LEVEL', 'CAMPAIGN', 'DUEL', 'BET', 'PENDING_REWARDS'])
  .nullable()

export const prestigeStatusSchema = z.object({
  rank: z.number().int(),
  points: z.number().int(),
  pointsPerRank: z.number().int(),
  blocker: blockerSchema,
  freeTokens: z.number().int(),
  tokenBlocker: blockerSchema,
})

export const prestigeBodySchema = z.object({
  username: z.string().max(100),
  useFreeToken: z.boolean().optional(),
})
