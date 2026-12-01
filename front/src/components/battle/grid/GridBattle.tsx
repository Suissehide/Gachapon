import { ScrollText } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { GridBattleBase } from '../../../api/combat.api.ts'
import { ARCHETYPE_ICONS } from '../../../constants/archetypes.constant.ts'
import { ELEMENT_COLOR } from '../../../constants/card.constant.ts'
import { cn } from '../../../libs/utils.ts'
import { Button } from '../../ui/button.tsx'
import { BattleControls } from '../BattleControls.tsx'
import { BattleLogPanel } from './BattleLogPanel.tsx'
import { GridBattleScene } from './GridBattleScene.tsx'
import { type Fighter, PLAIN_BOARD, replayWinner } from './replay.ts'
import { useGridReplay } from './useGridReplay.ts'

/** 83 400 ms → « 1:23 ». */
export function formatBattleTime(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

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
        'pointer-events-none absolute top-4 z-40 flex items-stretch overflow-hidden rounded-xl border border-border bg-card shadow-lg transition-all duration-300',
        shown.side === 'A' ? 'left-4' : 'right-4 flex-row-reverse',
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
  onProgress?: (elapsedMs: number, durationMs: number) => void
}

/** Un combat de grille rejoué : la scène, l'annonce des sorts et les commandes. */
export function GridBattle({
  board,
  teamA,
  teamB,
  log,
  durationMs,
  onComplete,
  onProgress,
}: Props) {
  const { t } = useTranslation('combat')
  const replay = useGridReplay(
    { teamA, teamB, log, durationMs },
    t('grid.summon'),
  )
  const { done, elapsedMs } = replay

  // Les callbacks du parent changent à chaque rendu : on ne les suit pas.
  const callbacks = useRef({ onComplete, onProgress })
  callbacks.current = { onComplete, onProgress }
  useEffect(() => {
    if (done) {
      callbacks.current.onComplete(replayWinner(log))
    }
  }, [done, log])
  useEffect(() => {
    callbacks.current.onProgress?.(elapsedMs, durationMs)
  }, [elapsedMs, durationMs])

  const [logOpen, setLogOpen] = useState(false)
  const pct =
    durationMs > 0 ? Math.min(100, (elapsedMs / durationMs) * 100) : 100
  return (
    <div
      className={cn(
        'grid gap-3',
        logOpen && 'lg:grid-cols-[minmax(0,1fr)_19rem]',
      )}
    >
      <div className="flex min-w-0 flex-col gap-3">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl sm:aspect-[3/2]">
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
        </div>
        <div className="flex items-center gap-3 text-xs text-text-light tabular-nums">
          <div
            role="progressbar"
            aria-label={t('grid.elapsed')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pct)}
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-border"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-200 ease-linear"
              style={{ width: `${pct}%` }}
            />
          </div>
          <span>
            {formatBattleTime(elapsedMs)} / {formatBattleTime(durationMs)}
          </span>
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
            <Button
              type="button"
              variant={logOpen ? 'secondary' : 'outline'}
              aria-pressed={logOpen}
              onClick={() => setLogOpen((open) => !open)}
            >
              <ScrollText className="h-4 w-4" /> {t('grid.log.title')}
            </Button>
          }
        />
      </div>
      {logOpen && (
        // Hors du plateau : à sa droite sur grand écran, dessous sinon. La
        // liste défile dans la hauteur de la colonne sans l'étirer.
        <div className="relative h-64 lg:h-auto">
          <BattleLogPanel
            className="absolute inset-0"
            log={log}
            teamA={teamA}
            teamB={teamB}
            elapsedMs={elapsedMs}
            onClose={() => setLogOpen(false)}
          />
        </div>
      )}
    </div>
  )
}
