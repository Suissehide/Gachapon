import { isAstralElement } from '../element'
import type { GridRules } from './grid-rules'
import {
  type Effect,
  MAX_ENERGY_PCT,
  MAX_REVIVE_PCT,
  type Spell,
  STAT_DOWN,
} from './spell'

/** Grossit une valeur, sans dépasser `cap`. */
type Up = (value: number, cap?: number) => number

const PARTS = ['atkPct', 'defPct', 'casterHpPct', 'maxHpPct'] as const

/** Les parts de stat d'un effet : dégâts, soins, boucliers, bombes. */
function scaleParts(effect: Effect, up: Up): Effect {
  const out: Effect & Partial<Record<(typeof PARTS)[number], number>> = {
    ...effect,
  }
  for (const key of PARTS) {
    const value = out[key]
    if (value !== undefined) {
      out[key] = up(value)
    }
  }
  return out
}

function scaleEffect(effect: Effect, up: Up): Effect {
  switch (effect.type) {
    case 'DAMAGE_MAX_HP':
      return { ...effect, pct: up(effect.pct) }
    case 'STATUS':
      return effect.pct === undefined
        ? { ...effect }
        : {
            ...effect,
            // Un malus de stat de 100 % annulerait la stat.
            pct: up(effect.pct, STAT_DOWN.has(effect.status) ? 99 : undefined),
          }
    case 'ENERGY_GIVE':
    case 'ENERGY_DRAIN':
      return { ...effect, pct: up(effect.pct, MAX_ENERGY_PCT) }
    case 'REVIVE':
      return { ...effect, hpPct: up(effect.hpPct, MAX_REVIVE_PCT) }
    case 'SUMMON':
      return {
        ...effect,
        summon: {
          ...effect.summon,
          hpPct: up(effect.summon.hpPct, 100),
          atkPct: up(effect.summon.atkPct, 100),
        },
      }
    default:
      return scaleParts(effect, up)
  }
}

/**
 * La fiche d'un sort au palier donné : chaque palier ajoute
 * `rules.spellPalierPct` % à ses chiffres, et une carte Lumière ou Ténèbres
 * `rules.astralSpellPct` % par-dessus. Durées, coût, forme et seuils ne
 * bougent pas, et une valeur ne dépasse jamais ce que la validation accepte.
 */
export function scaleSpell(
  spell: Spell,
  palier: number,
  rules: GridRules,
  /** L'élément du lanceur ; un monstre garde sa fiche telle quelle. */
  element: string | null = null,
): Spell {
  const astral = isAstralElement(element) ? 1 + rules.astralSpellPct / 100 : 1
  const factor = (1 + (rules.spellPalierPct * (palier - 1)) / 100) * astral
  const up: Up = (value, cap = Number.POSITIVE_INFINITY) =>
    Math.min(cap, Math.round(value * factor * 10) / 10)
  return {
    ...spell,
    shape: { ...spell.shape },
    effects: spell.effects.map((effect) => scaleEffect(effect, up)),
  }
}
