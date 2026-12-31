import { describe, expect, it } from '@jest/globals'

import { DEFAULT_GRID_RULES } from '../../main/domain/combat/grid/grid-rules'
import {
  BUDGET_BAND,
  budgetTarget,
  inBudget,
  spellBudget,
} from '../../main/domain/combat/grid/spell-budget'
import { MAX_PALIER } from '../../main/domain/card-leveling/card-leveling.domain'
import { DEFAULT_BOARD } from '../../main/domain/combat/grid/board'
import { simulateGridBattle } from '../../main/domain/combat/grid/grid-simulator'
import { toGridUnit } from '../../main/domain/combat/grid/grid-unit-builder'
import {
  catalogProblem,
  RARE_BRICKS,
  rareBricksOf,
  spellSignature,
} from '../../main/domain/combat/grid/spell-catalog-rules'
import { scaleSpell } from '../../main/domain/combat/grid/spell-scale'
import { setBonusesFromConfig } from '../../main/domain/equipment/set-bonuses'
import { CARD_ROSTER } from '../../main/domain/content/card-roster'
import {
  CARD_SPELLS,
  cardSpell,
} from '../../main/domain/content/spells/catalog'
import { describeSpell } from '../../main/domain/content/spells/describe-spell'

const R = DEFAULT_GRID_RULES
const entries = Object.entries(CARD_SPELLS).map(([code, entry]) => ({
  code,
  card: CARD_ROSTER[code],
  ...entry,
}))
/** Les familles déjà écrites : le catalogue se remplit famille par famille. */
const families = new Set(entries.map((e) => e.card?.family))

/**
 * Une carte rare de tirage reste longtemps sans doublon, donc bloquée à bas
 * niveau : son sort part d'entrée et sort de la bande des autres raretés.
 */
const isReinforced = (e: (typeof entries)[number]): boolean =>
  e.card?.rarity === 'EPIC' || e.card?.rarity === 'LEGENDARY'

/** Ce qu'un sort d'épique ou de légendaire peut faire : une seule de ces voies. */
const DIRECTIONS: Record<string, readonly string[]> = {
  degats: ['DAMAGE', 'DAMAGE_MAX_HP', 'DOT', 'BOMB', 'EXECUTE', 'LEAP', 'MARK', 'DEF_DOWN', 'ANTI_HEAL'],
  volDeVie: ['DAMAGE', 'HEAL'],
  controle: ['STUN', 'FREEZE', 'SILENCE', 'ATK_DOWN', 'SPD_DOWN', 'MARK', 'ENERGY_DRAIN', 'STEAL_BUFFS', 'PULL', 'PUSH'],
  protection: ['SHIELD', 'DEF_UP', 'TAUNT', 'REFLECT', 'COUNTER', 'IMMUNITY', 'ENDURE', 'INVINCIBLE'],
  soin: ['HEAL', 'REGEN', 'CLEANSE', 'REVIVE', 'INVINCIBLE'],
  ralliement: ['ATK_UP', 'SPD_UP', 'ENERGY_GIVE'],
  invocation: ['SUMMON', 'ATK_UP', 'ATK_DOWN'],
}

/** Les valeurs présentes plus d'une fois, avec les cartes qui les portent. */
function duplicates(of: (e: (typeof entries)[number]) => string) {
  const seen = new Map<string, string[]>()
  for (const e of entries) {
    seen.set(of(e), [...(seen.get(of(e)) ?? []), e.code])
  }
  return [...seen.entries()].filter(([, codes]) => codes.length > 1)
}

describe('catalogue des sorts', () => {
  it('donne un sort à chaque carte des familles écrites, et à elles seules', () => {
    const expected = Object.keys(CARD_ROSTER)
      .filter((code) => families.has(CARD_ROSTER[code]?.family))
      .sort()
    expect(entries.map((e) => e.code).sort()).toEqual(expected)
    expect(entries.length).toBeGreaterThan(0)
  })

  it('nomme chaque fiche par le code de sa carte', () => {
    for (const e of entries) {
      expect(e.spell.id).toBe(e.code.toLowerCase())
    }
  })

  it('ne contient que des fiches conformes aux règles du catalogue', () => {
    const problems = entries.flatMap((e) => {
      const problem = e.card && catalogProblem(e.spell, e.card, R)
      return problem ? [`${e.code} : ${problem}`] : []
    })
    expect(problems).toEqual([])
  })

  it('tient chaque sort dans la bande de budget', () => {
    const out = entries.flatMap((e) => {
      if (isReinforced(e)) {
        return []
      }
      const budget = e.card ? spellBudget(e.spell, e.card.archetype) : 0
      return e.card && inBudget(budget, e.card.archetype) ? [] : [`${e.code} : ${budget.toFixed(2)}`]
    })
    expect(out).toEqual([])
  })

  it('charge d’avance le sort des épiques et des légendaires', () => {
    const slow = entries.filter(
      (e) => isReinforced(e) && e.spell.startEnergy !== e.spell.cost,
    )
    expect(slow.map((e) => e.code)).toEqual([])
  })

  it('garde aux épiques et aux légendaires une seule direction, en 3 effets au plus', () => {
    const scattered = entries.filter((e) => {
      const kinds = e.spell.effects.map((x) =>
        x.type === 'STATUS' ? x.status : x.type,
      )
      return (
        isReinforced(e) &&
        (kinds.length > 3 ||
          !Object.values(DIRECTIONS).some((d) =>
            kinds.every((k) => d.includes(k)),
          ))
      )
    })
    expect(scattered.map((e) => e.code)).toEqual([])
  })

  it('ne réduit jamais l’ATQ ou la vitesse de plus de 70 %, même au dernier palier', () => {
    const crushing = entries.filter((e) =>
      scaleSpell(e.spell, MAX_PALIER, R, e.card?.element).effects.some(
        (x) =>
          x.type === 'STATUS' &&
          (x.status === 'ATK_DOWN' || x.status === 'SPD_DOWN') &&
          (x.pct ?? 0) > 70,
      ),
    )
    expect(crushing.map((e) => e.code)).toEqual([])
  })

  it('met le sort des légendaires au-dessus de la bande', () => {
    const weak = entries.filter(
      (e) =>
        e.card?.rarity === 'LEGENDARY' &&
        spellBudget(e.spell, e.card.archetype) <=
          budgetTarget(e.card.archetype) * (1 + BUDGET_BAND.tolerance),
    )
    expect(weak.map((e) => e.code)).toEqual([])
  })

  it('ne répète ni signature, ni nom, ni texte', () => {
    expect(duplicates((e) => spellSignature(e.spell))).toEqual([])
    expect(duplicates((e) => e.nameFr)).toEqual([])
    expect(duplicates((e) => e.nameEn)).toEqual([])
    for (const locale of ['fr', 'en'] as const) {
      expect(
        duplicates((e) => describeSpell(e.spell, locale).join(' ')),
      ).toEqual([])
    }
  })

  it('fait achever leur cible aux cartes qui sautent au plus loin', () => {
    const leapers = entries.filter(
      (e) =>
        e.spell.shape.type === 'FARTHEST_ENEMY' &&
        e.spell.effects.some((effect) => effect.type === 'LEAP'),
    )
    expect(leapers.length).toBeGreaterThan(0)
    for (const e of leapers) {
      expect(e.spell.shape).toEqual({
        type: 'FARTHEST_ENEMY',
        finishBelowPct: 50,
      })
      expect(describeSpell(e.spell, 'fr').join(' ')).toContain(
        'Vise sa cible actuelle si elle a moins de 50 % de PV, sinon l’ennemi le plus éloigné.',
      )
    }
  })

  it('couvre les 602 cartes du jeu', () => {
    expect(Object.keys(CARD_SPELLS).sort()).toEqual(
      Object.keys(CARD_ROSTER).sort(),
    )
    expect(entries).toHaveLength(602)
  })

  it('réserve les briques rares à 8 à 12 légendaires, chacune servie', () => {
    const rare = entries.filter((e) => rareBricksOf(e.spell).length > 0)
    expect(rare.every((e) => e.card?.rarity === 'LEGENDARY')).toBe(true)
    expect(rare.length).toBeGreaterThanOrEqual(8)
    expect(rare.length).toBeLessThanOrEqual(12)
    const used = new Set(rare.flatMap((e) => rareBricksOf(e.spell)))
    expect([...used].sort()).toEqual([...RARE_BRICKS].sort())
  })

  it('donne à chaque carte une unité que le moteur accepte, à tout palier', () => {
    const setDefs = setBonusesFromConfig({
      'set.fureurCritDmgPct': 35,
      'set.affutCritRatePct': 25,
      'set.sangsueLifestealPct': 8,
      'set.perceeArmorPenPct': 20,
      'set.assautAtkPct': 16,
      'set.colosseHpPct': 12,
      'set.celeriteSpdPct': 8,
    })
    for (const e of entries) {
      for (const palier of [1, MAX_PALIER]) {
        const unit = toGridUnit(
          {
            id: 'A0',
            cell: { q: -1, r: 0 },
            code: e.code,
            level: 1,
            palier,
            finishes: [],
            pieces: [],
            setDefs,
            baseStats: { critRate: 5, critDmg: 150, armorPen: 0, lifesteal: 0 },
            spell: e.spell,
          },
          R,
        )
        expect(() =>
          simulateGridBattle({
            board: DEFAULT_BOARD,
            teamA: [unit],
            teamB: [],
            seed: 's',
          }),
        ).not.toThrow()
      }
    }
  })

  it('rend le sort d’une carte, et refuse une carte sans sort', () => {
    const first = entries[0]
    expect(first && cardSpell(first.code)).toBe(first && CARD_SPELLS[first.code])
    expect(() => cardSpell('XXX-000')).toThrow(/Sort introuvable : XXX-000/)
  })
})
