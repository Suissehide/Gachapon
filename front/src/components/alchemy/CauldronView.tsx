import { Canvas, useFrame } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import type { Group, PerspectiveCamera } from 'three'

import type { AlchemyStack } from '../../constants/alchemy.constant.ts'
import type { CardRarity } from '../../constants/card.constant.ts'
import { useCanvasContextRecovery } from '../../hooks/useCanvasContextRecovery.ts'
import { alchemyAudio } from './alchemyAudio.ts'
import {
  type BrewState,
  createBrewState,
  ease,
  frameCamera,
  hash,
  mix,
  mouthY,
  smooth,
  span,
  tintToward,
} from './scene/brewState.ts'
import { type Ingredient, IngredientCard } from './scene/CardMesh.tsx'
import { HOVER_SCALE, HOVER_Z, hoverPose, SHOWN } from './scene/hoverPose.ts'
import { Lights } from './scene/Lights.tsx'
import { Pot } from './scene/Pot.tsx'
import { Vapor } from './scene/Vapor.tsx'
import { DIVE, DIVE_EACH, tempo } from './transmute/acts.ts'

/** Chute d'un exemplaire ajouté, du paquet flottant au breuvage (s). */
const FALL = 0.55
/** Écart entre deux plongeons : le précédent a quitté le passage (s). */
const DIVE_GAP = 0.36
/** Un exemplaire se détache sous sa carte, sans la recouvrir. */
const DIVE_DROP = 0.76
/** Au-delà, une carte changerait de place en traversant sa voisine. */
const MAX_SLIDE = 0.5
/** Plongeons en attente ou en cours ; les ajouts suivants ne se jouent pas. */
const MAX_DIVES = 6

/** Indices d'un éventail de `n` cartes, du centre vers les bords. */
const diveOrder = (n: number) =>
  Array.from({ length: n }, (_, i) => i).sort(
    (a, b) => Math.abs(a - (n - 1) / 2) - Math.abs(b - (n - 1) / 2),
  )

type Dive = { key: number; card: Ingredient; at: number; slot: number }

type Props = {
  toRarity: CardRarity
  /** Piles choisies et nombre d'exemplaires de chacune. */
  chosen: AlchemyStack[]
  amounts: Record<string, number>
  fill: number
  ready: boolean
  /** Transmutation en cours : tout plonge, puis la marmite s'emballe. */
  brewing: boolean
  /** Mouvement réduit demandé par le système. */
  reduced: boolean
}

function Scene({
  state,
  toRarity,
  chosen,
  amounts,
  fill,
  ready,
  brewing,
  reduced,
}: Props & { state: BrewState }) {
  // La réponse du serveur change la sélection en pleine transmutation : la
  // scène garde celle du départ. `total` : cartes à jeter ; quand les piles sont
  // peu nombreuses, d'autres exemplaires plongent avant les cartes suspendues.
  const cast = useRef({ shown: chosen, total: 0 })
  if (!brewing) {
    const copies = Object.values(amounts).reduce((s, n) => s + n, 0)
    const shown = chosen.slice(0, SHOWN)
    cast.current = {
      shown,
      total: Math.max(shown.length, Math.min(SHOWN, copies)),
    }
  }
  const { shown, total } = cast.current
  const step = total > 1 ? (DIVE[1] - DIVE[0] - DIVE_EACH) / (total - 1) : 0
  const brew = useRef(0)
  const poses = useRef(
    new Map<string, { x: number; y: number; r: number; s: number }>(),
  )
  const groups = useRef(new Map<string, Group>())
  const divers = useRef(new Map<number, Group>())
  const landed = useRef(new Set<number>())
  const drowned = useRef(0)
  const [dives, setDives] = useState<Dive[]>([])
  const previous = useRef<{
    toRarity: CardRarity
    amounts: Record<string, number>
  } | null>(null)
  const nextKey = useRef(0)

  // Chaque exemplaire ajouté plonge pour de bon. Le remplissage automatique de
  // l'arrivée sur la page ou d'un nouveau palier ne joue rien : la marmite est
  // déjà prête.
  useEffect(() => {
    const last = previous.current
    previous.current = { toRarity, amounts }
    if (last?.toRarity !== toRarity) {
      landed.current.clear()
      setDives([])
      return
    }
    if (reduced || brewing) {
      return
    }
    const added: Omit<Dive, 'at'>[] = []
    for (const [slot, c] of chosen.entries()) {
      const more =
        (amounts[c.userCardId] ?? 0) - (last.amounts[c.userCardId] ?? 0)
      for (let n = 0; n < more && added.length < MAX_DIVES; n++) {
        added.push({
          key: nextKey.current++,
          card: { id: c.userCardId, imageUrl: c.imageUrl, rarity: c.rarity },
          slot: Math.min(slot, SHOWN - 1),
        })
      }
    }
    if (added.length > 0) {
      // Un seul à la fois dans le passage : chacun attend le précédent
      setDives((d) => {
        const queue = d.filter((q) => state.time < q.at + FALL)
        for (const dive of added.slice(0, MAX_DIVES - queue.length)) {
          const prior = queue[queue.length - 1]
          const at = prior
            ? Math.max(state.time, prior.at + DIVE_GAP)
            : state.time
          queue.push({ ...dive, at })
        }
        return queue
      })
    }
  }, [amounts, chosen, toRarity, reduced, brewing, state])

  useEffect(() => {
    const { shown: cards, total: count } = cast.current
    if (!brewing || cards.length === 0) {
      return
    }
    setDives(
      Array.from({ length: count - cards.length }, (_, turn) => {
        const slot = turn % cards.length
        const { userCardId: id, imageUrl, rarity } = cards[slot]
        return {
          key: nextKey.current++,
          card: { id, imageUrl, rarity },
          at: state.time + DIVE[0] + turn * step,
          slot,
        }
      }),
    )
  }, [brewing, step, state])

  const moveHovering = (dt: number) => {
    for (const id of poses.current.keys()) {
      if (!groups.current.has(id)) {
        poses.current.delete(id)
      }
    }
    for (const [i, c] of shown.entries()) {
      const g = groups.current.get(c.userCardId)
      if (!g) {
        continue
      }
      const to = hoverPose(i, shown.length)
      // Nouvelle venue, ou place trop lointaine : elle grandit sur place
      let p = poses.current.get(c.userCardId)
      if (!p || Math.abs(to.x - p.x) > MAX_SLIDE) {
        p = { ...to, s: 0.01 }
      }
      p.x = ease(p.x, to.x, 7, dt)
      p.y = ease(p.y, to.y, 7, dt)
      p.r = ease(p.r, to.r, 7, dt)
      p.s = ease(p.s, 1, 7, dt)
      poses.current.set(c.userCardId, p)
      g.visible = true
      g.position.set(
        p.x,
        p.y + Math.sin(state.time * 1.7 + i * 1.3) * 0.035,
        HOVER_Z,
      )
      g.rotation.set(-0.2, Math.sin(state.time * 0.9 + i) * 0.12, p.r)
      g.scale.setScalar(HOVER_SCALE * p.s)
      if (brewing) {
        plunge(g, i, p.r)
      }
    }
  }

  /** Les cartes plongent une à une, celle du centre d'abord : le chemin vers
   *  le col est toujours libre, aucune n'en croise une autre. */
  const plunge = (g: Group, i: number, tilt: number) => {
    const turn = total - shown.length + diveOrder(shown.length).indexOf(i)
    const start = DIVE[0] + turn * step
    const k = span(brew.current, start, start + DIVE_EACH)
    g.visible = k < 1
    if (k === 0) {
      return
    }
    g.position.set(
      mix(g.position.x, 0, smooth(k)),
      mix(g.position.y, mouthY(state) - 0.4, k ** 2.2),
      mix(HOVER_Z, 0.1, k),
    )
    g.rotation.set(-0.2 - k * 1.2, 0, tilt * (1 - k))
    g.scale.setScalar(mix(HOVER_SCALE, 0.4, k))
    if (k > 0.9 && drowned.current <= turn) {
      drowned.current = turn + 1
      splash((hash(i) - 0.5) * 0.4, 1.4)
    }
    if (k === 1) {
      // Elle regrandira à sa place, une fois la transmutation finie
      poses.current.delete(shown[i].userCardId)
    }
  }

  const splash = (x: number, power: number) => {
    state.splash = { x, z: 0.1, at: state.time, power }
    state.boil = Math.min(1, state.boil + 0.3)
    alchemyAudio.plop()
  }

  /** La marmite s'emballe une fois pleine, puis retombe. */
  const moveBrew = (dt: number) => {
    if (brewing) {
      brew.current += dt
    } else {
      brew.current = 0
      drowned.current = 0
    }
    const c = smooth(span(brew.current, DIVE[1] - 0.3, DIVE[1] + 1.2))
    state.shake = ease(state.shake, c * 0.8, 8, dt)
    state.sink = ease(state.sink, c * 0.6, 6, dt)
    state.lift = ease(state.lift, toRarity === 'EPIC' ? c * 0.24 : 0, 6, dt)
    state.gold = ease(state.gold, toRarity === 'LEGENDARY' ? c : 0, 5, dt)
    state.swirl += dt * 7 * c
  }

  const moveDives = () => {
    for (const d of dives) {
      const g = divers.current.get(d.key)
      const t = state.time - d.at
      if (!g || t < 0) {
        continue
      }
      const k = span(t, 0, FALL)
      g.visible = k < 1
      const from = hoverPose(d.slot, Math.max(1, shown.length))
      const side = (hash(d.key) - 0.5) * 0.5
      const end = mouthY(state) - 0.35
      // Grandit sous sa carte, puis chute libre en tournant
      g.position.set(
        mix(from.x, side, k ** 0.8),
        mix(from.y - DIVE_DROP, end, k * k),
        mix(HOVER_Z, 0.1, k),
      )
      g.rotation.set(k * 5 * (hash(d.key + 0.4) - 0.3), k * 4, from.r + k * 2)
      g.scale.setScalar(mix(0.55, 0.4, k) * span(k, 0, 0.25))
      if (k > 0.9 && !landed.current.has(d.key)) {
        landed.current.add(d.key)
        splash(side, 1)
      }
    }
  }

  useFrame(({ camera, size }, delta) => {
    const dt = Math.min(delta, 0.1) * (brewing ? tempo.speed : 1)
    // Mouvement réduit : les niveaux changent en fondu, rien d'autre ne bouge
    const flow = reduced ? 0 : dt
    state.time += flow
    const level = brewing ? 1 : fill
    const heat = brewing ? 1 : ready ? 0.8 : fill * 0.3
    state.fill = ease(state.fill, level, 5, dt)
    state.boil = ease(state.boil, heat, 3, dt)
    state.runes = ease(state.runes, level, 4, dt)
    state.swirl += flow * (0.25 + state.boil * 1.3)
    tintToward(state, toRarity, 1 - Math.exp(-5 * dt))
    frameCamera(camera as PerspectiveCamera, size.width, size.height)
    moveBrew(flow)
    moveHovering(dt)
    moveDives()
  }, -1)

  return (
    <>
      <Lights state={state} />
      <Pot state={state} />
      <Vapor state={state} />
      {shown.map((c) => (
        <IngredientCard
          key={c.userCardId}
          card={{ id: c.userCardId, imageUrl: c.imageUrl, rarity: c.rarity }}
          groupRef={(g) => {
            if (g) {
              groups.current.set(c.userCardId, g)
            } else {
              groups.current.delete(c.userCardId)
            }
          }}
        />
      ))}
      {dives.map((d) => (
        <IngredientCard
          key={d.key}
          card={d.card}
          groupRef={(g) => {
            if (g) {
              divers.current.set(d.key, g)
            } else {
              divers.current.delete(d.key)
            }
          }}
        />
      ))}
    </>
  )
}

/** Le chaudron de la page, vivant : il bout à mesure qu'on le remplit. */
export function CauldronView(scene: Props) {
  const { canvasKey, canvasRef } = useCanvasContextRecovery()
  const [state] = useState(() => createBrewState(scene.toRarity))
  const box = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(true)

  // Hors de l'écran, rien ne tourne.
  useEffect(() => {
    const el = box.current
    if (!el) {
      return
    }
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div
      ref={box}
      aria-hidden
      className="absolute inset-0 animate-[fadeIn_400ms_ease-out]"
    >
      <Canvas
        key={canvasKey}
        ref={canvasRef}
        flat
        camera={{ manual: true }}
        dpr={[1, 2]}
        frameloop={visible ? 'always' : 'never'}
      >
        <Scene state={state} {...scene} />
      </Canvas>
    </div>
  )
}
