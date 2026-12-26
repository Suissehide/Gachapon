import { useMemo } from 'react'

import type { GridBoard } from '../../api/combat.api.ts'
import { cn } from '../../libs/utils.ts'
import { useBoards } from '../../queries/useBoards.ts'
import { TILT } from './grid/framing.ts'
import {
  boardCells,
  type Cell,
  cellId,
  deployIds,
  obstacleCells,
  toOffset,
} from './grid/replay.ts'
import { cellWorld, type Point } from './grid/sceneMath.ts'

/** Rayon dessiné d'une case : un peu moins que 1, pour laisser un joint. */
const RADIUS = 0.93
/** Épaisseur d'une dalle, et hauteur d'un obstacle posé dessus. */
const SLAB = 0.34
const ROCK = 1.3
/** Un petit plateau garde de l'air autour, au lieu d'être grossi. */
const MIN_WIDTH = 12.5

/** Un point du plateau vu comme en combat : même caméra, sans relief. */
const project = ([x, z]: Point): Point => [
  (x + z) * Math.SQRT1_2,
  (z - x) * Math.SQRT1_2 * TILT,
]

const CORNERS = Array.from({ length: 6 }, (_, i): Point => {
  const a = (i * Math.PI) / 3
  return [Math.cos(a), Math.sin(a)]
})

const outline = (at: Cell, radius: number, rise = 0) => {
  const [x, z] = cellWorld(at)
  return CORNERS.map(([dx, dz]) => {
    const [px, py] = project([x + dx * radius, z + dz * radius])
    return `${px.toFixed(2)},${(py - rise).toFixed(2)}`
  }).join(' ')
}

/** Les six flancs d'un bloc posé sur une case, du sol à son sommet. */
const flanks = (at: Cell) => {
  const base = outline(at, 0.72).split(' ')
  const top = outline(at, 0.56, ROCK).split(' ')
  return base.map((corner, i) => {
    const next = (i + 1) % base.length
    return `${corner} ${base[next]} ${top[next]} ${top[i]}`
  })
}

function drawingOf(board: GridBoard) {
  const cells = boardCells(board)
  const rocks = obstacleCells(board)
  const holes = (board.holes ?? []).map(toOffset)
  const spots = [...cells, ...rocks, ...holes].map((at) =>
    project(cellWorld(at)),
  )
  const xs = spots.map(([x]) => x)
  const ys = spots.map(([, y]) => y)
  const [left, right] = [Math.min(...xs) - 1.1, Math.max(...xs) + 1.1]
  const [top, bottom] = [Math.min(...ys) - 1.7, Math.max(...ys) + 1.1]
  const width = Math.max(MIN_WIDTH, right - left)
  return {
    // Du fond vers l'avant : une dalle recouvre l'épaisseur de la précédente.
    tiles: [
      ...cells.map((at) => ({ at, rock: false })),
      ...rocks.map((at) => ({ at, rock: true })),
    ].sort((a, b) => project(cellWorld(a.at))[1] - project(cellWorld(b.at))[1]),
    holes,
    ally: deployIds(board, 'A'),
    enemy: deployIds(board, 'B'),
    viewBox: `${(left + right - width) / 2} ${top} ${width} ${bottom - top}`,
  }
}

/**
 * La grille d'un combat en miniature, orientée comme à l'écran : cases de
 * départ des deux camps, obstacles dressés, trous d'eau. Purement visuelle, le
 * nom du plateau se lit à côté (`BoardTag`).
 */
export function MiniBoard({
  boardId,
  className,
}: {
  boardId: string | undefined
  className?: string
}) {
  const board = useBoards().data?.boards.find((b) => b.id === boardId)
  const drawing = useMemo(() => board && drawingOf(board), [board])
  if (!drawing) {
    // La place est tenue : la carte ne saute pas quand la grille arrive.
    return <span className={cn('block', className)} aria-hidden="true" />
  }
  const { tiles, holes, ally, enemy, viewBox } = drawing
  const tone = (id: string) =>
    ally.has(id)
      ? 'fill-board-ally'
      : enemy.has(id)
        ? 'fill-board-enemy'
        : 'fill-board-tile'
  return (
    <svg
      viewBox={viewBox}
      className={cn('block', className)}
      aria-hidden="true"
    >
      {holes.map((at) => (
        <polygon
          key={cellId(at)}
          points={outline(at, RADIUS, -SLAB)}
          className="fill-board-water"
        />
      ))}
      {tiles.map(({ at, rock }) => {
        const id = cellId(at)
        return (
          <g key={id}>
            <polygon
              points={outline(at, RADIUS, -SLAB)}
              className="fill-board-edge"
            />
            <polygon
              points={outline(at, RADIUS)}
              className={rock ? 'fill-board-edge' : tone(id)}
            />
            {rock && (
              <>
                {flanks(at).map((points) => (
                  <polygon
                    key={points}
                    points={points}
                    className="fill-board-rock"
                  />
                ))}
                <polygon
                  points={outline(at, 0.56, ROCK)}
                  className="fill-board-rock-top"
                />
              </>
            )}
          </g>
        )
      })}
    </svg>
  )
}
