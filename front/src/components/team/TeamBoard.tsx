import { lazy, Suspense, useMemo } from 'react'

import type { GridCell } from '../../api/combat.api.ts'
import type {
  CardArchetype,
  CardElement,
} from '../../constants/card.constant.ts'
import {
  type Cell,
  makeFighter,
  PLAIN_BOARD,
  toAxial,
  toOffset,
} from '../battle/grid/replay.ts'

// La scène 3D pèse lourd : elle n'est chargée qu'à l'ouverture de l'éditeur.
const GridBattleScene = lazy(() =>
  import('../battle/grid/GridBattleScene.tsx').then((m) => ({
    default: m.GridBattleScene,
  })),
)

const IDLE_FRAME = { tick: 0, fx: null }

export type BoardCard = {
  id: string
  name: string
  imageUrl: string | null
  rarity: string
  element: CardElement | null
  archetype: CardArchetype
  level: number
  cell: GridCell
}

type Props = {
  /** Mémoïsé par l'appelant : la scène s'appuie sur l'identité du tableau. */
  cards: BoardCard[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  onMove: (id: string, to: GridCell) => void
}

/** Le plateau de l'éditeur : on choisit une carte, puis une case de son camp. */
export function TeamBoard({ cards, selectedId, onSelect, onMove }: Props) {
  const fighters = useMemo(
    () =>
      cards.map(({ cell, ...unit }) => makeFighter(unit, 'A', toOffset(cell))),
    [cards],
  )
  const clickCell = (at: Cell) => {
    const occupant = fighters.find((f) => f.c === at.c && f.r === at.r)
    if (!selectedId || occupant?.id === selectedId) {
      onSelect(occupant && occupant.id !== selectedId ? occupant.id : null)
      return
    }
    onMove(selectedId, toAxial(at))
    onSelect(null)
  }
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-border bg-card">
      <Suspense fallback={null}>
        <GridBattleScene
          board={PLAIN_BOARD}
          fighters={fighters}
          frame={IDLE_FRAME}
          tickMs={250}
          placing
          selected={selectedId}
          casting={null}
          onCellClick={clickCell}
        />
      </Suspense>
    </div>
  )
}
