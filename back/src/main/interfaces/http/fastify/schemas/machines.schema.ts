import { z } from 'zod/v4'

export const machinesStateSchema = z.object({
  selected: z.string().nullable(),
  machines: z.array(
    z.object({
      code: z.string(),
      name: z.string(),
      hint: z.string(),
      source: z.enum(['SHOP', 'UNLOCK']),
      onSale: z.boolean(),
      owned: z.boolean(),
      isNew: z.boolean(),
      progress: z
        .object({ current: z.number().int(), target: z.number().int() })
        .nullable(),
    }),
  ),
})

export const selectMachineSchema = z.object({
  code: z.string().max(50).nullable(),
})

export const selectedMachineSchema = z.object({
  selected: z.string().nullable(),
})
