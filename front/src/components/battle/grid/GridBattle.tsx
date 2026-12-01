import { ScrollText } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { GridBattleBase } from '../../../api/combat.api.ts'
import { ARCHETYPE_ICONS } from '../../../constants/archetypes.constant.ts'
import { ELEMENT_COLOR } from '../../../constants/card.constant.ts'
import { cn } from '../../../libs/utils.ts'
import { BattleControls, StageButton } from '../BattleControls.tsx'
import { BattleLogPanel } from './BattleLogPanel.tsx'
import { BattleStage } from './BattleStage.tsx'
import { GridBattleScene } from './GridBattleScene.tsx'
import { type Fighter, PLAIN_BOARD, replayWinner } from './replay.ts'
import { useGridReplay } from './useGridReplay.ts'

/** Annonce de sort : un cartouche en haut du plateau, du côté du lanceur. */
function CastBanner({ fighter }: { fighter: Fighter | null }) {
  // Le dernier lanceur reste affiché pendant la sortie du cartouche.
  const last = useRef(fighter)
  if (fighter) {
    last.current = fighter
  }
  const shown = last.current
  if (!shown) {
    return null
  }
  const Icon = ARCHETYPE_ICONS[shown.archetype]
  const color = shown.element ? ELEMENT_COLOR[shown.element] : 'var(--primary)'
  return (
    <div
      aria-live="polite"
      className={cn(
        'pointer-events-none absolute top-12 z-40 flex items-stretch overflow-hidden rounded-xl border border-border bg-card shadow-lg transition-all duration-300',
        shown.side === 'A' ? 'left-3' : 'right-3 flex-row-reverse',
        fighter ? 'translate-y-0 opacity-100' : '-translate-y-6 opacity-0',
      )}
    >
      <div
        className="flex w-10 items-center justify-center text-white sm:w-12"
        style={{ backgroundColor: color }}
      >
        <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
      </div>
      <div
        className={cn(
          'px-3 py-1.5 sm:px-4 sm:py-2',
          shown.side === 'B' && 'text-right',
        )}
      >
        <div className="font-display text-base leading-tight font-extrabold text-text sm:text-xl">
          {shown.spellName || shown.name}
        </div>
        {shown.spellName && (
          <div className="text-xs text-text-light">{shown.name}</div>
        )}
      </div>
    </div>
  )
}

const NO_CELL_CLICK = () => undefined

type Props = GridBattleBase & {
  /** Appelé une fois par lecture ; `null` : combat fini au temps. */
  onComplete: (winner: 'A' | 'B' | null) => void
}

/** Un combat de grille rejoué : la scène, l'annonce des sorts et les commandes. */
export function GridBattle({
  board,
  teamA,
  teamB,
  log,
  durationMs,
  onComplete,
}: Props) {
  const { t } = useTranslation('combat')
  const replay = useGridReplay(
    { teamA, teamB, log, durationMs },
    t('grid.summon'),
  )
  const { done, elapsedMs } = replay

  // Le callback du parent change à chaque rendu : on ne le suit pas.
  const complete = useRef(onComplete)
  complete.current = onComplete
  useEffect(() => {
    if (done) {
      complete.current(replayWinner(log))
    }
  }, [done, log])

  const [logOpen, setLogOpen] = useState(false)
  return (
    <BattleStage>
      <GridBattleScene
        board={board ?? PLAIN_BOARD}
        fighters={replay.fighters}
        frame={replay.frame}
        tickMs={replay.tickMs}
        placing={false}
        selected={null}
        casting={replay.casting}
        onCellClick={NO_CELL_CLICK}
      />
      <CastBanner fighter={replay.casting} />
      <div
        role="timer"
        aria-label={t('grid.elapsed')}
        className="pointer-events-none absolute top-3 right-3 z-40 rounded-full bg-foreground/60 px-2.5 py-1 font-display text-sm font-bold text-white tabular-nums backdrop-blur-sm"
      >
        {t('grid.seconds', { value: Math.floor(elapsedMs / 1000) })}
      </div>
      <BattleControls
        speed={replay.speed}
        onSpeedChange={replay.setSpeed}
        onSkip={replay.skip}
        onReplay={replay.replay}
        isPaused={replay.paused}
        onTogglePause={replay.togglePause}
        isDone={done}
        extra={
          <StageButton
            label={t('grid.log.title')}
            pressed={logOpen}
            onClick={() => setLogOpen((open) => !open)}
          >
            <ScrollText className="h-4 w-4" />
          </StageButton>
        }
      />
      {logOpen && (
        // Par-dessus le décor, entre le temps et les commandes ; sur un écran
        // étroit, la moitié basse seulement, pour laisser voir le plateau.
        <BattleLogPanel
          className={cn(
            'absolute top-1/2 right-3 z-40 w-72 max-w-[calc(100%-1.5rem)] shadow-lg sm:top-12',
            // Combat fini : les commandes remontent au-dessus du bandeau de résultat.
            done ? 'bottom-36' : 'bottom-16',
          )}
          log={log}
          teamA={teamA}
          teamB={teamB}
          elapsedMs={elapsedMs}
          onClose={() => setLogOpen(false)}
        />
      )}
    </BattleStage>
  )
}
