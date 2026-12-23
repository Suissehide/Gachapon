import { Canvas, useFrame } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { type Group, type PerspectiveCamera, Quaternion, Vector3 } from 'three'

import { useCanvasContextRecovery } from '../../hooks/useCanvasContextRecovery.ts'
import { cn } from '../../libs/utils.ts'
import { capsuleAudio } from '../machine/capsule/capsuleAudio.ts'
import {
  type BrewState,
  clamp01,
  createBrewState,
  easeOut,
  FOV,
  type Frame,
  frameCamera,
  hash,
  mix,
  mouthY,
  smooth,
  span,
} from './scene/brewState.ts'
import {
  BackCards,
  type Ingredient,
  IngredientCard,
} from './scene/CardMesh.tsx'
import { Hearth } from './scene/Hearth.tsx'
import { hoverPose, SHOWN } from './scene/hoverPose.ts'
import { Pot } from './scene/Pot.tsx'
import { Vapor } from './scene/Vapor.tsx'
import {
  ACTS,
  CHARGE_AT,
  DIVE,
  HURRY,
  OPEN,
  type TransmuteRarity,
} from './transmute/acts.ts'
import { Blast } from './transmute/Blast.tsx'
import { createLens, Lens } from './transmute/Lens.tsx'
import { Bubble, Circles, Spout, Suction } from './transmute/Omens.tsx'

/** Palier sonore de l'éclatement. */
const BURST_TIER: Record<TransmuteRarity, number> = {
  UNCOMMON: 1,
  RARE: 2,
  EPIC: 3,
  LEGENDARY: 4,
}

/** Cartes qui plongent, au plus. */
const MAX_DIVERS = 8
/** Dos de cartes qui ressortent, au plus. */
const MAX_CARDS = 5
/** Largeur (px) de la carte à l'arrivée : celle de la révélation qui suit
 *  (`w-64` dans RevealGrid), et son décalage vertical. */
const CARD_PX = 256
const CARD_RISE_PX = 36
/** Fondu de sortie, par-dessus la révélation déjà montée (ms). */
const LEAVE = 420
/** La révélation fait tomber sa carte en 240 ms : elle le fait sous la scène,
 *  encore opaque, pour que la carte ne disparaisse pas puis retombe (ms). */
const HOLD = 320

export type TransmuteRun = {
  rarity: TransmuteRarity
  /** Exemplaires jetés, un par carte à l'écran. */
  ingredients: Ingredient[]
  /** Nombre de cartes obtenues. */
  count: number
  /** Emplacement du chaudron de la page, d'où part la scène. */
  from: Frame
}

const right = new Vector3()
const upward = new Vector3()
const toward = new Vector3()
const point = new Vector3()
const facing = new Quaternion()

/** Cadre de la scène en plein écran : la marmite en bas, la carte au centre. */
function fullFrame(w: number, h: number): Frame {
  const height = Math.min(h * 0.98, w * 1.35)
  const width = height * 1.2
  return {
    x: (w - width) / 2,
    y: (h - height) / 2 + h * 0.07,
    w: width,
    h: height,
  }
}

function Scene({
  run,
  small,
  resolved,
  speed,
  mask,
  onDone,
}: {
  run: TransmuteRun
  small: boolean
  resolved: boolean
  speed: RefObject<number>
  mask: RefObject<HTMLDivElement | null>
  onDone: () => void
}) {
  const { rarity } = run
  const act = ACTS[rarity]
  const chargeEnd = CHARGE_AT + act.charge
  const boom = chargeEnd + act.hush

  const [state] = useState<BrewState>(() => {
    const s = createBrewState(rarity)
    // Même état que le chaudron prêt de la page
    s.fill = 1
    s.runes = 1
    s.boil = 0.8
    s.fire = 0.9
    s.tint = 0.6
    return s
  })
  const [omen] = useState(() => ({ charge: 0, gone: 0 }))
  const [blast] = useState(() => ({ t: -1, time: 0 }))
  const [lens] = useState(createLens)
  const t = useRef(0)
  const divers = useRef<(Group | null)[]>([])
  const cards = useRef<(Group | null)[]>([])
  const blastRef = useRef<Group>(null)
  const fired = useRef({ splashes: 0, boom: false, echo: false, done: false })
  const count = Math.min(run.count, MAX_CARDS)

  useEffect(() => {
    capsuleAudio.startCharge()
    return () => capsuleAudio.stopAll()
  }, [])

  /** Un ingrédient tourne autour de la marmite, puis plonge. */
  const moveDivers = () => {
    const n = run.ingredients.length
    const each = 0.62
    const step = n > 1 ? (DIVE[1] - DIVE[0] - each) / (n - 1) : 0
    for (let i = 0; i < n; i++) {
      const g = divers.current[i]
      if (!g) {
        continue
      }
      const start = DIVE[0] + i * step
      const k = span(t.current, start, start + each)
      const home = hoverPose(Math.min(i, SHOWN - 1), Math.min(n, SHOWN))
      const spread = i < SHOWN ? 0 : (i - SHOWN + 1) * 0.12
      const turn = k * Math.PI * (i % 2 ? 1.6 : -1.6)
      const radius = Math.sin(k * Math.PI) * 1.15
      const bow = Math.sin(clamp01(k * 1.25) * Math.PI) * 0.5
      const end = mouthY(state) - 0.4
      g.visible = k < 1 && (i < SHOWN || k > 0)
      g.position.set(
        mix(home.x + spread, 0, smooth(k)) + Math.sin(turn) * radius,
        mix(home.y, end, k ** 2.6) + bow,
        0.1 + i * 0.03 + (1 - Math.cos(turn)) * 0.5 * radius,
      )
      g.rotation.set(-0.2 - k * 1.2, turn * 0.9, home.r + k * k * 3)
      g.scale.setScalar(mix(0.86, 0.5, k * k))
      if (k > 0.93 && fired.current.splashes <= i) {
        fired.current.splashes = i + 1
        state.splash = {
          x: (hash(i) - 0.5) * 0.4,
          z: (hash(i + 0.5) - 0.5) * 0.3,
          at: state.time,
          power: 1.4,
        }
        capsuleAudio.tick(i / Math.max(1, n - 1))
      }
    }
  }

  /** Chaudron, feu et lumières pendant la montée puis l'explosion. */
  const moveBrew = (dt: number) => {
    const c = omen.charge
    const calm = blast.t > 0 ? 1 - easeOut(span(blast.t, 0, 0.5)) : 1
    const hush = span(t.current, chargeEnd, boom)
    state.time += dt
    state.boil = (0.8 + 0.2 * c) * calm
    state.sink =
      rarity === 'UNCOMMON'
        ? 0
        : smooth(c) * (rarity === 'RARE' ? 1 : 0.7) * calm
    state.swirl += dt * (1.3 + 11 * c * c)
    state.fire = (0.9 + 0.35 * c) * calm
    state.tint = mix(0.6, 1, c)
    state.shake = c ** 1.6 * (0.5 + act.shake) * (1 - hush) * calm
    state.lift =
      rarity === 'EPIC'
        ? 0.42 * smooth(c) * calm
        : rarity === 'LEGENDARY'
          ? 0.16 * smooth(span(c, 0.4, 1)) * calm
          : 0
    state.gold = rarity === 'LEGENDARY' ? span(c, 0.08, 0.82) : 0
    // Le noir se fait juste avant, puis la carte garde seule la lumière
    const dusk = (0.2 + act.suction * 0.45) * smooth(c) + hush * 0.2
    state.room =
      blast.t > 0 ? mix(1, 0.06, smooth(span(blast.t, 0.1, 0.7))) : 1 - dusk
  }

  /** Pose les cartes obtenues et l'explosion au point d'arrivée. */
  const moveCards = (
    camera: PerspectiveCamera,
    frame: Frame,
    width: number,
    height: number,
  ) => {
    const distance = 5
    const px = (2 * distance * Math.tan((FOV * Math.PI) / 360)) / frame.h
    camera.matrixWorld.extractBasis(right, upward, toward)
    point
      .set(0, 1 - ((height / 2 - CARD_RISE_PX) / height) * 2, 0.5)
      .applyMatrix4(camera.projectionMatrixInverse)
    point.multiplyScalar(distance / -point.z).applyMatrix4(camera.matrixWorld)
    facing.setFromRotationMatrix(camera.matrixWorld)
    const tall = CARD_PX * 1.5 * px

    const k = span(blast.t, 0, 0.2)
    // Jaillit, dépasse, puis se pose
    const flight = k < 1 ? easeOut(k) : 1
    // L'éventail tient dans l'écran, téléphone compris
    const gap =
      count > 1
        ? Math.min(CARD_PX * 0.6, (width * 0.94 - CARD_PX) / (count - 1)) * px
        : 0
    const over =
      blast.t > 0 ? Math.exp(-blast.t * 7) * Math.sin(blast.t * 24) : 0
    for (let i = 0; i < count; i++) {
      const g = cards.current[i]
      if (!g) {
        continue
      }
      g.visible = blast.t > 0
      const jitter = count > 1 ? 1 : 0
      const fan =
        Math.sin(span(blast.t, 0.05, 0.75) * Math.PI) *
        (i - (count - 1) / 2) *
        jitter
      g.position.set(0, mouthY(state) + 0.3, 0).lerp(point, flight)
      g.position.addScaledVector(right, fan * gap)
      g.position.addScaledVector(toward, i * 0.03)
      g.quaternion.copy(facing)
      g.rotateZ(-fan * 0.2 + (hash(i + 3) - 0.5) * 0.12 * jitter)
      g.rotateY((1 - flight) * 5)
      g.scale.setScalar(tall * mix(0.35, 1, flight) * (1 + over * 0.13))
    }
    if (blastRef.current) {
      blastRef.current.position.copy(point)
      blastRef.current.quaternion.copy(facing)
      // La carte mesure 1 × 1,5 dans le repère de l'explosion
      blastRef.current.scale.setScalar(tall / 1.5)
    }
    lens.center.set(0.5, 0.5 + CARD_RISE_PX / height)
    lens.bloom =
      mix(0, 0.35 + act.flash * 0.15, smooth(span(t.current, 0, OPEN))) *
        (0.7 + 0.8 * omen.charge) +
      (blast.t > 0 ? Math.exp(-blast.t * 7) * act.flash * 0.35 : 0)
    lens.vignette = 0.5 * span(t.current, 0, OPEN)
    const wave = (at: number, i: 0 | 1, power: number) => {
      const age = blast.t - at
      const live = age > 0 && age < 1
      lens.waves[i].set(
        easeOut(clamp01(age / 0.9)) * 1.5 * (width > height ? 1 : 1.3),
        live ? (width > height ? 0.07 : 0.04) * power * (1 - age) ** 2 : 0,
        0.09 + age * 0.1,
      )
    }
    wave(0, 0, 0.5 + act.shake * 0.5)
    wave(act.echo ?? 99, 1, act.shake * 0.8)
    lens.split =
      blast.t > 0
        ? Math.exp(-blast.t * 8) * 0.008 * act.shake
        : omen.charge ** 3 * 0.003 * act.shake
  }

  const cue = () => {
    const f = fired.current
    capsuleAudio.setChargeLevel(omen.charge)
    if (blast.t > 0 && !f.boom) {
      f.boom = true
      capsuleAudio.stopCharge()
      capsuleAudio.burst(BURST_TIER[rarity])
      if (rarity === 'LEGENDARY') {
        capsuleAudio.impact()
      }
    }
    if (blast.t >= act.after && !f.done) {
      f.done = true
      onDone()
    }
  }

  useFrame(({ camera, size }, delta) => {
    // Un à-coup (shaders compilés, onglet en veille) ne fait rien sauter
    const dt = Math.min(delta, 0.1) * speed.current
    const next = t.current + dt
    // La montée tient son sommet tant que le serveur n'a pas répondu
    t.current = !resolved && next > chargeEnd ? Math.min(next, chargeEnd) : next
    omen.charge = span(t.current, CHARGE_AT, chargeEnd)
    blast.t = t.current - boom
    blast.time += dt
    omen.gone = blast.t > 0 ? span(blast.t, 0, 0.55) : 0
    moveBrew(dt)
    moveDivers()

    // La vue s'ouvre depuis l'encart de la page
    const open = smooth(span(t.current, 0, OPEN))
    const full = fullFrame(size.width, size.height)
    // La caméra s'avance pendant la montée, recule sous le choc
    const push =
      1 +
      0.1 * smooth(omen.charge) -
      (blast.t > 0 ? 0.1 * easeOut(span(blast.t, 0, 0.3)) : 0)
    const sinkPx =
      blast.t > 0 ? size.height * 0.16 * easeOut(span(blast.t, 0, 0.7)) : 0
    const quake =
      blast.t > 0
        ? Math.exp(-blast.t * 5.5) +
          (act.echo !== null && blast.t > act.echo
            ? 0.7 * Math.exp(-(blast.t - act.echo) * 6)
            : 0)
        : omen.charge ** 3 * 0.12
    const amp = quake * act.shake * Math.min(26, size.height * 0.028)
    const now = blast.time
    const w = full.w * push
    const h = full.h * push
    const frame = {
      x:
        mix(run.from.x, size.width / 2 - w / 2, open) +
        (Math.sin(now * 83) + Math.sin(now * 47 + 1)) * 0.5 * amp,
      y:
        mix(run.from.y, full.y + (full.h - h) * 0.6 + sinkPx, open) +
        (Math.cos(now * 71) + Math.sin(now * 59 + 2)) * 0.5 * amp,
      w: mix(run.from.w, w, open),
      h: mix(run.from.h, h, open),
    }
    frameCamera(
      camera as PerspectiveCamera,
      frame,
      size.width,
      size.height,
      Math.sin(now * 61) * 0.0011 * amp,
    )
    moveCards(camera as PerspectiveCamera, frame, size.width, size.height)
    if (mask.current) {
      const inset = [
        run.from.y,
        size.width - run.from.x - run.from.w,
        size.height - run.from.y - run.from.h,
        run.from.x,
      ].map((v) => `${Math.max(0, v * (1 - open)).toFixed(1)}px`)
      mask.current.style.clipPath =
        open < 1
          ? `inset(${inset.join(' ')} round ${((1 - open) * 16).toFixed(1)}px)`
          : 'none'
    }
    cue()
  }, -1)

  const omens = { state, rarity, clock: omen }
  return (
    <>
      <Hearth state={state} />
      <Pot state={state} />
      <Vapor state={state} />
      <Suction {...omens} />
      {rarity === 'UNCOMMON' && <Bubble {...omens} />}
      {rarity === 'RARE' && <Spout {...omens} />}
      {(rarity === 'EPIC' || rarity === 'LEGENDARY') && <Circles {...omens} />}
      {run.ingredients.map((card, i) => (
        <IngredientCard
          key={card.id}
          card={card}
          groupRef={(g) => {
            divers.current[i] = g
          }}
        />
      ))}
      <BackCards count={count} rarity={rarity} refs={cards} />
      <Blast rarity={rarity} clock={blast} groupRef={blastRef} small={small} />
      <Lens lens={lens} small={small} />
    </>
  )
}

/**
 * Transmutation plein écran. La vue s'ouvre depuis le chaudron de la page, les
 * ingrédients plongent, la rareté visée monte à sa manière, puis tout explose
 * depuis la carte obtenue, qui se pose là où la révélation la reprend.
 * `resolved` : la réponse du serveur est là ; sinon la montée tient son sommet.
 * `onDone` ouvre la révélation, `onGone` démonte une fois le fondu terminé.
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
  const mask = useRef<HTMLDivElement>(null)
  const speed = useRef(1)
  const [done, setDone] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const small = useMemo(() => window.innerWidth < 768, [])
  const divers = useMemo(
    () => ({ ...run, ingredients: run.ingredients.slice(0, MAX_DIVERS) }),
    [run],
  )

  const gone = useRef(onGone)
  gone.current = onGone
  useEffect(() => {
    if (!done) {
      return
    }
    const fade = setTimeout(() => setLeaving(true), HOLD)
    const end = setTimeout(() => gone.current(), HOLD + LEAVE)
    return () => {
      clearTimeout(fade)
      clearTimeout(end)
    }
  }, [done])

  // Portail : la scène couvre aussi la barre du haut.
  return createPortal(
    <div
      ref={mask}
      aria-hidden
      onPointerDown={() => {
        speed.current = HURRY
      }}
      className={cn(
        'fixed inset-0 z-50 bg-black transition-opacity ease-in',
        leaving && 'pointer-events-none opacity-0',
      )}
      // Invisible jusqu'à la première image, qui pose la vraie découpe : le
      // chaudron de la page reste affiché pendant que la scène se prépare.
      style={{ transitionDuration: `${LEAVE}ms`, clipPath: 'inset(50%)' }}
    >
      <Canvas
        key={canvasKey}
        ref={canvasRef}
        flat
        camera={{ manual: true }}
        dpr={[1, small ? 1.5 : 1.75]}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
      >
        <Scene
          run={divers}
          small={small}
          resolved={resolved}
          speed={speed}
          mask={mask}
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
