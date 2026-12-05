import { z } from 'zod/v4'

import { ALCHEMY_MAX_COUNT } from '../../../../domain/alchemy/alchemy-rules'

export const transmuteBodySchema = z.object({
  fromRarity: z.enum(['COMMON', 'UNCOMMON', 'RARE', 'EPIC']),
  picks: z
    .array(
      z.object({
        userCardId: z.string().uuid(),
        amount: z.number().int().min(1),
      }),
    )
    .min(1)
    // Une entrée par carte différente : un lot ×N peut en mobiliser des
    // centaines, la borne réelle est la taille du roster.
    .max(1000),
  count: z.number().int().min(1).max(ALCHEMY_MAX_COUNT).default(1),
})

export const reserveBodySchema = z.object({
  userCardId: z.string().uuid(),
  reserved: z.boolean(),
})
