import { describe, expect, it } from 'vitest'

import type { GridLogEntry } from '../../../api/combat.api.ts'
import { activeSpellKinds, spellLineParts } from './spellLines.ts'

describe('spellLineParts', () => {
  it('sépare la condition, les chiffres et le destinataire', () => {
    expect(
      spellLineParts(
        'Si la cible a moins de 50 % de PV au lancement : gèle pendant 1,5 s (toute l’équipe).',
      ),
    ).toEqual({
      condition: 'Si la cible a moins de 50 % de PV au lancement :',
      body: [{ text: 'gèle pendant ' }, { text: '1,5 s', strong: true }],
      recipient: 'toute l’équipe',
    })
  })

  it('met en avant les pourcentages anglais collés', () => {
    expect(spellLineParts('Deals 55% of ATK damage.').body).toEqual([
      { text: 'Deals ' },
      { text: '55%', strong: true },
      { text: ' of ATK damage' },
    ])
  })
})

describe('activeSpellKinds', () => {
  const log = [
    { t: 1000, type: 'DAMAGE', sourceId: 'A0', targetId: 'B0', kind: 'SPELL' },
    {
      t: 1000,
      type: 'STATUS',
      sourceId: 'A0',
      targetId: 'B0',
      status: 'TAUNT',
    },
    { t: 1000, type: 'DAMAGE', sourceId: 'B0', targetId: 'A0', kind: 'SPELL' },
    { t: 3000, type: 'HEAL', sourceId: 'A0', targetId: 'A0' },
  ] as GridLogEntry[]

  it('rend les effets du lanceur qui viennent de se produire', () => {
    expect([...activeSpellKinds(log, 1200)].sort()).toEqual([
      'DAMAGE',
      'DAMAGE_MAX_HP',
      'STATUS:TAUNT',
    ])
  })

  it('les oublie une fois passés', () => {
    expect(activeSpellKinds(log, 2500).size).toBe(0)
  })
})
