import { Canvas, useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { type Group, type PerspectiveCamera, Quaternion, Vector3 } from 'three'

import { ALCHEMY_REVEAL_LIMIT } from '../../constants/alchemy.constant.ts'
import { useCanvasContextRecovery } from '../../hooks/useCanvasContextRecovery.ts'
import { alchemyAudio } from './alchemyAudio.ts'
import {
  easeOut,
  FOV,
  frameCamera,
  mix,
  smooth,
  span,
} from './scene/brewState.ts'
import { BackCards } from './scene/CardMesh.tsx'
import {
  ACTS,
  CHARGE_AT,
  HURRY,
  RISE_AT,
  type TransmuteRarity,
  tempo,
} from './transmute/acts.ts'
import { Blast } from './transmute/Blast.tsx'
import { Drops } from './transmute/Drops.tsx'
import type { Shield } from './transmute/dropSim.ts'
import { createTide, Tide } from './transmute/Tide.tsx'

/** Dos de cartes qui ressortent, au plus. */
const MAX_CARDS = 5
/** Carte de la révélation (px) : la scène dépose la sienne au même endroit. */
const CARD_TALL = 384
/** Un lot s'étale, puis se range en pile comme la révélation l'attend (s). */
const GATHER = 0.35
/** Fondu par lequel la révélation recouvre les cartes d'ici (s). */
const COVERED = 0.18
/** Les dernières gouttes retombent derrière la révélation (ms). */
const HOLD = 850
/** Distance (unités) du plan où flottent les cartes. */
const DISTANCE = 5

export type TransmuteRun = {
  rarity: TransmuteRarity
  /** Nombre de cartes obtenues. */
  count: number
}

const right = new Vector3()
const upward = new Vector3()
const toward = new Vector3()
const center = new Vector3()
const facing = new Quaternion()

function Scene({
  run,
  small,
  resolved,
  onDone,
}: {
  run: TransmuteRun
  small: boolean
  resolved: boolean
  onDone: () => void
}) {
  const { rarity } = run
  const act = ACTS[rarity]
  const chargeEnd = CHARGE_AT + act.charge
  const boom = chargeEnd + act.hush
  const count = Math.min(run.count, MAX_CARDS)
  // Un gros lot passe au récapitulatif, sans révélation
  const listed = run.count > ALCHEMY_REVEAL_LIMIT
  const piled = count > 1 && !listed
  const after = act.after + (piled ? GATHER + 0.15 : 0)

  const [tide] = useState(createTide)
  const [card] = useState<Shield>(() => ({ y: 0.5, halfW: 0, halfH: 0 }))
  const [blast] = useState(() => ({ t: -1, time: 0 }))
  const t = useRef(0)
  const cards = useRef<(Group | null)[]>([])
  const blastRef = useRef<Group>(null)
  const bubbleRef = useRef<Group>(null)
  /** Temps réel depuis que la révélation a pris la main (s). */
  const handed = useRef(0)
  const fired = useRef({ inhale: false, hush: false, boom: false, done: false })

  useEffect(() => () => alchemyAudio.stopBrew(), [])

  /** Breuvage et bulle, en part de la hauteur de l'écran. */
  const moveTide = (dt: number, width: number, height: number) => {
    const c = span(t.current, CHARGE_AT, chargeEnd)
    const hush = span(t.current, chargeEnd, boom)
    const pull = act.suction * smooth(span(c, 0.35, 1))
    const drain = smooth(span(blast.t, after - 0.1, after + 0.7))
    tide.time += dt
    tide.pop = blast.t
    tide.tense = smooth(span(c, 0.45, 1))
    tide.suck = blast.t > 0 ? 0 : pull * (1 - hush)
    tide.level =
      mix(-0.1, 0.17, easeOut(span(t.current, RISE_AT, RISE_AT + 0.8))) +
      (rarity === 'RARE' ? -0.045 : 0.03) * c -
      0.05 * pull -
      0.33 * drain
    if (blast.t > 0) {
      return
    }
    // Elle gonfle à la surface, par à-coups, se décolle, puis monte au centre
    // Plus petite sur sa colonne d'eau, qui doit se voir
    const full =
      Math.min(0.34, (0.44 * width) / height) * (rarity === 'RARE' ? 0.74 : 1)
    const puff = span(c, 0, 0.72)
    const swell = smooth(puff) + Math.sin(puff * 22) * 0.025 * (1 - puff)
    const squeeze = rarity === 'EPIC' ? smooth(span(c, 0.84, 1)) * 0.36 : 0
    const radius = full * swell * (1 - squeeze) * (1 - 0.17 * smooth(hush))
    const lift = smooth(span(c, 0.4, 0.92))
    tide.bubble.set(
      Math.sin(tide.time * 2.3) * 0.012 * lift * (1 - tide.tense * 0.8),
      mix(tide.level + radius * 0.4, 0.5, lift),
      radius,
    )
  }

  const moveCards = (width: number, height: number, px: number) => {
    const full = CARD_TALL * px
    // Dans la bulle, la carte tient tout entière
    const inside = Math.min(full, tide.bubble.z * height * 1.22 * px)
    const shown = smooth(span(t.current, CHARGE_AT + act.charge * 0.3, boom))
    const flight = easeOut(span(blast.t, 0, 0.22))
    // Le souffle la repousse, elle revient trop près, puis se pose
    const back = Math.sin(Math.PI * span(blast.t, 0, 0.11))
    const swing = Math.max(0, blast.t - 0.11)
    const over =
      Math.exp(-swing * 8) * Math.sin(swing * 21) * 0.24 - back * 0.32
    const spread =
      flight * (piled ? 1 - smooth(span(blast.t, after - GATHER, after)) : 1)
    // Côte à côte, elles rapetissent plutôt que de se recouvrir
    const lane = Math.min(CARD_TALL / 1.5, (width * 0.92) / count / 1.08) * px
    const tall = mix(full, lane * 1.5, spread)
    card.y = tide.bubble.y
    card.halfW =
      ((count - 1) * lane * 1.08 * spread + tall / 1.5) / 2 / px / height
    card.halfH = tall / 2 / px / height
    for (let i = 0; i < count; i++) {
      const g = cards.current[i]
      if (!g) {
        continue
      }
      const slot = i - (count - 1) / 2
      // La révélation distribue et secoue les siennes : pas de double dessous
      g.visible = shown > 0.01 && (listed || handed.current < COVERED)
      g.position
        .copy(center)
        .addScaledVector(right, slot * lane * 1.08 * spread)
        .addScaledVector(toward, i * 0.01)
      g.quaternion.copy(facing)
      g.rotateY(Math.sin(tide.time * 1.6) * 0.5 * (1 - flight))
      g.rotateZ((slot * 0.09 + Math.sin(tide.time * 2.1) * 0.06) * (1 - flight))
      g.scale.setScalar(
        mix(inside * (0.25 + 0.75 * shown), tall, flight) * (1 + over),
      )
    }
  }

  const cue = () => {
    const f = fired.current
    const c = span(t.current, CHARGE_AT, chargeEnd)
    if (t.current > RISE_AT && !f.hush) {
      alchemyAudio.brew(0.2 * span(t.current, RISE_AT, CHARGE_AT) + 0.8 * c)
    }
    if (act.suction > 0 && c > 0.7 && !f.inhale) {
      f.inhale = true
      alchemyAudio.inhale((act.charge * 0.3 + act.hush) / tempo.speed)
    }
    if (t.current > chargeEnd && !f.hush) {
      f.hush = true
      alchemyAudio.stopBrew()
    }
    if (blast.t > 0 && !f.boom) {
      f.boom = true
      alchemyAudio.burst(rarity, act.echo, tempo.speed)
    }
    if (blast.t >= after && !f.done) {
      f.done = true
      onDone()
    }
  }

  useFrame(({ camera, size }, delta) => {
    // Un à-coup (shaders compilés, onglet en veille) ne fait rien sauter
    // L'image se fige presque à l'instant où la bulle cède
    const freeze = blast.t > 0 && blast.t < 0.02 ? 0.3 : 1
    const dt = Math.min(delta, 0.1) * tempo.speed * freeze
    const next = t.current + dt
    // La bulle tient, tendue, tant que le serveur n'a pas répondu
    t.current = !resolved && next > chargeEnd ? Math.min(next, chargeEnd) : next
    blast.t = t.current - boom
    blast.time += dt
    if (fired.current.done) {
      handed.current += delta
    }
    moveTide(dt, size.width, size.height)

    const kick = (at: number | null, power: number) =>
      at !== null && blast.t > at ? power * Math.exp(-(blast.t - at) * 7) : 0
    const quake = kick(0, 1) + kick(act.echo, 0.7) + tide.tense ** 3 * 0.06
    const amp = quake * act.shake * Math.min(40, size.height * 0.042)
    const now = blast.time
    const dx = (Math.sin(now * 83) + Math.sin(now * 47 + 1)) * 0.5 * amp
    const dy = (Math.cos(now * 71) + Math.sin(now * 59 + 2)) * 0.5 * amp
    tide.shake.set(dx / size.height, -dy / size.height)
    const view = camera as PerspectiveCamera
    frameCamera(view, size.width, size.height, dx, dy)

    const px = (2 * DISTANCE * Math.tan((FOV * Math.PI) / 360)) / size.height
    view.matrixWorld.extractBasis(right, upward, toward)
    facing.setFromRotationMatrix(view.matrixWorld)
    center
      .copy(view.position)
      .addScaledVector(toward, -DISTANCE)
      .addScaledVector(right, tide.bubble.x * size.height * px)
      .addScaledVector(upward, (tide.bubble.y - 0.5) * size.height * px)
    moveCards(size.width, size.height, px)
    if (blastRef.current) {
      blastRef.current.position.copy(center)
      blastRef.current.quaternion.copy(facing)
      // Une carte seule mesure 1 × 1,5 dans le repère de l'explosion
      blastRef.current.scale.setScalar(
        (Math.max(CARD_TALL, size.height * 0.56) * px) / 1.5,
      )
    }
    if (bubbleRef.current) {
      bubbleRef.current.position.copy(center)
      bubbleRef.current.quaternion.copy(facing)
      bubbleRef.current.scale.setScalar(
        Math.max(0.001, tide.bubble.z * size.height * px),
      )
    }
    cue()
  }, -1)

  return (
    <>
      <Tide tide={tide} rarity={rarity} bubbleRef={bubbleRef} />
      <BackCards count={count} rarity={rarity} refs={cards} />
      <Blast rarity={rarity} clock={blast} groupRef={blastRef} small={small} />
      <Drops tide={tide} rarity={rarity} card={card} small={small} />
    </>
  )
}

/**
 * Transmutation plein écran, posée sur la page : le bas de l'écran devient le
 * chaudron, une bulle y gonfle, monte avec la carte, puis tout explose.
 * `resolved` : la réponse du serveur est là ; sinon la bulle tient, tendue.
 * `onDone` ouvre la révélation, `onGone` démonte une fois qu'elle a pris place.
 */
export function TransmuteFx({
  run,
  resolved,
  onDone,
  onGone,
}: {
  run: TransmuteRun
  resolved: boolean
  onDone: () => void
  onGone: () => void
}) {
  const { canvasKey, canvasRef } = useCanvasContextRecovery()
  const [done, setDone] = useState(false)
  const small = useMemo(() => window.innerWidth < 768, [])

  useEffect(() => {
    tempo.speed = 1
    return () => {
      tempo.speed = 1
    }
  }, [])

  const gone = useRef(onGone)
  gone.current = onGone
  useEffect(() => {
    if (!done) {
      return
    }
    const end = setTimeout(() => gone.current(), HOLD)
    return () => clearTimeout(end)
  }, [done])

  // Portail : le conteneur de page piégerait le plein écran. Sous la
  // révélation (z-50), qui s'ouvre par-dessus.
  return createPortal(
    <div
      aria-hidden
      onPointerDown={() => {
        tempo.speed = HURRY
      }}
      className="fixed inset-0 z-[49]"
    >
      <Canvas
        key={canvasKey}
        ref={canvasRef}
        flat
        camera={{ manual: true }}
        dpr={[1, 1.5]}
        gl={{ powerPreference: 'high-performance' }}
      >
        <Scene
          run={run}
          small={small}
          resolved={resolved}
          onDone={() => {
            setDone(true)
            onDone()
          }}
        />
      </Canvas>
    </div>,
    document.body,
  )
}
