import { describe, expect, it } from '@jest/globals'

import { DEFAULT_GRID_RULES } from '../../main/domain/combat/grid/grid-rules'
import type {
  Effect,
  Shape,
  Spell,
} from '../../main/domain/combat/grid/spell'
import {
  catalogProblem,
  rareBricksOf,
  spellSignature,
} from '../../main/domain/combat/grid/spell-catalog-rules'
import type { RosterCard } from '../../main/domain/content/card-roster'
import {
  CARD_ARCHETYPES,
  type CardArchetype,
} from '../../main/types/domain/combat/archetype.types'
import type { CardRarity } from '../../main/types/domain/gacha/gacha.types'

const R = DEFAULT_GRID_RULES
const HIT: Effect = { type: 'DAMAGE', atkPct: 120 }
const DOWN: Effect = {
  type: 'STATUS',
  status: 'DEF_DOWN',
  pct: 20,
  durationMs: 3000,
}

const sheet = (
  shape: Shape['type'] | Shape,
  effects: Effect[],
  over: Partial<Spell> = {},
): Spell => ({
  id: 's',
  cost: 100,
  shape: typeof shape === 'string' ? ({ type: shape } as Shape) : shape,
  effects,
  ...over,
})

const card = (
  archetype: CardArchetype = 'FIGHTER',
  rarity: CardRarity = 'RARE',
): RosterCard => ({ rarity, archetype, element: 'FIRE', family: 'humans' })

describe('spellSignature', () => {
  const same = (a: Spell, b: Spell) =>
    expect(spellSignature(a)).toBe(spellSignature(b))
  const differ = (a: Spell, b: Spell) =>
    expect(spellSignature(a)).not.toBe(spellSignature(b))

  it('s’écrit forme, puis lignes triées', () => {
    expect(
      spellSignature(
        sheet('TARGET', [
          { ...DOWN, when: { if: 'TARGET_HP_BELOW', pct: 50 } },
          HIT,
        ]),
      ),
    ).toBe('TARGET|DAMAGE:atk;STATUS:DEF_DOWN?TARGET_HP_BELOW')
  })

  it('ignore l’ordre des lignes et les chiffres', () => {
    same(sheet('TARGET', [HIT, DOWN]), sheet('TARGET', [DOWN, HIT]))
    same(
      sheet('TARGET', [HIT, DOWN], { cost: 90 }),
      sheet('TARGET', [
        { type: 'DAMAGE', atkPct: 300 },
        { ...DOWN, pct: 40, durationMs: 1000 },
      ]),
    )
    same(
      sheet({ type: 'LINE', length: 3 }, [HIT]),
      sheet({ type: 'LINE', length: 5 }, [HIT]),
    )
  })

  it('distingue la forme, la stat, les coups multiples, la condition et le destinataire', () => {
    const base = sheet('TARGET', [HIT])
    differ(base, sheet('WEAKEST_ENEMY', [HIT]))
    differ(base, sheet('TARGET', [{ type: 'DAMAGE', defPct: 120 }]))
    differ(base, sheet('TARGET', [{ ...HIT, hits: 3 }]))
    differ(
      base,
      sheet('TARGET', [{ ...HIT, when: { if: 'TARGET_HAS_DEBUFF' } }]),
    )
    const heal: Effect = { type: 'HEAL', atkPct: 50, to: 'SELF' }
    differ(
      sheet('TARGET', [HIT, heal]),
      sheet('TARGET', [HIT, { ...heal, to: 'LOWEST_ALLY' }]),
    )
    differ(
      sheet('TARGET', [HIT, heal]),
      sheet('TARGET', [HIT, { type: 'HEAL', maxHpPct: 10, to: 'SELF' }]),
    )
    differ(
      sheet('TARGET', [
        { ...HIT, when: { if: 'TARGET_HAS', status: 'FREEZE' } },
      ]),
      sheet('TARGET', [{ ...HIT, when: { if: 'TARGET_HAS', status: 'DOT' } }]),
    )
  })
})

describe('catalogProblem', () => {
  const problem = (s: Spell, c: RosterCard = card()) => catalogProblem(s, c, R)

  it.each(CARD_ARCHETYPES)('accepte une fiche saine pour %s', (archetype) => {
    expect(
      problem(sheet({ type: 'LINE', length: 4 }, [HIT, DOWN]), card(archetype)),
    ).toBeNull()
  })

  it('refuse une forme trop courte pour la portée de l’archétype', () => {
    const short = sheet({ type: 'LINE', length: 2 }, [HIT])
    expect(problem(short, card('FIGHTER'))).toBeNull()
    expect(problem(short, card('RANGER'))).toMatch(/plus courte que la portée/)
  })

  it('accepte un malus que le palier maximal écrête', () => {
    expect(problem(sheet('TARGET', [{ ...DOWN, pct: 90 }]))).toBeNull()
  })

  const EXECUTE: Effect = { type: 'EXECUTE', belowPct: 15 }
  const status = (id: 'STUN' | 'FREEZE' | 'ENDURE', durationMs: number): Effect => ({
    type: 'STATUS',
    status: id,
    durationMs,
  })

  it.each<[string, Spell, RegExp]>([
    [
      'brique rare sur une rare',
      sheet('TARGET', [HIT, EXECUTE]),
      /brique rare/,
    ],
    [
      'aucune ligne sans condition',
      sheet('TARGET', [{ ...HIT, when: { if: 'TARGET_HAS_DEBUFF' } }]),
      /aucune ligne sans condition/,
    ],
    [
      'gel puis dégât',
      sheet('TARGET', [status('FREEZE', 1500), HIT]),
      /briserait son propre gel/,
    ],
    [
      'étourdissement de 3 s',
      sheet('TARGET', [status('STUN', 3000)]),
      /contrôle trop longue/,
    ],
    ['sort trop peu cher', sheet('TARGET', [HIT], { cost: 60 }), /coût/],
    ['sort trop cher', sheet('TARGET', [HIT], { cost: 160 }), /coût/],
    [
      'chiffre à virgule',
      sheet('TARGET', [{ type: 'DAMAGE', atkPct: 112.5 }]),
      /chiffre non rond/,
    ],
    [
      'durée hors pas',
      sheet('TARGET', [{ ...DOWN, durationMs: 2300 }]),
      /chiffre non rond/,
    ],
  ])('refuse : %s', (_name, s, message) => {
    expect(problem(s)).toMatch(message)
  })

  it('laisse le gel après le dégât, et le dégât destiné à un autre', () => {
    expect(problem(sheet('TARGET', [HIT, status('FREEZE', 1500)]))).toBeNull()
  })

  it('réserve les briques rares aux légendaires, protections courtes', () => {
    const legend = card('FIGHTER', 'LEGENDARY')
    expect(problem(sheet('TARGET', [HIT, EXECUTE]), legend)).toBeNull()
    expect(rareBricksOf(sheet('TARGET', [HIT, EXECUTE]))).toEqual(['EXECUTE'])
    expect(
      problem(sheet('SELF', [status('ENDURE', 4000)]), legend),
    ).toMatch(/protection trop longue/)
    expect(rareBricksOf(sheet('SELF', [status('ENDURE', 3000)]))).toEqual([
      'ENDURE',
    ])
  })

  it('exige un coût double pour une résurrection', () => {
    const raise = (cost: number) =>
      sheet({ type: 'DEAD_ALLY' }, [{ type: 'REVIVE', hpPct: 30 }], { cost })
    const legend = card('SUPPORT', 'LEGENDARY')
    expect(problem(raise(200), legend)).toBeNull()
    expect(problem(raise(350), legend)).toMatch(/coût/)
  })
})
