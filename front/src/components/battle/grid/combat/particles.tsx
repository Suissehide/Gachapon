// Les éclats de combat : braises, gouttes, feuilles, pierres, étoiles. Une
// seule réserve pour toute la scène ; chaque forme se dessine en un appel.
import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import {
  type BufferGeometry,
  Color,
  DodecahedronGeometry,
  DoubleSide,
  Euler,
  type InstancedMesh,
  Matrix4,
  OctahedronGeometry,
  Quaternion,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Vector3,
} from 'three'

import type { CardElement } from '../../../../constants/card.constant.ts'
import { nowSec } from './clock.ts'

const TAU = Math.PI * 2
const SHAPES = [
  'spark',
  'drop',
  'leaf',
  'rock',
  'star',
  'puff',
  'plus',
] as const
export type SparkShape = (typeof SHAPES)[number]
/** Éclats vivants d'une même forme ; au-delà, les plus vieux cèdent la place. */
const ROOM = 260

type Look = {
  shape: SparkShape
  /** De la naissance à la mort. */
  tints: string[]
  gravity: number
  drag: number
  size: number
  life: number
  /** Une seconde matière, plus rare : fumée, poussière. */
  haze?: string
}

export const LOOKS: Record<CardElement | 'NONE' | 'HEAL' | 'WARD', Look> = {
  FIRE: {
    shape: 'spark',
    tints: ['#fff3b8', '#ffb23e', '#ff6426', '#a82c14'],
    gravity: 2.6,
    drag: 2.4,
    size: 0.13,
    life: 0.75,
    haze: '#4d3f42',
  },
  WATER: {
    shape: 'drop',
    tints: ['#ffffff', '#a6e8ff', '#3ba7ef', '#1f6fc4'],
    gravity: -9.5,
    drag: 0.4,
    size: 0.1,
    life: 0.8,
  },
  NATURE: {
    shape: 'leaf',
    tints: ['#e6f7a0', '#93d455', '#4fa548', '#2d6f38'],
    gravity: -1.6,
    drag: 2.6,
    size: 0.19,
    life: 1.05,
  },
  EARTH: {
    shape: 'rock',
    tints: ['#e9cd98', '#bd8f4d', '#8a6233', '#5e4124'],
    gravity: -11,
    drag: 0.3,
    size: 0.13,
    life: 0.85,
    haze: '#dcc9a4',
  },
  LIGHT: {
    shape: 'star',
    tints: ['#ffffff', '#fff6c2', '#ffd84d', '#f0a91e'],
    gravity: 0.5,
    drag: 3.2,
    size: 0.21,
    life: 0.75,
  },
  DARK: {
    shape: 'puff',
    tints: ['#e7d0ff', '#a26be6', '#5c33a0', '#25163f'],
    gravity: 1.3,
    drag: 2.8,
    size: 0.15,
    life: 0.85,
  },
  NONE: {
    shape: 'star',
    tints: ['#ffffff', '#fff1d0', '#ffd9a0', '#e8b878'],
    gravity: -1,
    drag: 3,
    size: 0.16,
    life: 0.45,
  },
  HEAL: {
    shape: 'plus',
    tints: ['#f0fff6', '#8cf2bd', '#34d399', '#10a56c'],
    gravity: 1.1,
    drag: 1.6,
    size: 0.2,
    life: 1.1,
  },
  WARD: {
    shape: 'spark',
    tints: ['#ffffff', '#c4efff', '#59c3f5', '#1d86cf'],
    gravity: -5,
    drag: 1.2,
    size: 0.15,
    life: 0.7,
  },
}
export type LookId = keyof typeof LOOKS

type Spark = {
  at: number
  life: number
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  gravity: number
  drag: number
  size: number
  spin: number
  tints: Color[]
}

export type Burst = {
  look: LookId
  /** Centre du jet, dans le monde. */
  at: readonly [number, number, number]
  n: number
  speed: number
  /** Part de la vitesse tournée vers le ciel. */
  up?: number
  /** Les éclats naissent dans ce rayon. */
  spread?: number
  /** Direction du jet, au sol ; toutes par défaut. */
  toward?: readonly [number, number]
  start?: number
  size?: number
  life?: number
}

const paletteOf = new Map<string, Color[]>()
const colorsOf = (tints: string[]) => {
  const key = tints.join()
  const made = paletteOf.get(key) ?? tints.map((v) => new Color(v))
  paletteOf.set(key, made)
  return made
}

const calm =
  typeof matchMedia === 'function' &&
  matchMedia('(prefers-reduced-motion: reduce)').matches

/** La réserve d'éclats : on y verse des jets, la scène les fait voler. */
export function createSparks() {
  const pools = Object.fromEntries(
    SHAPES.map((shape) => [shape, [] as Spark[]]),
  ) as Record<SparkShape, Spark[]>
  const put = (shape: SparkShape, spark: Spark) => {
    const pool = pools[shape]
    if (pool.length >= ROOM) {
      pool.shift()
    }
    pool.push(spark)
  }
  return {
    pools,
    burst({
      look: id,
      at: [x, y, z],
      n,
      speed,
      up = 0.6,
      spread = 0.15,
      toward,
      start = nowSec(),
      size = 1,
      life = 1,
    }: Burst) {
      const look = LOOKS[id]
      const count = calm ? Math.ceil(n / 3) : n
      const make = (haze: boolean): Spark => {
        const a = toward
          ? Math.atan2(toward[1], toward[0]) + (Math.random() - 0.5) * 1.7
          : Math.random() * TAU
        const v = speed * (0.35 + Math.random() * 0.75) * (haze ? 0.45 : 1)
        const r = Math.sqrt(Math.random()) * spread
        const b = Math.random() * TAU
        return {
          at: start + Math.random() * 0.05,
          life:
            look.life * life * (0.6 + Math.random() * 0.6) * (haze ? 1.25 : 1),
          x: x + Math.cos(b) * r,
          y: y + (Math.random() - 0.5) * spread,
          z: z + Math.sin(b) * r,
          vx: Math.cos(a) * v * (1 - up * 0.5),
          vy: v * (up + (Math.random() - 0.35) * 0.7),
          vz: Math.sin(a) * v * (1 - up * 0.5),
          gravity: haze ? 0.7 : look.gravity,
          drag: haze ? 3 : look.drag,
          size:
            look.size * size * (0.55 + Math.random() * 0.8) * (haze ? 2 : 1),
          spin: (Math.random() - 0.5) * 14,
          tints: colorsOf(haze ? [look.haze ?? '#ffffff'] : look.tints),
        }
      }
      for (let i = 0; i < count; i++) {
        put(look.shape, make(false))
        if (look.haze && i % 3 === 0) {
          put('puff', make(true))
        }
      }
    },
    clear() {
      for (const shape of SHAPES) {
        pools[shape].length = 0
      }
    },
  }
}
export type Sparks = ReturnType<typeof createSparks>

function flat(points: [number, number][]): BufferGeometry {
  const shape = new Shape()
  shape.moveTo(...points[0])
  for (const point of points.slice(1)) {
    shape.lineTo(...point)
  }
  return new ShapeGeometry(shape)
}
const GEOMETRY: Record<SparkShape, () => BufferGeometry> = {
  spark: () => new OctahedronGeometry(0.5).scale(0.55, 1, 0.55),
  drop: () => new SphereGeometry(0.5, 8, 6).scale(0.8, 1.25, 0.8),
  leaf: () =>
    flat([
      [0, -0.6],
      [0.26, -0.12],
      [0.2, 0.25],
      [0, 0.6],
      [-0.2, 0.25],
      [-0.26, -0.12],
    ]),
  rock: () => new DodecahedronGeometry(0.5),
  star: () =>
    flat(
      Array.from({ length: 8 }, (_, i) => {
        const r = i % 2 ? 0.15 : 0.7
        const a = (i / 8) * TAU
        return [Math.sin(a) * r, Math.cos(a) * r]
      }),
    ),
  puff: () => new SphereGeometry(0.5, 10, 8),
  plus: () => {
    const [a, b] = [0.17, 0.5]
    return flat([
      [-a, -b],
      [a, -b],
      [a, -a],
      [b, -a],
      [b, a],
      [a, a],
      [a, b],
      [-a, b],
      [-a, a],
      [-b, a],
      [-b, -a],
      [-a, -a],
    ])
  },
}
/** Les formes plates regardent la caméra ; les autres tournoient. */
const FLAT = new Set<SparkShape>(['star', 'plus'])

export function SparkField({ sparks }: { sparks: Sparks }) {
  return SHAPES.map((shape) => (
    <SparkLayer key={shape} shape={shape} pool={sparks.pools[shape]} />
  ))
}

function SparkLayer({ shape, pool }: { shape: SparkShape; pool: Spark[] }) {
  const mesh = useRef<InstancedMesh>(null)
  const geometry = useMemo(() => GEOMETRY[shape](), [shape])
  const work = useMemo(
    () => ({
      m: new Matrix4(),
      at: new Vector3(),
      q: new Quaternion(),
      turn: new Quaternion(),
      e: new Euler(),
      size: new Vector3(),
      axis: new Vector3(0, 0, 1),
      c: new Color(),
    }),
    [],
  )
  // Teinté d'avance : la première gerbe n'a pas de matière à préparer.
  useLayoutEffect(() => {
    mesh.current?.setColorAt(0, work.c)
  }, [work])
  useFrame(({ camera }) => {
    const target = mesh.current
    if (!target) {
      return
    }
    const now = nowSec()
    const { m, at, q, turn, e, size, axis, c } = work
    let alive = 0
    let kept = 0
    for (const s of pool) {
      const age = now - s.at
      if (age > s.life) {
        continue
      }
      pool[kept++] = s
      if (age < 0) {
        continue
      }
      const u = age / s.life
      // Position exacte sous frottement : aucun état à intégrer.
      const run = (1 - Math.exp(-s.drag * age)) / s.drag
      at.set(
        s.x + s.vx * run,
        Math.max(0.16, s.y + s.vy * run + 0.5 * s.gravity * age * age),
        s.z + s.vz * run,
      )
      if (FLAT.has(shape)) {
        turn.setFromAxisAngle(axis, shape === 'plus' ? 0 : s.spin * age * 0.4)
        q.copy(camera.quaternion).multiply(turn)
      } else {
        q.setFromEuler(e.set(s.spin * age, s.spin * age * 0.7, s.spin))
      }
      size.setScalar(s.size * Math.min(1, u * 9) * (1 - u ** 3))
      target.setMatrixAt(alive, m.compose(at, q, size))
      const k = u * (s.tints.length - 1)
      const i = Math.min(s.tints.length - 1, Math.floor(k))
      const next = s.tints[Math.min(s.tints.length - 1, i + 1)]
      target.setColorAt(alive, c.copy(s.tints[i]).lerp(next, k - i))
      alive += 1
    }
    pool.length = kept
    target.count = alive
    target.visible = alive > 0
    target.instanceMatrix.needsUpdate = true
    if (target.instanceColor) {
      target.instanceColor.needsUpdate = true
    }
  })
  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, undefined, ROOM]}
      frustumCulled={false}
      visible={false}
    >
      <meshBasicMaterial fog={false} side={DoubleSide} />
    </instancedMesh>
  )
}
