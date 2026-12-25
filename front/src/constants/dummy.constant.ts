import * as z from 'zod/v4-mini'

import type { DummySpec } from '../api/combat.api.ts'
import { ELEMENT_ORDER } from './card.constant.ts'

export const MAX_DUMMIES = 3

export const DEFAULT_DUMMY: DummySpec = {
  element: null,
  def: 0,
  atk: 0,
}

/** Réglages des mannequins, bornes alignées sur le back. */
const dummyStatSchema = z.int().check(z.minimum(0), z.maximum(100_000))

export const dummyListSchema = z
  .array(
    z.object({
      element: z.nullable(z.enum(ELEMENT_ORDER)),
      def: dummyStatSchema,
      atk: dummyStatSchema,
    }),
  )
  .check(z.minLength(1), z.maxLength(MAX_DUMMIES))

/**
 * Combat : les réglages viennent toujours de l'URL, la page de réglages les
 * y met avant d'y naviguer.
 */
export const dummySearchSchema = z.object({
  dummies: z.catch(dummyListSchema, [DEFAULT_DUMMY]),
})

/**
 * Réglages : absents de l'URL (lien du menu), la page reprend les derniers
 * réglages gardés dans le navigateur.
 */
export const dummySetupSearchSchema = z.object({
  dummies: z.catch(z.optional(dummyListSchema), undefined),
})
