import { describe, expect, it } from '@jest/globals'

import type { GridRules } from '../../main/domain/combat/grid/grid-rules'
import {
  type GridUnit,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import type {
  Effect,
  Shape,
  Spell,
} from '../../main/domain/combat/grid/spell'
import { battle, unit } from './grid-fixtures'

const DAMAGE: Effect = { type: 'DAMAGE', atkPct: 100 }
const REF: Spell = {
  id: 's',
  cost: 100,
  shape: { type: 'TARGET' },
  effects: [DAMAGE],
}

type Case = {
  spell?: Partial<Spell>
  unit?: Partial<GridUnit>
  rules?: Partial<GridRules>
}

const run = ({ spell, unit: over, rules }: Case) =>
  simulateGridBattle(
    battle([unit('A0', -1, 0, { spell: { ...REF, ...spell }, ...over })], [], {
      rules,
    }),
  )

const effects = (...list: Effect[]): Case => ({ spell: { effects: list } })
const shaped = (shape: Shape, ...list: Effect[]): Case => ({
  spell: { shape, effects: list.length > 0 ? list : [DAMAGE] },
})
const ALLIES: Shape = { type: 'ALL_ALLIES' }

describe('validation des sorts', () => {
  it.each<[string, Case]>([
    ['coût nul', { spell: { cost: 0 } }],
    ['coût négatif', { spell: { cost: -5 } }],
    ['coût non fini', { spell: { cost: Number.NaN } }],
    ['élan négatif', { spell: { startEnergy: -1 } }],
    ['élan au-delà du coût', { spell: { startEnergy: 101 } }],
    ['aucune ligne', effects()],
    ['cinq lignes', effects(DAMAGE, DAMAGE, DAMAGE, DAMAGE, DAMAGE)],
    ['dégâts sans part', effects({ type: 'DAMAGE' })],
    ['part nulle', effects({ type: 'DAMAGE', atkPct: 0 })],
    ['part négative', effects({ type: 'DAMAGE', atkPct: -10 })],
    [
      'part infinie',
      effects({ type: 'DAMAGE', atkPct: Number.POSITIVE_INFINITY }),
    ],
    ['zéro coup', effects({ type: 'DAMAGE', atkPct: 50, hits: 0 })],
    ['onze coups', effects({ type: 'DAMAGE', atkPct: 50, hits: 11 })],
    ['coups non entiers', effects({ type: 'DAMAGE', atkPct: 50, hits: 1.5 })],
    ['soin sans part', shaped(ALLIES, { type: 'HEAL' })],
    [
      'bouclier sans part',
      shaped(ALLIES, { type: 'SHIELD', durationMs: 3000 }),
    ],
    ['ligne de longueur nulle', shaped({ type: 'LINE', length: 0 })],
    ['ligne trop longue', shaped({ type: 'LINE', length: 7 })],
    ['ligne non entière', shaped({ type: 'LINE', length: 1.5 })],
    ['anneau de rayon nul', shaped({ type: 'RING', radius: 0 })],
    ['poussée trop longue', effects({ type: 'PUSH', cells: 7 })],
    [
      'ligne plus courte que la portée',
      { ...shaped({ type: 'LINE', length: 2 }), unit: { range: 3 } },
    ],
    [
      'cône plus court que la portée',
      { ...shaped({ type: 'CONE', length: 2 }), unit: { range: 3 } },
    ],
    ['saut d’une unité immobile', { ...effects({ type: 'LEAP' }), unit: { mobile: false } }],
    [
      'statut trop court',
      effects({ type: 'STATUS', status: 'STUN', durationMs: 50 }),
    ],
    [
      'dégâts sur la durée plus courts qu’un tick',
      effects({ type: 'DOT', atkPct: 20, durationMs: 500 }),
    ],
    [
      'régénération plus courte qu’un tick',
      shaped(ALLIES, {
        type: 'STATUS',
        status: 'REGEN',
        pct: 5,
        durationMs: 500,
      }),
    ],
    [
      'bonus de stat sans pourcentage',
      shaped(ALLIES, { type: 'STATUS', status: 'ATK_UP', durationMs: 3000 }),
    ],
    [
      'étourdissement avec pourcentage',
      effects({ type: 'STATUS', status: 'STUN', pct: 30, durationMs: 3000 }),
    ],
    [
      'malus de stat de 100 %',
      effects({
        type: 'STATUS',
        status: 'ATK_DOWN',
        pct: 100,
        durationMs: 3000,
      }),
    ],
    ['dégâts sur une forme alliée', shaped(ALLIES, DAMAGE)],
    ['dégâts sur soi', effects({ ...DAMAGE, to: 'SELF' })],
    [
      'malus sur soi',
      shaped(
        { type: 'SELF' },
        { type: 'STATUS', status: 'ATK_DOWN', pct: 30, durationMs: 3000 },
      ),
    ],
    ['soin sur un ennemi', effects({ type: 'HEAL', atkPct: 100 })],
    [
      'bonus sur les ennemis',
      shaped(
        { type: 'ALL_ENEMIES' },
        { type: 'STATUS', status: 'ATK_UP', pct: 30, durationMs: 3000 },
      ),
    ],
    ['poussée sur soi', effects({ type: 'PUSH', cells: 1, to: 'SELF' })],
    ['dissipation sur un allié', shaped({ type: 'LOWEST_ALLY' }, { type: 'DISPEL' })],
    ['nettoyage sur un ennemi', effects({ type: 'CLEANSE' })],
    [
      'condition au seuil invalide',
      effects({ ...DAMAGE, when: { if: 'TARGET_HP_BELOW', pct: 0 } }),
    ],
    // Fiches venues de données non typées.
    ['effet inconnu', effects({ type: 'RESURRECT' } as unknown as Effect)],
    ['forme inconnue', shaped({ type: 'BOSS_ALLY' } as unknown as Shape)],
    [
      'statut inconnu',
      effects({
        type: 'STATUS',
        status: 'POISON',
        durationMs: 3000,
      } as unknown as Effect),
    ],
    [
      'bouclier posé comme un statut',
      shaped(ALLIES, {
        type: 'STATUS',
        status: 'SHIELD',
        durationMs: 3000,
      } as unknown as Effect),
    ],
    [
      'condition inconnue',
      effects({ ...DAMAGE, when: { if: 'TARGET_IS_BOSS' } } as unknown as Effect),
    ],
    [
      'condition à seuil sans seuil',
      effects({ ...DAMAGE, when: { if: 'TARGET_HP_BELOW' } } as unknown as Effect),
    ],
    [
      'condition sur un statut inconnu',
      effects({
        ...DAMAGE,
        when: { if: 'TARGET_HAS', status: 'NOPE' },
      } as unknown as Effect),
    ],
    ['énergie par seconde négative', { unit: { energyPerSec: -1 } }],
    [
      'sans attaque et sans sort',
      { unit: { basicAttack: false, spell: undefined, energyPerSec: 10 } },
    ],
    ['sans attaque et sans énergie au temps', { unit: { basicAttack: false } }],
    ['castMs nul', { rules: { castMs: 0 } }],
    ['tickMs négatif', { rules: { tickMs: -1 } }],
    ['energyPerAttack non fini', { rules: { energyPerAttack: Number.NaN } }],
  ])('refuse : %s', (_nom, c) => {
    expect(() => run(c)).toThrow()
  })

  it.each<[string, Case]>([
    ['le sort de référence', {}],
    [
      'condition sur un bouclier',
      effects({ ...DAMAGE, when: { if: 'TARGET_HAS', status: 'SHIELD' } }),
    ],
    ['condition sans paramètre', effects({ ...DAMAGE, when: { if: 'ALLY_DEAD' } })],
    ['soin sur soi après une frappe', effects(DAMAGE, { type: 'HEAL', atkPct: 50, to: 'SELF' })],
    [
      'bouclier sur les alliés',
      shaped(ALLIES, { type: 'SHIELD', maxHpPct: 10, durationMs: 3000 }),
    ],
    ['dégâts sur la défense', effects({ type: 'DAMAGE', defPct: 200 })],
    ['élan égal au coût', { spell: { startEnergy: 100 } }],
    ['quatre lignes', effects(DAMAGE, DAMAGE, DAMAGE, DAMAGE)],
    [
      'ligne égale à la portée',
      { ...shaped({ type: 'LINE', length: 3 }), unit: { range: 3 } },
    ],
    [
      'tourelle',
      {
        ...shaped(ALLIES, { type: 'SHIELD', atkPct: 100, durationMs: 3000 }),
        unit: { basicAttack: false, energyPerSec: 20, mobile: false },
      },
    ],
  ])('accepte : %s', (_nom, c) => {
    expect(() => run(c)).not.toThrow()
  })
})
