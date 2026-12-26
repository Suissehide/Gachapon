import { z } from 'zod/v4'

import { MAX_PALIER } from '../../../../domain/card-leveling/card-leveling.domain'
import { COMBAT_TEAM_KEY_TUPLE } from '../../../../domain/combat/combat-team-keys'
import { ELEMENTS } from '../../../../domain/combat/element'
import { cardArchetypeEnum } from './admin-cards.schema'
import { boardViewSchema } from './campaign.schema'

const gridCellSchema = z.object({ q: z.number().int(), r: z.number().int() })

export const combatTeamPutBodySchema = z.object({
  userCardIds: z.array(z.string().uuid()).min(1).max(5),
  // Une case par carte, dans le même ordre. Absent : placement par défaut.
  cells: z.array(gridCellSchema).max(5).optional(),
})

export const combatTeamKeyParamSchema = z.object({
  // La clé est validée contre la liste de référence : une clé inconnue est un
  // 400, jamais une ligne parasite en base.
  key: z.enum(COMBAT_TEAM_KEY_TUPLE),
})

export const combatPointsResponseSchema = z.object({
  combatPoints: z.number().int(),
  maxStock: z.number().int(),
  regenSeconds: z.number().int(),
  battleCost: z.number().int(),
  sweepCost: z.number().int(),
  nextCombatPointAt: z.date().nullable(),
})

export const teamUnitSchema = z.object({
  userCardId: z.string(),
  cell: gridCellSchema,
  cardId: z.string(),
  cardName: z.string(),
  cardImageUrl: z.string().nullable(),
  element: z.string().nullable(),
  rarity: z.string(),
  variant: z.string(),
  level: z.number().int(),
  palier: z.number().int(),
  archetype: cardArchetypeEnum,
  stats: z.object({
    hp: z.number().int(),
    atk: z.number().int(),
    def: z.number().int(),
    spd: z.number().int(),
    critRate: z.number(),
    critDmg: z.number(),
    armorPen: z.number(),
    lifesteal: z.number(),
  }),
})

export const combatTeamResponseSchema = z.object({
  team: z.array(teamUnitSchema),
  /** Vrai quand ce mode n'a pas d'équipe à lui et joue celle de la campagne. */
  inherited: z.boolean(),
})

export const combatTeamsResponseSchema = z.object({
  teams: z.record(z.string(), combatTeamResponseSchema),
})

export const combatSpellParamSchema = z.object({ code: z.string().max(16) })
export const combatSpellQuerySchema = z.object({
  palier: z.coerce.number().int().min(1).max(MAX_PALIER).default(1),
})
export const combatSpellResponseSchema = z.object({
  nameFr: z.string(),
  nameEn: z.string(),
  cost: z.number(),
  startEnergy: z.number(),
  linesFr: z.array(z.string()),
  linesEn: z.array(z.string()),
  kinds: z.array(z.string()),
})

export const combatSpellDemoQuerySchema = z.object({
  palier: z.coerce.number().int().min(1).max(MAX_PALIER).default(1),
  level: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_PALIER * 10)
    .default(1),
})
export const combatSpellDemoResponseSchema = z.object({
  teamA: z.array(z.unknown()),
  teamB: z.array(z.unknown()),
  log: z.array(z.unknown()),
  board: boardViewSchema,
  durationMs: z.number(),
})

/** Tous les plateaux, sans décor : de quoi dessiner une grille par son id. */
export const combatBoardsResponseSchema = z.object({
  boards: z.array(boardViewSchema.omit({ theme: true })),
})

export const combatDummyBodySchema = z.object({
  dummies: z
    .array(
      z.object({
        element: z.enum(ELEMENTS).nullable(),
        def: z.number().int().min(0).max(100_000),
        atk: z.number().int().min(0).max(100_000),
      }),
    )
    .min(1)
    .max(3),
})

export const combatDummyResponseSchema = z.object({
  teamA: z.array(z.unknown()),
  teamB: z.array(z.unknown()),
  log: z.array(z.unknown()),
  damageByDummy: z.array(z.number().int()),
  board: boardViewSchema,
  durationMs: z.number(),
})
