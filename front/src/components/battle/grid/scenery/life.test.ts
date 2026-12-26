import { describe, expect, it } from 'vitest'

import type { GridBoard } from '../../../../api/combat.api.ts'
import { BOARD_THEMES } from '../boardThemes.ts'
import { boardCells } from '../replay.ts'
import { lifeOf, type Pose } from './life.ts'
import { distanceTo, groundOf, LIQUID_TOP, type Spot } from './terrain.ts'

const board: GridBoard = { id: 'plain', obstacles: [] }
const land = boardCells(board).map(
  ({ c, r }): Spot => [
    c * 1.5 - 4.5,
    (r + (c % 2 ? 0.5 : 0) - 3.5) * Math.sqrt(3),
  ],
)
const still = (): Pose => ({
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  roll: 0,
  size: 1,
  flap: 0,
  veil: 1,
})
/** Au ras du sol, ils ne doivent jamais traverser le plateau. */
const GROUNDED =
  /^(duck|duckling|penguin|tumbleweed|ghost|bubble|pop|dolphin|frog|deer|koi|jelly)/
const AFLOAT = /^(duck|duckling|penguin|bubble|koi)$/

describe.each(Object.values(BOARD_THEMES))('vie du décor « $id »', (theme) => {
  const ground = groundOf(theme, land, [], 0, undefined, 7)
  const actors = lifeOf({ board: board.id, theme, land, reach: 7, ground })

  const watch = (check: (id: string, at: Pose) => void) => {
    for (const actor of actors) {
      for (let i = 0; i < actor.count; i++) {
        for (let t = 0; t < 120; t += 1.7) {
          const at = still()
          actor.pose(i, t, at)
          check(actor.id, at)
        }
      }
    }
  }

  it('anime chaque décor, sans valeur invalide', () => {
    expect(actors.some(({ count }) => count > 0)).toBe(true)
    watch((id, at) => {
      expect(Object.values(at).every(Number.isFinite), id).toBe(true)
    })
  })

  it('laisse le plateau libre', () => {
    watch((id, { x, z, size }) => {
      if (GROUNDED.test(id) && size > 0.05) {
        expect(distanceTo(x, z, land), id).toBeGreaterThan(0.1)
      }
    })
  })

  it("garde sur l'eau ce qui nage ou patine", () => {
    watch((id, { x, z, size }) => {
      if (AFLOAT.test(id) && size > 0.05) {
        expect(ground(x, z), id).toBeLessThan(LIQUID_TOP)
      }
    })
  })
})
