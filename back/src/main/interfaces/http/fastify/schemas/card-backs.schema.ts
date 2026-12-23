import { z } from 'zod/v4'

export const cardBacksStateSchema = z.object({
  selected: z.string().nullable(),
  backs: z.array(
    z.object({
      code: z.string(),
      name: z.string(),
      hint: z.string(),
      source: z.enum(['SHOP', 'UNLOCK', 'RESERVE']),
      owned: z.boolean(),
      isNew: z.boolean(),
      progress: z
        .object({ current: z.number().int(), target: z.number().int() })
        .nullable(),
    }),
  ),
})

export const selectCardBackSchema = z.object({
  code: z.string().max(50).nullable(),
})

export const selectedCardBackSchema = z.object({
  selected: z.string().nullable(),
})
