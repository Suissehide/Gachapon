import { z } from 'zod/v4'

import { CARD_ARCHETYPES } from '../../../../types/domain/combat/archetype.types'

export const cardRarityEnum = z.enum([
  'COMMON',
  'UNCOMMON',
  'RARE',
  'EPIC',
  'LEGENDARY',
])

export const cardElementEnum = z.enum([
  'FIRE',
  'WATER',
  'NATURE',
  'EARTH',
  'LIGHT',
  'DARK',
])

export const cardArchetypeEnum = z.enum(CARD_ARCHETYPES)

export const adminCardsQuerySchema = z.object({
  setId: z.string().uuid().optional(),
  rarity: cardRarityEnum.optional(),
})

export const adminCardIdParamSchema = z.object({ id: z.string().uuid() })

export const adminCardFieldsSchema = z.object({
  nameFr: z.string().min(1),
  nameEn: z.string().min(1),
  setId: z.string().uuid(),
  rarity: cardRarityEnum,
  dropWeight: z.coerce.number().positive(),
  element: cardElementEnum.nullish(),
  archetype: cardArchetypeEnum,
})

export const adminCardUpdateBodySchema = z.object({
  nameFr: z.string().min(1).optional(),
  nameEn: z.string().min(1).optional(),
  rarity: cardRarityEnum.optional(),
  dropWeight: z.number().positive().optional(),
  setId: z.string().uuid().optional(),
  imageUrl: z.string().url().nullable().optional(),
  element: cardElementEnum.nullish(),
  archetype: cardArchetypeEnum.optional(),
})
