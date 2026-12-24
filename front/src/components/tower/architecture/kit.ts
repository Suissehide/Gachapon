// Ce que les quatre tours ont en commun : l'escalier, les bannières, les
// nuages. Chaque tour apporte sa matière, ses fenêtres et son toit.
import type { BufferGeometry } from 'three'

import { type Actor, fade, fract } from '../../battle/grid/scenery/life.ts'
import {
  blob,
  drum,
  fuse,
  limb,
  type Paint,
} from '../../battle/grid/scenery/modeling.ts'
import { hash } from '../../battle/grid/scenery/noise.ts'
import { TAU } from '../../battle/grid/scenery/props/shared.ts'
import { cumulus } from '../../battle/grid/scenery/vapour.ts'
import { FIRST, RADIUS, STEP, SWING } from '../climbLayout.ts'

/** Hauteur d'un tronçon : deux étages, un palier de chaque côté. */
export const SPAN = STEP * 2

export type Spire = { geometry: BufferGeometry; height: number }

export type Architecture = {
  /** Le tronçon `k`, de 0 à `SPAN` au-dessus de son pied. */
  storey: (k: number) => BufferGeometry[]
  /** L'entrée, au ras du sol. */
  porch: () => BufferGeometry[]
  /** Le toit, posé en haut du dernier tronçon. */
  crown: () => BufferGeometry[]
  /** Une marche : le long de x, sa largeur le long de z. */
  tread: (i: number) => BufferGeometry[]
  rail: { post: Paint; hand: Paint }
  /** Ce qui porte un palier ; z vers le vide, la case posée en y = 0. */
  ledge: () => BufferGeometry[]
  /** La lanterne d'un palier, allumée une fois l'étage franchi. */
  lamp: (lit: boolean) => BufferGeometry[]
  /** Ce qui bouge le long de la tour, du pied au toit (à la hauteur `top`). */
  life: (top: number) => Actor[]
  /** Les hauteurs du lointain. */
  spire: (height: number, seed: number) => BufferGeometry[]
  /** Teintes des nuages, du ventre au dos. */
  cloud: Paint
}

/** Accroche des pièces au mur, à l'angle et à la hauteur voulus. */
export const mount = (
  parts: BufferGeometry[],
  angle: number,
  y: number,
  out = RADIUS,
): BufferGeometry[] => parts.map((g) => g.translate(0, y, out).rotateY(angle))

/**
 * Où accrocher les deux grandes pièces d'un tronçon : l'escalier y laisse un
 * vide, à gauche puis à droite.
 */
export const LEFT_BAY = { angle: -0.36, y: FIRST + 0.95 } as const
export const RIGHT_BAY = { angle: 0.36, y: FIRST - 0.8 } as const

/**
 * La pièce accrochée à droite du tronçon `k`, parmi quatre. Celle de gauche
 * suit `k` : le décalage évite que le même couple revienne.
 */
export const rightOf = (k: number) => (k + Math.floor(k / 4)) % 4

/**
 * Où se dressent les hauteurs du lointain : [travers, fond, hauteur]. À gauche,
 * la place est laissée à la pièce maîtresse du biome, vers [-5.5, 4.7].
 */
export const SPIRES = [
  [-9.3, 3.4, 8.5],
  [6.4, 5.4, 10.5],
  [-12, 6.6, 13.5],
  [9.8, 4, 6.5],
  [10.8, 8.2, 18],
  [-8.7, 9.6, 20.5],
  [6.3, 9.6, 26],
  [-12.4, 9.8, 28],
  [3.9, 10.6, 14.5],
  [-2.9, 11, 32.5],
] as const
export const SPIRE_FOOT = -0.9

const TREADS = 11
const STAIR = RADIUS + 0.52
/** Ce que la case d'un palier prend sur l'escalier. */
const CLEAR = 0.27

/** Une volée de marches, d'un palier au suivant ; `side` : d'où elle part. */
export const flight = (
  { tread, rail }: Architecture,
  side: 1 | -1,
): BufferGeometry => {
  const at = (t: number) => ({
    a: side * (SWING - CLEAR) * (1 - 2 * t),
    y: t * STEP,
  })
  const treads = Array.from({ length: TREADS }, (_, i) => {
    const { a, y } = at((i + 0.5) / TREADS)
    return tread(i).map((g) => g.translate(0, y, STAIR).rotateY(a))
  }).flat()
  const outer = STAIR + 0.36
  const hand = Array.from({ length: 7 }, (_, i) => {
    const { a, y } = at(0.02 + (i / 6) * 0.96)
    const dip = i % 2 ? -0.05 : 0
    return [Math.sin(a) * outer, y + 0.52 + dip, Math.cos(a) * outer] as const
  })
  /** Un point sous les marches, à cette distance de l'axe de la tour. */
  const under = (t: number, r: number) => {
    const { a, y } = at(t)
    return [Math.sin(a) * r, y - 0.09, Math.cos(a) * r] as const
  }
  return fuse([
    ...treads,
    // Les deux limons qui portent les marches.
    ...[STAIR - 0.3, STAIR + 0.3].map((r) =>
      limb(
        [0, 0.25, 0.5, 0.75, 1].map((t) => under(t, r)),
        0.045,
        0.045,
        rail.post,
      ),
    ),
    ...hand
      .filter((_, i) => i % 2 === 0)
      .flatMap(([x, y, z]) => [
        drum(0.028, 0.036, 0.56, 8, { ...rail.post, at: [x, y - 0.24, z] }),
        drum(0.052, 0.06, 0.05, 10, { ...rail.hand, at: [x, y - 0.44, z] }),
        drum(0.042, 0.042, 0.035, 10, { ...rail.hand, at: [x, y - 0.03, z] }),
        blob(0.048, 1, 0, { ...rail.hand, at: [x, y + 0.07, z] }, 2),
      ]),
    limb(hand, 0.024, 0.024, rail.hand),
  ])
}

/** Des nuages qui passent derrière la tour, à toutes les hauteurs. */
export const cloudBank = (top: number, p: Paint): Actor[] =>
  [0, 1, 2].map((kind) => ({
    id: `cloud-${kind}`,
    count: 6,
    puff: true,
    parts: [{ geometry: cumulus(kind * 4 + 3, p) }],
    pose: (i, t, out) => {
      const s = i * 3 + kind
      const wide = 34
      const u = fract(hash(s, 1) + (t * (0.12 + hash(s, 2) * 0.1)) / wide)
      out.x = (u - 0.5) * wide
      out.y = 6 + ((s + hash(s, 3) * 0.8) / 18) * (top + 1)
      out.z = -3.5 - hash(s, 4) * 6
      out.size = (0.8 + hash(s, 5) * 1.1) * fade(u, 0.05)
    },
  }))

/** Des poussières de lumière qui montent tout le long de la tour. */
export const motes = (top: number, p: Paint, size = 0.05): Actor => ({
  id: 'riser',
  count: 70,
  parts: [{ geometry: blob(size, 1, 0, p, 1) }],
  pose: (i, t, out) => {
    const lap = top + 6
    const y = (hash(i, 1) * lap + t * (0.35 + hash(i, 2) * 0.4)) % lap
    const a = hash(i, 3) * TAU + Math.sin(t * 0.3 + i) * 0.2
    const r = 3.4 + hash(i, 4) * 4.5
    out.x = Math.sin(a) * r
    out.z = Math.cos(a) * r * 0.6
    out.y = y
    out.size =
      (0.6 + hash(i, 5) * 0.9) *
      fade(y / lap, 0.06) *
      (0.75 + Math.sin(t * 3 + i * 2) * 0.25)
  },
})
