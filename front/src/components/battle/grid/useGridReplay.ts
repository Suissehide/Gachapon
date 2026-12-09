import { useCallback, useEffect, useRef, useState } from 'react'

import type { GridBattleBase, GridLogEntry } from '../../../api/combat.api.ts'
import type { SceneSpeed } from '../BattleControls.tsx'
import {
  type Fighter,
  initialFighters,
  stepReplay,
  type TickFx,
} from './replay.ts'

/** Temps de combat joué à chaque pas de la scène. */
const STEP_MS = 250
/** Durée de l'annonce d'un sort, pendant laquelle le combat retient son souffle. */
const CAST_MS = 900
const MIN_CAST_MS = 450
/** Durée de l'ouverture, pendant laquelle le combat attend. */
const INTRO_MS = 1700

type Frame = { tick: number; fx: TickFx | null }
type Clock = {
  fighters: Fighter[]
  cursor: { i: number }
  tick: number
  /** Horloge murale jusqu'à laquelle l'annonce d'un sort retient la lecture. */
  heldUntil: number
}

const QUIET_FX: TickFx = {
  hits: [],
  events: [],
  afflictions: [],
  ult: null,
  zones: [],
  shoves: [],
  arrivals: [],
  blasts: [],
  done: true,
}

/**
 * Rejoue un combat de grille au rythme de l'écran. Le temps de combat, le
 * curseur du journal et les unités vivent hors de l'état React : changer de
 * vitesse ou mettre en pause ne rejoue jamais une entrée.
 */
export function useGridReplay(
  battle: GridBattleBase,
  summonLabel: string,
  /** Faux tant que la scène n'est pas à l'écran : la lecture attend. */
  ready: boolean,
  /** Attente avant le premier coup : la durée de l'ouverture de l'écran. */
  introMs = INTRO_MS,
) {
  const { teamA, teamB, log, durationMs } = battle
  const fresh = useCallback(
    (): Clock => ({
      fighters: initialFighters(teamA, teamB),
      cursor: { i: 0 },
      tick: 0,
      heldUntil: Date.now() + introMs,
    }),
    [teamA, teamB, introMs],
  )
  const clock = useRef<Clock>(null)
  if (clock.current === null) {
    clock.current = fresh()
  }
  const castTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const [speed, setSpeed] = useState<SceneSpeed>(1)
  const [paused, setPaused] = useState(false)
  // Le journal dont la lecture est finie : un autre journal qui arrive n'est
  // jamais « fini » le temps d'un rendu.
  const [doneLog, setDoneLog] = useState<GridLogEntry[] | null>(null)
  const done = doneLog === log
  const [frame, setFrame] = useState<Frame>({ tick: 0, fx: null })
  const [casting, setCasting] = useState<Fighter | null>(null)
  // Compte les lectures : l'ouverture rejoue à chacune.
  const [run, setRun] = useState(0)
  const tickMs = STEP_MS / speed

  const replay = useCallback(() => {
    clearTimeout(castTimer.current)
    clock.current = fresh()
    setFrame({ tick: 0, fx: null })
    setCasting(null)
    setPaused(false)
    setDoneLog(null)
    setRun((r) => r + 1)
  }, [fresh])

  // Un autre combat arrive (nouvelle attaque) : la lecture repart de lui.
  const played = useRef(log)
  useEffect(() => {
    if (played.current !== log) {
      played.current = log
      replay()
    }
  }, [log, replay])

  useEffect(() => () => clearTimeout(castTimer.current), [])

  // La scène vient d'apparaître : l'ouverture commence seulement maintenant.
  useEffect(() => {
    if (ready && clock.current) {
      clock.current.heldUntil = Date.now() + introMs
    }
  }, [ready, introMs])

  useEffect(() => {
    if (paused || done || !ready) {
      return
    }
    const castMs = Math.max(MIN_CAST_MS, CAST_MS / speed)
    const timer = setInterval(() => {
      const c = clock.current
      if (!c || Date.now() < c.heldUntil) {
        return
      }
      c.tick += 1
      const fx = stepReplay(
        c.fighters,
        log,
        c.cursor,
        c.tick * STEP_MS,
        summonLabel,
      )
      setFrame({ tick: c.tick, fx })
      if (fx.ult) {
        c.heldUntil = Date.now() + castMs
        setCasting(fx.ult)
        clearTimeout(castTimer.current)
        // La caméra reste sur le lanceur le temps que le coup parte.
        castTimer.current = setTimeout(
          () => setCasting(null),
          castMs + tickMs * 0.8,
        )
      }
      if (fx.done) {
        setDoneLog(log)
      }
    }, tickMs)
    return () => clearInterval(timer)
  }, [paused, done, ready, speed, tickMs, log, summonLabel])

  const skip = useCallback(() => {
    const c = clock.current
    if (!c) {
      return
    }
    clearTimeout(castTimer.current)
    // Juste après la dernière entrée : les statuts encore actifs le restent.
    const end = (log[log.length - 1]?.t ?? durationMs) + 1
    stepReplay(c.fighters, log, c.cursor, end, summonLabel)
    c.tick = Math.max(c.tick + 1, Math.ceil(durationMs / STEP_MS))
    // L'état final d'un coup, sans rejouer d'un bloc tous les effets sautés.
    setFrame({ tick: c.tick, fx: QUIET_FX })
    setCasting(null)
    setDoneLog(log)
  }, [log, durationMs, summonLabel])

  return {
    fighters: clock.current.fighters,
    frame,
    casting,
    tickMs,
    elapsedMs: done ? durationMs : Math.min(frame.tick * STEP_MS, durationMs),
    speed,
    setSpeed,
    paused,
    togglePause: useCallback(() => setPaused((p) => !p), []),
    skip,
    replay,
    done,
    run,
  }
}
