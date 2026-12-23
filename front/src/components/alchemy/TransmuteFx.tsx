import { Canvas, useFrame } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react'
import { type Group, type PerspectiveCamera, Quaternion, Vector3 } from 'three'

import { useCanvasContextRecovery } from '../../hooks/useCanvasContextRecovery.ts'
import { capsuleAudio } from '../machine/capsule/capsuleAudio.ts'
import {
  type BrewState,
  clamp01,
  createBrewState,
  easeOut,
  FOV,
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
import { HOVER_SCALE, HOVER_Z, hoverPose, SHOWN } from './scene/hoverPose.ts'
import { Lights } from './scene/Lights.tsx'
import { Pot } from './scene/Pot.tsx'
import { Vapor } from './scene/Vapor.tsx'
import {
  ACTS,
  CHARGE_AT,
  DIVE,
  HURRY,
  LENS_IN,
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

/** Plongée d'une carte (s). */
const DIVE_EACH = 0.45
/** Dos de cartes qui ressortent, au plus. */
const MAX_CARDS = 5
/** Hauteur de la carte à l'arrivée, en part de la hauteur de la vue. */
const CARD_TALL = 0.66
/** La scène reste sous la révélation le temps qu'elle s'installe (ms). */
const HOLD = 740

export type TransmuteRun = {
  rarity: TransmuteRarity
  /** Exemplaires jetés, un par carte à l'écran. */
  ingredients: Ingredient[]
  /** Nombre de cartes obtenues. */
  count: number
}

const right = new Vector3()
const upward = new Vector3()
const toward = new Vector3()
const point = new Vector3()
const facing = new Quaternion()

/** Indices d'un éventail de `n` cartes, du centre vers les bords. */
const diveOrder = (n: number) =>
  Array.from({ length: n }, (_, i) => i).sort(
    (a, b) => Math.abs(a - (n - 1) / 2) - Math.abs(b - (n - 1) / 2),
  )

function Scene({
  run,
  small,
  resolved,
  speed,
  onDone,
}: {
  run: TransmuteRun
  small: boolean
  resolved: boolean
  speed: RefObject<number>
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

  /** Les cartes plongent une à une, celle du centre d'abord : le chemin vers
   *  le col est toujours libre, aucune n'en croise une autre. */
  const moveDivers = () => {
    const n = run.ingredients.length
    const step = n > 1 ? (DIVE[1] - DIVE[0] - DIVE_EACH) / (n - 1) : 0
    for (const [turn, i] of diveOrder(n).entries()) {
      const g = divers.current[i]
      if (!g) {
        continue
      }
      const start = DIVE[0] + turn * step
      const k = span(t.current, start, start + DIVE_EACH)
      const home = hoverPose(i, n)
      g.visible = k < 1
      g.position.set(
        mix(home.x, 0, smooth(k)),
        mix(home.y, mouthY(state) - 0.4, k ** 2.2) +
          Math.sin(clamp01(k * 1.6) * Math.PI) * 0.12,
        mix(HOVER_Z, 0.1, k),
      )
      g.rotation.set(-0.2 - k * 1.2, 0, home.r * (1 - k))
      g.scale.setScalar(mix(HOVER_SCALE, 0.4, k))
      if (k > 0.93 && fired.current.splashes <= turn) {
        fired.current.splashes = turn + 1
        state.splash = {
          x: (hash(i) - 0.5) * 0.4,
          z: (hash(i + 0.5) - 0.5) * 0.3,
          at: state.time,
          power: 1.4,
        }
        capsuleAudio.tick(turn / Math.max(1, n - 1))
      }
    }
  }

  /** Chaudron et lumières pendant la montée puis l'explosion. */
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

  /** Pose les cartes obtenues et l'explosion au milieu de la vue. */
  const moveCards = (
    camera: PerspectiveCamera,
    width: number,
    height: number,
  ) => {
    const distance = 5
    const px = (2 * distance * Math.tan((FOV * Math.PI) / 360)) / height
    camera.matrixWorld.extractBasis(right, upward, toward)
    point.copy(camera.position).addScaledVector(toward, -distance)
    facing.setFromRotationMatrix(camera.matrixWorld)
    // À plusieurs, côte à côte : elles rapetissent plutôt que de se recouvrir
    const gap = Math.min(
      (height * CARD_TALL) / 1.5,
      (width * 0.9) / count / 1.1,
    )
    const tall = gap * 1.5 * px

    const k = span(blast.t, 0, 0.2)
    // Jaillit, dépasse, puis se pose
    const flight = k < 1 ? easeOut(k) : 1
    const spread = smooth(span(blast.t, 0.05, 0.35))
    const over =
      blast.t > 0 ? Math.exp(-blast.t * 7) * Math.sin(blast.t * 24) : 0
    for (let i = 0; i < count; i++) {
      const g = cards.current[i]
      if (!g) {
        continue
      }
      g.visible = blast.t > 0
      g.position.set(0, mouthY(state) + 0.3, 0).lerp(point, flight)
      g.position.addScaledVector(
        right,
        (i - (count - 1) / 2) * gap * 1.1 * px * spread,
      )
      g.position.addScaledVector(toward, i * 0.03)
      g.quaternion.copy(facing)
      g.rotateY((1 - flight) * 5)
      g.scale.setScalar(tall * mix(0.35, 1, flight) * (1 + over * 0.13))
    }
    if (blastRef.current) {
      blastRef.current.position.copy(point)
      blastRef.current.quaternion.copy(facing)
      // Une carte seule mesure 1 × 1,5 dans le repère de l'explosion
      blastRef.current.scale.setScalar((height * CARD_TALL * px) / 1.5)
    }
    lens.bloom =
      mix(0, 0.35 + act.flash * 0.15, smooth(span(t.current, 0, LENS_IN))) *
        (0.7 + 0.8 * omen.charge) +
      (blast.t > 0 ? Math.exp(-blast.t * 7) * act.flash * 0.35 : 0)
    lens.vignette = 0.5 * span(t.current, 0, LENS_IN)
    const wave = (at: number, i: 0 | 1, power: number) => {
      const age = blast.t - at
      const live = age > 0 && age < 1
      lens.waves[i].set(
        easeOut(clamp01(age / 0.9)) * 1.5,
        live ? 0.07 * power * (1 - age) ** 2 : 0,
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

    const quake =
      blast.t > 0
        ? Math.exp(-blast.t * 5.5) +
          (act.echo !== null && blast.t > act.echo
            ? 0.7 * Math.exp(-(blast.t - act.echo) * 6)
            : 0)
        : omen.charge ** 3 * 0.12
    const amp = quake * act.shake * Math.min(26, size.height * 0.028)
    const now = blast.time
    frameCamera(
      camera as PerspectiveCamera,
      size.width,
      size.height,
      (Math.sin(now * 83) + Math.sin(now * 47 + 1)) * 0.5 * amp,
      (Math.cos(now * 71) + Math.sin(now * 59 + 2)) * 0.5 * amp,
      Math.sin(now * 61) * 0.0011 * amp,
    )
    moveCards(camera as PerspectiveCamera, size.width, size.height)
    cue()
  }, -1)

  const omens = { state, rarity, clock: omen }
  return (
    <>
      <Lights state={state} />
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
 * Transmutation, jouée à la place du chaudron de la page, même cadrage : les
 * ingrédients plongent, la rareté visée monte à sa manière, puis tout explose
 * depuis la carte obtenue.
 * `resolved` : la réponse du serveur est là ; sinon la montée tient son sommet.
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
  const speed = useRef(1)
  const [done, setDone] = useState(false)
  const small = useMemo(() => window.innerWidth < 768, [])
  const divers = useMemo(
    () => ({ ...run, ingredients: run.ingredients.slice(0, SHOWN) }),
    [run],
  )

  const gone = useRef(onGone)
  gone.current = onGone
  useEffect(() => {
    if (!done) {
      return
    }
    const end = setTimeout(() => gone.current(), HOLD)
    return () => clearTimeout(end)
  }, [done])

  return (
    <div
      aria-hidden
      onPointerDown={() => {
        speed.current = HURRY
      }}
      className="absolute inset-0"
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
          onDone={() => {
            setDone(true)
            onDone()
          }}
        />
      </Canvas>
    </div>
  )
}
