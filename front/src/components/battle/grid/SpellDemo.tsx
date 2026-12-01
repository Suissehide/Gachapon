import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { GridBattleBase } from '../../../api/combat.api.ts'
import { SpellCutIn } from './BattleHud.tsx'
import { GridBattleScene } from './GridBattleScene.tsx'
import { PLAIN_BOARD } from './replay.ts'
import { SpellLines } from './SpellLines.tsx'
import { activeSpellKinds } from './spellLines.ts'
import { useGridReplay } from './useGridReplay.ts'

const NO_CELL_CLICK = () => undefined
/** Pause entre deux passages de la démo. */
const LOOP_MS = 1400

/**
 * Un sort montré en boucle sur un petit plateau, à côté de ce qu'il fait :
 * chaque ligne s'allume quand le plateau montre son effet.
 */
export function SpellDemo({
  battle,
  lines,
  kinds,
}: {
  battle: GridBattleBase
  lines: string[]
  kinds?: string[]
}) {
  const { t } = useTranslation('combat')
  const [ready, setReady] = useState(false)
  const replay = useGridReplay(battle, t('grid.summon'), ready, 500)
  const { done, replay: restart } = replay
  useEffect(() => {
    if (!done) {
      return
    }
    const timer = setTimeout(restart, LOOP_MS)
    return () => clearTimeout(timer)
  }, [done, restart])

  const active = useMemo(
    () => activeSpellKinds(battle.log, replay.elapsedMs),
    [battle.log, replay.elapsedMs],
  )

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-center">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-foreground">
        <GridBattleScene
          board={battle.board ?? PLAIN_BOARD}
          fighters={replay.fighters}
          frame={replay.frame}
          tickMs={replay.tickMs}
          placing={false}
          selected={null}
          casting={replay.casting}
          onCellClick={NO_CELL_CLICK}
          onReady={() => setReady(true)}
        />
        <SpellCutIn fighter={replay.casting} />
      </div>
      <SpellLines lines={lines} kinds={kinds} active={active} />
    </div>
  )
}
