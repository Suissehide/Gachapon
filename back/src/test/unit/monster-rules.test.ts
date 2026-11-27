import { describe, expect, it } from '@jest/globals'

import { DEFAULT_GRID_RULES } from '../../main/domain/combat/grid/grid-rules'
import type { Effect, Shape, Spell } from '../../main/domain/combat/grid/spell'
import {
  budgetTarget,
  spellBudget,
} from '../../main/domain/combat/grid/spell-budget'
import type { MonsterVariant } from '../../main/domain/content/monsters/monster'
import {
  bossSpellProblem,
  monsterProblem,
  totemSpellProblem,
} from '../../main/domain/content/monsters/monster-rules'

const R = DEFAULT_GRID_RULES
const sheet = (shape: Shape['type'], effects: Effect[]): Spell => ({
  id: 's',
  cost: 100,
  shape: { type: shape } as Shape,
  effects,
})
/** Un Combattant dont le sort vaut `share` fois sa cible de budget. */
function fighter(share: number): MonsterVariant {
  const unit = spellBudget(
    sheet('TARGET', [{ type: 'DAMAGE', atkPct: 100 }]),
    'FIGHTER',
  )
  const atkPct = Math.round((budgetTarget('FIGHTER') * share * 100) / unit / 5) * 5
  return {
    family: 'gnolls',
    element: 'DARK',
    archetype: 'FIGHTER',
    nameFr: 'x',
    nameEn: 'x',
    spell: sheet('TARGET', [{ type: 'DAMAGE', atkPct }]),
  }
}

describe('monsterProblem', () => {
  it('accepte une fiche saine, dans son rôle', () => {
    expect(monsterProblem(fighter(1), 'FIGHTER', R)).toBeNull()
  })

  it('refuse un budget hors bande', () => {
    expect(monsterProblem(fighter(1.4), 'FIGHTER', R)).toMatch(/budget/)
    expect(monsterProblem(fighter(0.6), 'FIGHTER', R)).toMatch(/budget/)
  })

  it('à contre-emploi, vise 85 % du budget', () => {
    expect(monsterProblem(fighter(0.85), 'TANK', R)).toBeNull()
    expect(monsterProblem(fighter(0.9), 'FIGHTER', R)).toBeNull()
    expect(monsterProblem(fighter(1.1), 'TANK', R)).toMatch(/budget/)
    expect(monsterProblem(fighter(0.75), 'FIGHTER', R)).toMatch(/budget/)
    expect(monsterProblem(fighter(0.75), 'TANK', R)).toBeNull()
  })

  it('refuse une brique rare', () => {
    const v = fighter(1)
    v.spell.effects.push({ type: 'EXECUTE', belowPct: 15 })
    expect(monsterProblem(v, 'FIGHTER', R)).toMatch(/brique rare/)
  })
})

describe('bossSpellProblem', () => {
  const hit: Effect = { type: 'DAMAGE', atkPct: 150 }

  it('accepte une brique rare, sauf la résurrection', () => {
    expect(
      bossSpellProblem(
        sheet('TARGET', [hit, { type: 'EXECUTE', belowPct: 15 }]),
        1,
        R,
      ),
    ).toBeNull()
    expect(
      bossSpellProblem(
        { ...sheet('DEAD_ALLY', [{ type: 'REVIVE', hpPct: 30 }]), cost: 200 },
        1,
        R,
      ),
    ).toMatch(/résurrection/)
  })

  it('garde les règles communes', () => {
    expect(
      bossSpellProblem(sheet('TARGET', [{ type: 'DAMAGE', atkPct: 112.5 }]), 1, R),
    ).toMatch(/chiffre non rond/)
  })
})

describe('totemSpellProblem', () => {
  const shield: Effect = { type: 'SHIELD', maxHpPct: 5, durationMs: 3000 }

  it('exige la forme « boss allié »', () => {
    expect(totemSpellProblem(sheet('ALLY_BOSS', [shield]), R)).toBeNull()
    expect(totemSpellProblem(sheet('ALL_ALLIES', [shield]), R)).toMatch(/boss/)
  })

  it('refuse un montant tiré de son attaque : un totem n’en a pas', () => {
    expect(
      totemSpellProblem(
        sheet('ALLY_BOSS', [{ type: 'HEAL', atkPct: 100 }]),
        R,
      ),
    ).toMatch(/attaque/)
  })
})
