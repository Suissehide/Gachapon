import { z } from 'zod/v4'

export const prestigeStatusSchema = z.object({
  rank: z.number().int(),
  points: z.number().int(),
  pointsPerRank: z.number().int(),
  blocker: z
    .enum(['LEVEL', 'CAMPAIGN', 'DUEL', 'BET', 'PENDING_REWARDS'])
    .nullable(),
})

export const prestigeBodySchema = z.object({
  username: z.string().max(100),
})
