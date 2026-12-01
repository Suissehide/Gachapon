import { describe, expect, it } from '@jest/globals'

import { towerFloorProfile } from '../../../prisma/seed/balance-calibration'
import { simulateSpellDemo } from '../../main/domain/combat/spell-demo'
import { gridReferenceTeam } from '../helpers/grid-calibration'

const caster = () => {
  const unit = gridReferenceTeam(towerFloorProfile(10), {
    size: 5,
    element: null,
    seed: 1,
  })[0]
  if (!unit) {
    throw new Error('équipe de référence vide')
  }
  return unit
}

describe('démo d’un sort', () => {
  it('le lanceur lance son sort, et la démo s’arrête peu après', () => {
    const demo = simulateSpellDemo(caster())
    const cast = demo.log.find((e) => e.type === 'CAST' && e.casterId === 'A0')
    expect(cast).toBeDefined()
    expect(demo.durationMs).toBe((cast?.t ?? 0) + 3000)
    expect(demo.log.every((e) => e.t <= demo.durationMs)).toBe(true)
  })

  it('le lanceur est seul face à trois mannequins quand son sort ne vise que des ennemis', () => {
    const unit = caster()
    const demo = simulateSpellDemo({
      ...unit,
      spell: {
        id: 'demo',
        cost: 100,
        shape: { type: 'TARGET' },
        effects: [{ type: 'DAMAGE', atkPct: 100 }],
      },
    })
    expect(demo.teamA.map((u) => u.id)).toEqual(['A0'])
    expect(demo.teamB).toHaveLength(3)
  })

  it('des alliés l’accompagnent quand son sort les concerne', () => {
    const unit = caster()
    const demo = simulateSpellDemo({
      ...unit,
      spell: {
        id: 'demo',
        cost: 100,
        shape: { type: 'ALL_ALLIES' },
        effects: [{ type: 'HEAL', maxHpPct: 10 }],
      },
    })
    expect(demo.teamA.map((u) => u.id)).toEqual(['A0', 'A1', 'A2'])
    const cells = demo.teamA.map((u) => `${u.cell.q},${u.cell.r}`)
    expect(new Set(cells).size).toBe(3)
  })

  it('la même carte donne toujours la même démo', () => {
    expect(simulateSpellDemo(caster()).log).toEqual(
      simulateSpellDemo(caster()).log,
    )
  })
})
