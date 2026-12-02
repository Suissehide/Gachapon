import { z } from 'zod/v4'

import { WEEKLY_CHALLENGE_MODIFIERS } from '../../../../domain/campaign/weekly-challenge-rules'
import { battleResponseSchema, campaignStageSchema } from './campaign.schema'

export const weeklyChallengeViewSchema = z.object({
  weekKey: z.string(),
  endsAt: z.string(),
  stageId: z.string(),
  stageLabel: z.string(),
  modifiers: z.array(z.enum(WEEKLY_CHALLENGE_MODIFIERS)),
  enemies: campaignStageSchema.shape.enemies,
  recommendedPower: z.number(),
  boardId: z.string(),
  reward: z.object({
    capsules: z.number().int(),
    flawlessBonus: z.number().int(),
  }),
  cleared: z
    .object({ flawless: z.boolean(), capsules: z.number().int() })
    .nullable(),
})

export const weeklyChallengeResponseSchema = z.object({
  challenge: weeklyChallengeViewSchema.nullable(),
})

export const weeklyChallengeBattleResponseSchema = battleResponseSchema
  .omit({ rewards: true })
  .extend({
    flawless: z.boolean(),
    reward: z.object({ capsules: z.number().int() }).nullable(),
  })
