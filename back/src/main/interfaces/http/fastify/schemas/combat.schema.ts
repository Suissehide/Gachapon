import { z } from 'zod/v4'

import { MAX_PALIER } from '../../../../domain/card-leveling/card-leveling.domain'
import { COMBAT_TEAM_KEY_TUPLE } from '../../../../domain/combat/combat-team-keys'
import { ELEMENTS } from '../../../../domain/combat/element'
import { CARD_ROSTER } from '../../../../domain/content/card-roster'
import { cardArchetypeEnum } from './admin-cards.schema'

const gridCellSchema = z.object({ q: z.number().int(), r: z.number().int() })

export const combatTeamPutBodySchema = z.object({
  userCardIds: z.array(z.string().uuid()).min(1).max(3),
  // Une case par carte, dans le même ordre. Absent : placement par défaut.
  cells: z.array(gridCellSchema).max(3).optional(),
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
  passiveKey: z.string().nullable(),
  passiveLabel: z.string().nullable(),
  archetype: cardArchetypeEnum,
  ultimateLabel: z.string(),
  ultimateDescription: z.string(),
  stats: z.object({
    hp: z.number().int(),
    atk: z.number().int(),
    def: z.number().int(),
    spd: z.number().int(),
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

const attackPatternEnum = z.enum([
  'BASIC',
  'AOE_3',
  'MULTI_2',
  'MONO_AMPLIFIED',
  'MONO_DOUBLE',
])

const simulatorUnitSchema = z.object({
  id: z.string(),
  name: z.string().optional(),
  hp: z.number().int().positive(),
  atk: z.number().int().nonnegative(),
  def: z.number().int().nonnegative(),
  spd: z.number().int().nonnegative(),
  attackPattern: attackPatternEnum,
  passiveKey: z.string().nullable(),
  element: z.string().nullable().optional(),
  archetype: cardArchetypeEnum.nullable().optional(),
  palier: z.number().int().min(1).max(MAX_PALIER),
  // Défauts alignés sur DEFAULTS (config.service.ts) : préservent la
  // compatibilité des charges utiles existantes de cette route de debug
  // admin, où ces 4 stats n'étaient pas encore envoyées.
  critRate: z.number().nonnegative().max(100).default(5),
  critDmg: z.number().nonnegative().default(150),
  armorPen: z.number().nonnegative().default(0),
  lifesteal: z.number().nonnegative().default(0),
})

export const combatDebugBattleBodySchema = z.object({
  teamA: z.array(simulatorUnitSchema).min(1).max(3),
  teamB: z.array(simulatorUnitSchema).min(1).max(3),
  seed: z.string().min(1).max(64),
  timeoutTurns: z.number().int().min(1).max(100).optional(),
  elementAdvantageMult: z.number().positive().optional(),
  elementAdvantageCritBonus: z.number().nonnegative().optional(),
  elementDisadvantageMult: z.number().positive().optional(),
})

export const combatDebugBattleResponseSchema = z.object({
  won: z.enum(['A', 'B']).nullable(),
  // LogEntry is a discriminated union — keep loose at the schema layer
  log: z.array(z.unknown()),
  turns: z.number().int(),
})

const gridDebugEntrantSchema = z.object({
  code: z.string().refine((code) => code in CARD_ROSTER, 'Carte inconnue'),
  cell: z.object({ q: z.number().int(), r: z.number().int() }),
  level: z
    .number()
    .int()
    .min(1)
    .max(10 * MAX_PALIER),
  boss: z.boolean().optional(),
})

export const combatGridDebugBodySchema = z.object({
  teamA: z.array(gridDebugEntrantSchema).min(1).max(5),
  teamB: z.array(gridDebugEntrantSchema).min(1).max(5),
  seed: z.string().min(1).max(64),
})

export const combatGridDebugResponseSchema = z.object({
  // Unités et journal suivent les types du moteur, déjà testés côté domaine.
  units: z.array(z.unknown()),
  won: z.enum(['A', 'B']).nullable(),
  durationMs: z.number(),
  log: z.array(z.unknown()),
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
})

export const combatDummyBodySchema = z.object({
  dummies: z
    .array(
      z.object({
        element: z.enum(ELEMENTS).nullable(),
        def: z.number().int().min(0).max(100_000),
        atk: z.number().int().min(0).max(100_000),
        attackPattern: attackPatternEnum,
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
  turns: z.number().int(),
})
