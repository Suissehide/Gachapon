import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { GridBattleBase } from '../../../api/combat.api.ts'
import { SpellCutIn } from './BattleHud.tsx'
import { GridBattleScene } from './GridBattleScene.tsx'
import { PLAIN_BOARD } from './replay.ts'
import { useGridReplay } from './useGridReplay.ts'

const NO_CELL_CLICK = () => undefined
/** Pause entre deux passages de la démo. */
const LOOP_MS = 1400

/** Un sort montré en boucle sur un petit plateau : la scène du combat, sans commandes. */
export function SpellDemo({ battle }: { battle: GridBattleBase }) {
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

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-foreground sm:aspect-[16/9]">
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
  )
}
