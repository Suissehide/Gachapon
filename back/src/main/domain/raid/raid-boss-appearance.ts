import { z } from 'zod/v4'

/**
 * La fiche d'un boss de raid en base : seule son apparence est lue. Les
 * autres clés qu'elle porte encore sont laissées telles quelles.
 */
export const raidBossSpecSchema = z.looseObject({
  appearance: z.string().nullish(),
})

/** Clé de l'illustration du boss, ou `null` si la fiche n'en donne pas. */
export function raidBossAppearance(spec: unknown): string | null {
  const parsed = raidBossSpecSchema.safeParse(spec)
  return parsed.success ? (parsed.data.appearance ?? null) : null
}
