import { describe, expect, it } from 'vitest'

import type { GridBoard } from '../../../../api/combat.api.ts'
import { BOARD_THEMES } from '../boardThemes.ts'
import { boardCells, obstacleCells } from '../replay.ts'
import { plant } from './layout.ts'
import { propsOf } from './props.ts'
import { distanceTo, groundOf, LIQUID_TOP, type Spot } from './terrain.ts'

const board: GridBoard = { id: 'pillar', obstacles: [{ q: 0, r: 0 }] }
const land = [...boardCells(board), ...obstacleCells(board)].map(
  ({ c, r }): Spot => [
    c * 1.5 - 4.5,
    (r + (c % 2 ? 0.5 : 0) - 3.5) * Math.sqrt(3),
  ],
)

describe.each(Object.values(BOARD_THEMES))('décor « $id »', (theme) => {
  const props = propsOf(theme.id)
  const ground = groundOf(theme, land, [], 0)
  const plantings = plant(board, theme, props, ground, land, 7)

  it('ne pose rien sur les cases ni sous le liquide', () => {
    for (const { model, at } of plantings) {
      if (model !== props.landmark) {
        for (const [x, y, z] of at) {
          expect(distanceTo(x, z, land)).toBeGreaterThan(0)
          expect(y).toBeGreaterThan(LIQUID_TOP)
        }
      }
    }
  })

  it('ne cache aucune case derrière un grand élément', () => {
    for (const { model, at } of plantings) {
      if (props.tall.includes(model)) {
        for (const [x, , z, , size] of at) {
          // Le sol masqué s'étend vers le fond de l'écran, en (+x, -z).
          for (let s = 0; s < model.height * size * 1.6; s += 0.4) {
            const step = s * Math.SQRT1_2
            expect(distanceTo(x + step, z - step, land)).toBeGreaterThan(-0.4)
          }
        }
      }
    }
  })

  it('sème toujours le même décor pour un plateau', () => {
    const again = plant(board, theme, props, ground, land, 7)
    expect(again.map((p) => p.at)).toEqual(plantings.map((p) => p.at))
  })
})
