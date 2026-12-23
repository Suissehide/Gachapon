import { Canvas, useFrame } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import type { Group, PerspectiveCamera } from 'three'

import type { AlchemyStack } from '../../constants/alchemy.constant.ts'
import type { CardRarity } from '../../constants/card.constant.ts'
import { useCanvasContextRecovery } from '../../hooks/useCanvasContextRecovery.ts'
import {
  type BrewState,
  createBrewState,
  ease,
  frameCamera,
  hash,
  mix,
  mouthY,
  span,
  tintToward,
} from './scene/brewState.ts'
import { type Ingredient, IngredientCard } from './scene/CardMesh.tsx'
import { Hearth } from './scene/Hearth.tsx'
import { hoverPose, SHOWN } from './scene/hoverPose.ts'
import { Pot } from './scene/Pot.tsx'
import { Vapor } from './scene/Vapor.tsx'

/** Chute d'un exemplaire ajouté, du paquet flottant au breuvage (s). */
const FALL = 0.55
/** Exemplaires visibles à la fois en train de tomber. */
const MAX_DIVES = 6

type Dive = { key: number; card: Ingredient; at: number; slot: number }

type Props = {
  toRarity: CardRarity
  /** Piles choisies et nombre d'exemplaires de chacune. */
  chosen: AlchemyStack[]
  amounts: Record<string, number>
  fill: number
  ready: boolean
  /** À l'arrêt pendant la transmutation, qui rejoue la scène en plein écran. */
  paused: boolean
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
  reduced,
}: Omit<Props, 'paused'> & { state: BrewState }) {
  const shown = chosen.slice(0, SHOWN)
  const poses = useRef(new Map<string, { x: number; y: number; r: number }>())
  const groups = useRef(new Map<string, Group>())
  const divers = useRef(new Map<number, Group>())
  const landed = useRef(new Set<number>())
  const [dives, setDives] = useState<Dive[]>([])
  const previous = useRef<Record<string, number> | null>(null)
  const nextKey = useRef(0)

  // Chaque exemplaire ajouté plonge pour de bon. Le remplissage automatique de
  // l'arrivée sur la page ne joue rien : la marmite est déjà prête.
  useEffect(() => {
    const before = previous.current
    previous.current = amounts
    if (!before || reduced) {
      return
    }
    const added: Dive[] = []
    for (const [slot, c] of chosen.entries()) {
      const more = (amounts[c.userCardId] ?? 0) - (before[c.userCardId] ?? 0)
      for (let n = 0; n < more && added.length < MAX_DIVES; n++) {
        added.push({
          key: nextKey.current++,
          card: { id: c.userCardId, imageUrl: c.imageUrl, rarity: c.rarity },
          at: state.time + added.length * 0.09,
          slot: Math.min(slot, SHOWN - 1),
        })
      }
    }
    if (added.length > 0) {
      setDives((d) => [...d, ...added].slice(-MAX_DIVES))
    }
  }, [amounts, chosen, reduced, state])

  useFrame(({ camera, size }, delta) => {
    const dt = Math.min(delta, 0.1)
    // Mouvement réduit : les niveaux changent en fondu, rien d'autre ne bouge
    const flow = reduced ? 0 : dt
    state.time += flow
    state.fill = ease(state.fill, fill, 5, dt)
    state.boil = ease(state.boil, ready ? 0.8 : fill * 0.3, 3, dt)
    state.runes = ease(state.runes, fill, 4, dt)
    state.fire = ease(state.fire, 0.35 + 0.55 * fill, 3, dt)
    state.tint = ease(state.tint, ready ? 0.6 : 0, 3, dt)
    state.swirl += flow * (0.25 + state.boil * 1.3)
    tintToward(state, toRarity, 1 - Math.exp(-5 * dt))
    frameCamera(
      camera as PerspectiveCamera,
      { x: 0, y: 0, w: size.width, h: size.height },
      size.width,
      size.height,
    )

    for (const [i, c] of shown.entries()) {
      const g = groups.current.get(c.userCardId)
      if (!g) {
        continue
      }
      const to = hoverPose(i, shown.length)
      const p = poses.current.get(c.userCardId) ?? {
        x: to.x * 1.6,
        y: to.y + 1.2,
        r: to.r,
      }
      p.x = ease(p.x, to.x, 7, dt)
      p.y = ease(p.y, to.y, 7, dt)
      p.r = ease(p.r, to.r, 7, dt)
      poses.current.set(c.userCardId, p)
      g.visible = true
      g.position.set(
        p.x,
        p.y + Math.sin(state.time * 1.7 + i * 1.3) * 0.035,
        0.1 + i * 0.03,
      )
      g.rotation.set(-0.2, Math.sin(state.time * 0.9 + i) * 0.12, p.r)
      g.scale.setScalar(0.86)
    }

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
      // Petit sursaut, puis chute libre en tournant
      g.position.set(
        mix(from.x, side, k ** 0.8),
        mix(from.y, end, k * k) + Math.sin(k * Math.PI) * 0.55,
        mix(0.5, 0.1, k),
      )
      g.rotation.set(k * 5 * (hash(d.key + 0.4) - 0.3), k * 4, from.r + k * 2)
      g.scale.setScalar(mix(0.8, 0.5, k))
      if (k > 0.9 && !landed.current.has(d.key)) {
        landed.current.add(d.key)
        state.splash = { x: side, z: 0.1, at: state.time, power: 1 }
        state.boil = Math.min(1, state.boil + 0.3)
      }
    }
  }, -1)

  return (
    <>
      <Hearth state={state} />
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
              poses.current.delete(c.userCardId)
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
              landed.current.delete(d.key)
            }
          }}
        />
      ))}
    </>
  )
}

/** Le chaudron de la page, vivant : il bout à mesure qu'on le remplit. */
export function CauldronView({ paused, ...scene }: Props) {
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
        frameloop={paused || !visible ? 'never' : 'always'}
      >
        <Scene state={state} {...scene} />
      </Canvas>
    </div>
  )
}
