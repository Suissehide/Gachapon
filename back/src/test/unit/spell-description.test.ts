import { describe, expect, it } from '@jest/globals'

import { DEFAULT_GRID_RULES } from '../../main/domain/combat/grid/grid-rules'
import {
  type Spell,
  STATUS_KIND,
} from '../../main/domain/combat/grid/spell'
import { scaleSpell } from '../../main/domain/combat/grid/spell-scale'
import { describeSpell } from '../../main/domain/content/spells/describe-spell'
import { CARD_BRICK_SPELLS, EXAMPLE_SPELLS } from './grid-spell-examples'

const sheet = (shape: Spell['shape'], effects: Spell['effects']): Spell => ({
  id: 's',
  cost: 100,
  shape,
  effects,
})

describe('describeSpell', () => {
  it('arrondit les pourcentages : entier dès 10, une décimale en dessous', () => {
    const s = sheet({ type: 'TARGET' }, [
      { type: 'DAMAGE', atkPct: 46.4 },
      { type: 'STATUS', status: 'ATK_UP', pct: 10.8, durationMs: 3000 },
      { type: 'HEAL', maxHpPct: 2.36 },
    ])
    const fr = describeSpell(s, 'fr').join(' ')
    expect(fr).toContain('46 %')
    expect(fr).toContain('11 %')
    expect(fr).toContain('2,4 %')
    expect(fr).not.toMatch(/46,4|10,8|2,36/)
  })

  it('décrit un dégât de zone conditionnel', () => {
    const s = sheet({ type: 'CONE', length: 3 }, [
      { type: 'DAMAGE', atkPct: 150 },
      {
        type: 'STATUS',
        status: 'FREEZE',
        durationMs: 1500,
        when: { if: 'TARGET_HP_BELOW', pct: 50 },
      },
    ])
    expect(describeSpell(s, 'fr')).toEqual([
      'Touche les ennemis dans un cône de 3 cases.',
      'Inflige 150 % de l’ATQ de dégâts.',
      'Si la cible a moins de 50 % de PV au lancement : gèle pendant 1,5 s ou jusqu’au prochain coup direct.',
    ])
    expect(describeSpell(s, 'en')).toEqual([
      'Hits enemies in a cone of 3 cells.',
      'Deals 150% of ATK damage.',
      'If the target is below 50% HP on cast: freezes for 1.5s or until the next direct hit.',
    ])
  })

  it('décrit un sort à deux camps, destinataires compris', () => {
    const s = sheet({ type: 'TARGET' }, [
      { type: 'DAMAGE', atkPct: 100, defPct: 50, hits: 2 },
      { type: 'HEAL', maxHpPct: 10, to: 'LOWEST_ALLY' },
      { type: 'ENERGY_GIVE', pct: 20, to: 'ALL_ALLIES' },
    ])
    expect(describeSpell(s, 'fr')).toEqual([
      'Touche un seul ennemi : celui que le lanceur attaque.',
      'Inflige 100 % de l’ATQ + 50 % de la DEF de dégâts, 2 fois.',
      'Soigne de 10 % de ses PV max (allié le plus blessé).',
      'Donne 20 % d’énergie (autres alliés).',
    ])
    expect(describeSpell(s, 'en')).toEqual([
      'Hits a single enemy: the one the caster is attacking.',
      'Deals 100% of ATK + 50% of DEF damage, 2 times.',
      'Heals for 10% of their max HP (most wounded ally).',
      'Gives 20% energy (other allies).',
    ])
  })

  it('nomme les autres alliés quand le sort entier vise l’équipe', () => {
    const s = sheet({ type: 'ALL_ALLIES' }, [
      { type: 'SHIELD', maxHpPct: 16, durationMs: 5000 },
      { type: 'ENERGY_GIVE', pct: 20 },
    ])
    expect(describeSpell(s, 'fr').slice(1)).toEqual([
      'Pose un bouclier de 16 % des PV max de chacun pendant 5 s.',
      'Donne 20 % d’énergie (autres alliés).',
    ])
    expect(describeSpell(s, 'en')[2]).toBe('Gives 20% energy (other allies).')
  })

  it('dit les limites que le combat applique', () => {
    const s = sheet({ type: 'TARGET' }, [
      { type: 'DAMAGE', casterHpPct: 5, hits: 2 },
      { type: 'DAMAGE_MAX_HP', pct: 8 },
      { type: 'EXECUTE', belowPct: 15 },
    ])
    expect(describeSpell(s, 'fr').slice(1)).toEqual([
      'Inflige des dégâts égaux à 5 % des PV max du lanceur, 2 fois.',
      'Inflige 8 % des PV max de la cible, sans dépasser 300 % de l’ATQ du lanceur.',
      'Achève la cible sous 15 % de PV, sauf un boss.',
    ])
    expect(describeSpell(s, 'en').slice(1)).toEqual([
      'Deals damage equal to 5% of the caster’s max HP, 2 times.',
      'Deals 8% of the target’s max HP, up to 300% of the caster’s ATK.',
      'Executes the target below 15% HP, unless it is a boss.',
    ])
  })

  it('décrit une invocation de tourelle', () => {
    const s = sheet({ type: 'SELF' }, [
      {
        type: 'SUMMON',
        summon: {
          hpPct: 40,
          atkPct: 30,
          range: 4,
          mobile: false,
          basicAttack: false,
          energyPerSec: 20,
          spell: sheet({ type: 'ALL_ENEMIES' }, [
            { type: 'DAMAGE', atkPct: 100 },
          ]),
        },
      },
    ])
    expect(describeSpell(s, 'fr')).toEqual([
      'S’applique au lanceur.',
      'Invoque une tourelle : 40 % des PV et 30 % de l’ATQ du lanceur, portée 4.',
    ])
    expect(describeSpell(s, 'en')[1]).toBe(
      'Summons a turret: 40% of the caster’s HP and 30% of its ATK, range 4.',
    )
  })

  it('affiche les chiffres du palier demandé', () => {
    const s = sheet({ type: 'TARGET' }, [{ type: 'DAMAGE', atkPct: 100 }])
    expect(
      describeSpell(scaleSpell(s, 4, DEFAULT_GRID_RULES), 'fr'),
    ).toEqual([
      'Touche un seul ennemi : celui que le lanceur attaque.',
      'Inflige 124 % de l’ATQ de dégâts.',
    ])
  })

  const samples: Spell[] = [
    ...Object.values(EXAMPLE_SPELLS),
    ...Object.values(CARD_BRICK_SPELLS),
    // Un statut de chaque sorte, et chaque condition.
    ...Object.keys(STATUS_KIND)
      .filter((id) => !['SHIELD', 'DOT', 'BOMB'].includes(id))
      .map((id) =>
        sheet({ type: 'TARGET_ADJACENT' }, [
          {
            type: 'STATUS',
            status: id as 'STUN',
            pct: 20,
            durationMs: 2000,
            when: { if: 'TARGET_HAS', status: id as 'STUN' },
          },
        ]),
      ),
    sheet({ type: 'RING', radius: 2 }, [
      { type: 'DAMAGE_MAX_HP', pct: 8, when: { if: 'TARGET_HAS_DEBUFF' } },
      { type: 'CLEANSE', to: 'SELF', when: { if: 'CASTER_HP_BELOW', pct: 30 } },
      { type: 'DISPEL', when: { if: 'ALLY_DEAD' } },
      { type: 'PULL', cells: 1, when: { if: 'TARGET_HP_ABOVE', pct: 80 } },
    ]),
  ]

  it.each(['fr', 'en'] as const)('n’a aucun trou en %s', (locale) => {
    for (const s of samples) {
      const lines = describeSpell(s, locale)
      expect(lines.length).toBeGreaterThanOrEqual(s.effects.length)
      for (const text of lines) {
        expect(text.length).toBeGreaterThan(5)
        expect(text).not.toMatch(/undefined|NaN|\[object|[A-Z]+_[A-Z]+/)
        expect(text.endsWith('.')).toBe(true)
      }
    }
  })
})
