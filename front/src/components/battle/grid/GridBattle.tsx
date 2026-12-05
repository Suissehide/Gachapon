import { ScrollText } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { GridBattleBase } from '../../../api/combat.api.ts'
import { BattleControls, StageButton } from '../BattleControls.tsx'
import { BattleIntro, BossHpBar, SpellCutIn, TeamBar } from './BattleHud.tsx'
import { BattleLogPanel } from './BattleLogPanel.tsx'
import { BattleStage } from './BattleStage.tsx'
import { GridBattleScene } from './GridBattleScene.tsx'
import { PLAIN_BOARD, replayWinner } from './replay.ts'
import { useGridReplay } from './useGridReplay.ts'

const NO_CELL_CLICK = () => undefined

type Props = GridBattleBase & {
  /** Appelé une fois par lecture ; `null` : combat fini au temps. */
  onComplete: (winner: 'A' | 'B' | null) => void
  /** La même lecture repart du début, depuis la scène. */
  onReplay?: () => void
  /** Une sortie posée en haut à gauche, pour un écran sans bandeau de résultat. */
  exit?: ReactNode
  /**
   * Boss de raid : sa vraie barre (les PV de la simulation sont sans fond),
   * avant le combat, découpée en barres de `segment` PV.
   */
  bossHp?: { before: number; segment: number }
}

/** Un combat de grille rejoué : la scène, l'annonce des sorts et les commandes. */
export function GridBattle({
  board,
  teamA,
  teamB,
  log,
  durationMs,
  onComplete,
  onReplay,
  exit,
  bossHp,
}: Props) {
  const { t } = useTranslation('combat')
  const [ready, setReady] = useState(false)
  const replay = useGridReplay(
    { teamA, teamB, log, durationMs },
    t('grid.summon'),
    ready,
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
  // Les cartes du joueur, dans l'ordre de l'équipe et sans les invocations.
  const onBoard = (team: typeof teamA) =>
    team.flatMap((u) => replay.fighters.find((f) => f.id === u.id) ?? [])
  const mine = onBoard(teamA)
  const boss = bossHp && replay.fighters.find((f) => f.side === 'B' && f.boss)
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
        onReady={() => setReady(true)}
      />
      <SpellCutIn fighter={replay.casting} />
      {exit && <div className="absolute top-3 left-3 z-40">{exit}</div>}
      {ready && !done && (
        <BattleIntro
          key={replay.run}
          allies={mine}
          enemies={onBoard(teamB).slice(0, 5)}
        />
      )}
      <div className="absolute top-3 right-3 z-40 flex items-center gap-2">
        <div
          role="timer"
          aria-label={t('grid.elapsed')}
          className="pointer-events-none rounded-full bg-foreground/60 px-2.5 py-1 font-display text-sm font-bold text-white tabular-nums backdrop-blur-sm"
        >
          {t('grid.seconds', { value: Math.floor(elapsedMs / 1000) })}
        </div>
        <BattleControls
          speed={replay.speed}
          onSpeedChange={replay.setSpeed}
          onSkip={replay.skip}
          onReplay={() => {
            replay.replay()
            onReplay?.()
          }}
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
      </div>
      {bossHp && boss && (
        <BossHpBar
          name={boss.name}
          // Les dégâts reçus dans la simulation, retranchés de la vraie barre.
          hp={Math.max(0, bossHp.before - (boss.maxHp - boss.hp))}
          segment={bossHp.segment}
        />
      )}
      {/* Combat fini : le bandeau de résultat prend le bas de l'écran. */}
      {!done && <TeamBar fighters={mine} casting={replay.casting} />}
      {logOpen && (
        // Par-dessus le décor, entre les commandes et les cartes ; sur un
        // écran étroit, la moitié basse seulement, pour laisser voir le plateau.
        <BattleLogPanel
          className="absolute top-1/2 right-3 bottom-28 z-40 w-72 max-w-[calc(100%-1.5rem)] shadow-lg sm:top-14 sm:bottom-32"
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
