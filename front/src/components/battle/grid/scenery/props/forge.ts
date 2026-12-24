// Braise : la grande forge. De la brique, du fer noir et de l'or en fusion ;
// un marteau-pilon y bat sans fin au pied du haut fourneau.
import {
  type BufferGeometry,
  LatheGeometry,
  TorusGeometry,
  Vector2,
} from 'three'

import { crag, hewn, plank } from '../carving.ts'
import {
  blade,
  blob,
  box,
  cone,
  drum,
  isFine,
  limb,
  type Paint,
  paint,
  rock,
} from '../modeling.ts'
import { hash } from '../noise.ts'
import type { At } from './blockers/parts.ts'
import { plume } from './plume.ts'
import {
  arch,
  model,
  type PropModel,
  type PropSet,
  pebbles,
  ring,
  TAU,
} from './shared.ts'

export const BRICK = { color: '#8f3f2c', top: '#d9845a' }
export const IRON = { color: '#2f323d', top: '#8a93a6', skin: 'metal' as const }
export const BRASS = {
  color: '#a8632a',
  top: '#f6c565',
  skin: 'metal' as const,
}
export const COAL = { color: '#1f1e26', top: '#55525f', skin: 'stone' as const }
export const MOLTEN = { color: '#ff7a14', top: '#ffcf4a', glow: 0.6 }
export const TIMBER = {
  color: '#5a3b28',
  top: '#a97548',
  skin: 'wood' as const,
}

export const hoop = (r: number, w: number, at: At, p: Paint, turn?: At) =>
  paint(new TorusGeometry(r, w, 8, isFine() ? 36 : 14), { ...p, at, turn })

/** Un cerclage de fer à plat, ses rivets. */
export const strap = (r: number, y: number, p: Paint = IRON) => [
  drum(r, r, 0.1, 28, { ...p, at: [0, y, 0] }),
  ...ring(isFine() ? 12 : 5, r).map(([x, z]) =>
    blob(0.026, 1, 0, { ...BRASS, at: [x, y, z] }, 1),
  ),
]

/** Cosinus au-delà duquel un pan de mur est caché derrière la tour. */
export const BACK = -0.45

/** Un mur rond, d'une teinte égale : la brique y est dessinée. */
export const brickRound = (
  r: (y: number) => number,
  h: number,
  from = 0,
): BufferGeometry => {
  const steps = isFine() ? 14 : 5
  const profile = Array.from({ length: steps + 1 }, (_, i) => {
    const y = (i / steps) * h
    return new Vector2(r(y), y)
  })
  return paint(new LatheGeometry(profile, isFine() ? 48 : 18), {
    color: '#cc7f5e',
    skin: 'brick',
    at: [0, from, 0],
  })
}

type Flue = {
  /** Rayon du conduit, et du rebord qui le coiffe. */
  r: number
  lip: number
  /** Dessus du rebord, et son épaisseur. */
  y: number
  tall: number
  /** Du rebord au lit de braises. */
  depth: number
  p?: Paint
}

/** Une bouche de cheminée : un rebord, un conduit creux, des braises au fond. */
export const flue = ({ r, lip, y, tall, depth, p = IRON }: Flue) => {
  const sides = isFine() ? 44 : 20
  /** Une bande tournée ; du bas vers le haut, elle regarde dehors. */
  const band = (from: Vector2, to: Vector2, tint: Paint) =>
    paint(
      new LatheGeometry([from, from.clone().lerp(to, 0.5), to], sides),
      tint,
    )
  const bed = r * 0.9
  const coals = Math.round((isFine() ? 13 : 8) + r * (isFine() ? 13 : 5))
  const size = 0.1 * r + 0.045
  return [
    band(new Vector2(lip * 0.93, y - tall), new Vector2(lip, y - 0.03), p),
    band(new Vector2(lip, y - 0.03), new Vector2(lip - 0.04, y), p),
    band(new Vector2(lip - 0.04, y), new Vector2(r, y), {
      ...p,
      color: p.top ?? p.color,
    }),
    // Le conduit : noir de suie en haut, rougi par le feu en bas.
    band(new Vector2(r, y), new Vector2(r * 0.97, y - depth * 0.45), {
      color: '#4a2019',
      top: '#241a1d',
    }),
    band(
      new Vector2(r * 0.97, y - depth * 0.45),
      new Vector2(bed, y - depth - 0.05),
      { color: '#e0521c', top: '#4a2019', glow: 0.25 },
    ),
    drum(bed, bed, 0.04, sides, {
      color: '#c23a12',
      glow: 0.45,
      at: [0, y - depth, 0],
    }),
    // Les charbons, serrés ; un sur trois est encore ardent.
    ...Array.from({ length: coals }, (_, i) => {
      const a = i * 2.39996
      const far = Math.sqrt((i + 0.5) / coals) * (bed - size * 0.6)
      return blob(
        size * (0.8 + hash(i, 3) * 0.55),
        i,
        0.16,
        {
          ...(i % 3 === 1 ? MOLTEN : { color: '#1f1a20', top: '#4d4048' }),
          at: [Math.sin(a) * far, y - depth + size * 0.35, Math.cos(a) * far],
          size: [1.15, 0.75, 1],
        },
        2,
      )
    }),
  ]
}

/** Une roue dentée, à plat : couronne, dents, rayons, moyeu. */
export const gear = (r: number, thick: number, p: Paint): BufferGeometry[] => {
  const teeth = Math.round(r * 14 + 4)
  return [
    paint(new TorusGeometry(r * 0.82, thick * 0.62, 6, isFine() ? 40 : 14), {
      ...p,
      turn: [Math.PI / 2, 0, 0],
      size: [1, 1, 1],
    }),
    ...ring(teeth, r).map(([x, z, a]) =>
      box(r * 0.2, thick, (r * 3) / teeth, {
        ...p,
        at: [x, 0, z],
        turn: [0, -a, 0],
      }),
    ),
    ...ring(5, r * 0.42).map(([x, z, a]) =>
      box(r * 0.8, thick * 0.7, r * 0.16, {
        ...p,
        at: [x, 0, z],
        turn: [0, -a, 0],
      }),
    ),
    drum(r * 0.24, r * 0.24, thick * 1.5, 18, { ...p }),
    drum(r * 0.12, r * 0.12, thick * 1.8, 12, { ...BRASS }),
  ]
}

/** Une enclume : la table, la bigorne, la taille creusée, le pied. */
export const anvil = (k: number): BufferGeometry[] => [
  box(0.62 * k, 0.17 * k, 0.32 * k, { ...IRON, at: [0, 0.47 * k, 0] }),
  cone(0.13 * k, 0.4 * k, 14, {
    ...IRON,
    at: [-0.49 * k, 0.48 * k, 0],
    turn: [0, 0, Math.PI / 2],
  }),
  box(0.17 * k, 0.1 * k, 0.26 * k, { ...IRON, at: [0.37 * k, 0.5 * k, 0] }),
  drum(0.16 * k, 0.21 * k, 0.24 * k, 4, {
    ...IRON,
    flat: true,
    at: [0, 0.27 * k, 0],
    turn: [0, Math.PI / 4, 0],
  }),
  box(0.52 * k, 0.15 * k, 0.4 * k, { ...IRON, at: [0, 0.08 * k, 0] }),
]

/** Une chaîne tendue vers le bas : des maillons tournés d'un quart. */
export const chain = ([x, y, z]: At, long: number, k = 1): BufferGeometry[] => {
  const step = 0.1 * k
  return Array.from({ length: Math.round(long / step) }, (_, i) =>
    paint(new TorusGeometry(0.05 * k, 0.016 * k, 5, isFine() ? 10 : 5), {
      ...IRON,
      at: [x, y - (i + 0.5) * step, z],
      turn: [0, (i % 2) * (Math.PI / 2), 0],
      size: [0.8, 1.25, 1],
    }),
  )
}

const chimney = (h: number): PropModel =>
  model(h + 0.5, [
    brickRound((y) => 0.44 - (y / h) * 0.12, h),
    ...strap(0.44, 0.75),
    ...strap(0.36, h * 0.72),
    ...flue({ r: 0.3, lip: 0.45, y: h + 0.18, tall: 0.24, depth: 0.32 }),
    ...ring(5, 0.55, 0.6).map(([x, z], i) =>
      rock(0.12 + (i % 2) * 0.05, i, { ...COAL, at: [x, 0, z] }),
    ),
  ])

/** Une potence de coulée : le creuset pend, plein à ras bord. */
const pouringCrane = (): PropModel =>
  model(2.3, [
    hewn(0.62, 0.2, 0.62, 3, { ...COAL, at: [0, 0.04, 0] }),
    plank(0.19, 2.1, 0.19, 2, { ...TIMBER, at: [0, 1.1, 0] }),
    plank(1.25, 0.16, 0.16, 5, { ...TIMBER, at: [0.42, 2.05, 0] }),
    plank(0.1, 0.85, 0.1, 7, {
      ...TIMBER,
      at: [0.28, 1.72, 0],
      turn: [0, 0, -0.78],
    }),
    ...[0.6, 1.5].map((y) => box(0.24, 0.07, 0.24, { ...IRON, at: [0, y, 0] })),
    ...chain([0.86, 1.98, 0], 0.68),
    hoop(0.23, 0.022, [0.86, 1.2, 0], IRON, [0, 0, 0]),
    drum(0.25, 0.16, 0.34, 20, { ...IRON, at: [0.86, 1.02, 0] }),
    drum(0.28, 0.28, 0.07, 20, { ...BRASS, at: [0.86, 1.18, 0] }),
    blob(0.23, 1, 0, { ...MOLTEN, at: [0.86, 1.19, 0], size: [1, 0.25, 1] }, 3),
    limb(
      [
        [1.08, 1.18, 0],
        [1.12, 0.98, 0.02],
        [1.1, 0.8, 0.02],
      ],
      0.035,
      0.012,
      MOLTEN,
    ),
  ])

const plantedGear = (): PropModel =>
  model(1.7, [
    ...gear(0.82, 0.17, IRON).map((g) =>
      g
        .rotateX(Math.PI / 2 - 0.16)
        .rotateZ(0.12)
        .translate(0, 0.62, 0),
    ),
    ...gear(0.4, 0.13, BRASS).map((g) =>
      g.rotateX(Math.PI / 2 - 0.5).translate(0.72, 0.22, 0.32),
    ),
    ...ring(6, 0.5).map(([x, z], i) =>
      rock(0.1 + (i % 3) * 0.04, i + 3, { ...COAL, at: [x, 0, z * 0.6] }),
    ),
  ])

/** Un coude de laiton : brides boulonnées, volant, jet de vapeur éteint. */
const pipework = (): PropModel =>
  model(1.5, [
    limb(
      [
        [-0.5, -0.1, 0],
        [-0.5, 0.75, 0],
        [-0.34, 1.12, 0],
        [0.05, 1.2, 0],
        [0.42, 1.1, 0],
        [0.56, 0.72, 0],
        [0.56, -0.1, 0],
      ],
      0.15,
      0.15,
      BRASS,
    ),
    ...[-0.5, 0.56].flatMap((x) => [
      drum(0.23, 0.23, 0.08, 20, { ...IRON, at: [x, 0.42, 0] }),
      drum(0.26, 0.3, 0.12, 20, { ...IRON, at: [x, 0.02, 0] }),
      ...ring(6, 0.19).map(([dx, dz]) =>
        blob(0.025, 1, 0, { ...BRASS, at: [x + dx, 0.47, dz] }, 1),
      ),
    ]),
    drum(0.035, 0.035, 0.26, 10, { ...IRON, at: [0.04, 1.42, 0] }),
    hoop(0.19, 0.03, [0.04, 1.55, 0], { color: '#a8322a', top: '#f0705a' }, [
      Math.PI / 2 - 0.25,
      0,
      0,
    ]),
    // Le cadran de pression, tourné vers la caméra.
    drum(0.15, 0.15, 0.07, 20, {
      color: '#fff4dc',
      at: [0.02, 1.16, 0.17],
      turn: [Math.PI / 2, 0, 0],
    }),
    hoop(0.15, 0.025, [0.02, 1.16, 0.2], IRON),
    box(0.02, 0.12, 0.02, {
      color: '#c8362a',
      at: [0.045, 1.18, 0.215],
      turn: [0, 0, -0.5],
    }),
  ])

/** Une armure sur son râtelier, un écu et une hache contre le montant. */
const armourStand = (): PropModel => ({
  ...model(1.75, [
    ...[-0.35, 0.35].map((x) =>
      plank(0.1, 1.3, 0.1, 3, { ...TIMBER, at: [x, 0.6, -0.12] }),
    ),
    plank(1, 0.1, 0.1, 5, { ...TIMBER, at: [0, 1.12, -0.12] }),
    plank(0.95, 0.09, 0.34, 6, { ...TIMBER, at: [0, 0.02, -0.02] }),
    // Le plastron, les épaulières, le heaume.
    blob(0.27, 1, 0, { ...IRON, at: [0, 0.86, 0], size: [1, 1.15, 0.72] }, 5),
    drum(0.2, 0.27, 0.2, 18, {
      ...IRON,
      at: [0, 0.55, 0],
      size: [1, 1, 0.75],
    }),
    drum(0.215, 0.215, 0.06, 18, {
      ...BRASS,
      at: [0, 0.66, 0],
      size: [1.02, 1, 0.78],
    }),
    ...[-1, 1].map((s) =>
      blob(
        0.15,
        1,
        0,
        { ...BRASS, at: [s * 0.31, 1.05, 0], size: [1.1, 0.75, 1] },
        3,
      ),
    ),
    blob(0.16, 1, 0, { ...IRON, at: [0, 1.36, 0], size: [0.9, 1.1, 1] }, 4),
    box(0.2, 0.035, 0.06, { ...COAL, at: [0, 1.36, 0.14] }),
    blade([0, 1.5, -0.04], [0, 1.72, -0.24], 0.12, {
      color: '#c8362a',
      top: '#ff8a5a',
    }),
    ...[
      drum(0.26, 0.26, 0.05, 24, { color: '#a8322a', top: '#d9584a' }),
      paint(new TorusGeometry(0.26, 0.03, 8, isFine() ? 28 : 12), {
        ...BRASS,
        turn: [Math.PI / 2, 0, 0],
      }),
      blob(0.075, 1, 0, { ...BRASS, at: [0, 0.04, 0] }, 2),
    ].map((g) => g.rotateX(1.25).translate(-0.5, 0.26, 0.26)),
    ...[
      drum(0.024, 0.028, 1.05, 8, { ...TIMBER, at: [0, 0.5, 0] }),
      blade([0, 0.96, 0], [0.3, 0.96, 0], 0.05, { color: '#d5deea' }),
      box(0.2, 0.26, 0.03, { ...IRON, at: [0.13, 0.94, 0] }),
    ].map((g) => g.rotateZ(-0.24).translate(0.42, 0, 0.16)),
  ]),
  faces: true,
})

/** Une passerelle de fer rivetée, en travers de la coulée. */
const footbridge = (): PropModel => {
  const hump = (x: number) => 0.42 * (1 - (x / 1.6) ** 2)
  return model(1.1, [
    ...Array.from({ length: 13 }, (_, i) => {
      const x = (i - 6) * 0.246
      return box(0.2, 0.07, 1, {
        ...IRON,
        top: i % 3 ? IRON.top : '#a5aec0',
        at: [x, hump(x) + 0.08, 0],
        turn: [0, 0, -0.33 * x],
      })
    }),
    ...[-0.48, 0.48].flatMap((z) => [
      ...[0, 0.5].map((up) =>
        limb(
          [-1.6, -0.8, 0, 0.8, 1.6].map((x) => [x, hump(x) + up, z] as const),
          up ? 0.035 : 0.07,
          up ? 0.035 : 0.07,
          up ? BRASS : IRON,
        ),
      ),
      ...[-1.5, -0.75, 0, 0.75, 1.5].map((x) =>
        drum(0.03, 0.03, 0.54, 8, { ...IRON, at: [x, hump(x) + 0.27, z] }),
      ),
    ]),
  ])
}

const ingots = (): PropModel =>
  model(0.6, [
    ...[
      [-0.24, 0.07, 0],
      [0.02, 0.07, 0.02],
      [0.28, 0.07, -0.01],
      [-0.1, 0.21, 0.01],
      [0.15, 0.21, 0],
      [0.03, 0.35, 0],
    ].map(([x, y, z], i) =>
      drum(0.1, 0.15, 0.13, 4, {
        ...(i === 5 ? MOLTEN : BRASS),
        flat: true,
        size: [1, 1, 2.6],
        at: [x, y, z],
        turn: [0, Math.PI / 4, 0],
      }).rotateY(0),
    ),
    box(0.95, 0.05, 0.72, { ...TIMBER, at: [0.02, -0.02, 0] }),
  ])

const coalHeap = (): PropModel =>
  model(0.55, [
    ...Array.from({ length: isFine() ? 22 : 9 }, (_, i) => {
      const a = i * 2.39996
      const r = 0.46 * Math.sqrt(i / 22)
      return rock(0.13 + hash(i, 2) * 0.05, i, {
        ...(i % 6 === 2 ? { ...MOLTEN, color: '#e2542a' } : COAL),
        at: [Math.cos(a) * r, 0.36 - r * 0.75, Math.sin(a) * r],
      })
    }),
    // La pelle, plantée dans le tas.
    limb(
      [
        [0.18, 0.3, 0.1],
        [0.42, 0.62, 0.2],
        [0.62, 0.9, 0.28],
      ],
      0.026,
      0.024,
      TIMBER,
    ),
  ])

/** Un tonneau de trempe, hérissé de lames. */
const quenchBarrel = (): PropModel =>
  model(1, [
    drum(0.25, 0.22, 0.5, 20, { ...TIMBER, at: [0, 0.24, 0] }),
    ...[0.1, 0.38].map((y) =>
      drum(0.255, 0.25, 0.05, 20, { ...IRON, at: [0, y, 0] }),
    ),
    drum(0.215, 0.215, 0.02, 20, { color: '#3f7f96', at: [0, 0.49, 0] }),
    ...ring(4, 0.11, 0.5).flatMap(([x, z], i) => [
      blade([x, 0.42, z], [x * 2.1, 0.98 + i * 0.03, z * 2.1], 0.075, {
        color: '#8d99ab',
        top: '#eef4fb',
      }),
      blade([x + 0.012, 0.42, z], [x * 2.1, 0.98 + i * 0.03, z * 2.1], 0.05, {
        color: i % 2 ? '#ffb04a' : '#b9c4d2',
        tone: 1.05,
      }),
    ]),
  ])

/** Une brouette de charbon, ses brancards vers l'arrière. */
export const coalBarrow = (): BufferGeometry[] => [
  drum(0.42, 0.26, 0.3, 4, {
    ...TIMBER,
    flat: true,
    at: [0, 0.4, 0],
    turn: [0, Math.PI / 4, 0],
    size: [1.15, 1, 0.8],
  }),
  ...[0.3, 0.52].map((y, i) =>
    box(0.52 + i * 0.16, 0.045, 0.38 + i * 0.11, { ...IRON, at: [0, y, 0] }),
  ),
  ...ring(9, 0.19).map(([x, z], i) =>
    rock(0.12 + (i % 3) * 0.025, i + 2, {
      ...(i % 4 === 1 ? MOLTEN : COAL),
      at: [x * 1.25, 0.56 + (i % 2) * 0.05, z * 0.75],
    }),
  ),
  rock(0.17, 5, { ...COAL, at: [0, 0.66, 0] }),
  ...[-1, 1].flatMap((s) => [
    limb(
      [
        [0.52, 0.17, s * 0.07],
        [0, 0.24, s * 0.2],
        [-0.78, 0.42, s * 0.24],
      ],
      0.032,
      0.028,
      TIMBER,
    ),
    drum(0.024, 0.024, 0.3, 8, { ...IRON, at: [-0.28, 0.12, s * 0.21] }),
  ]),
  hoop(0.16, 0.034, [0.52, 0.16, 0], IRON),
  ...[0, 1, 2].map((i) =>
    box(0.3, 0.03, 0.03, {
      ...TIMBER,
      at: [0.52, 0.16, 0],
      turn: [0, 0, (i * Math.PI) / 3],
    }),
  ),
]

/** Une niche de feu dans un mur rond : l'ogive, son cadre, ses barreaux. */
export const firebox = (w: number, h: number): BufferGeometry[] => [
  arch(w * 1.34, h * 1.2, 0.14, { color: '#5d2a26', top: '#a9593f' }),
  arch(w, h, 0.18, { ...MOLTEN, color: '#ff6a1c' }).translate(0, 0.02, 0.02),
  ...[-0.27, 0, 0.27].map((x) =>
    drum(0.022, 0.022, h * 0.86, 8, {
      ...IRON,
      at: [x * w, h * 0.43, 0.13],
    }),
  ),
  box(w * 1.06, 0.045, 0.05, { ...IRON, at: [0, h * 0.4, 0.13] }),
  box(w * 1.5, 0.12, 0.34, { ...IRON, at: [0, 0.01, 0.08] }),
]

const FURNACE = 3.3
/** Le ventre du haut fourneau : large à la base, resserré au gueulard. */
const belly = (y: number) =>
  1.42 - 0.5 * (y / FURNACE) ** 1.5 + Math.sin((y / FURNACE) * Math.PI) * 0.16

const blastFurnace = (): PropModel => {
  const HAMMER: At = [2.05, 0, 0.75]
  return model(
    5,
    [
      drum(1.85, 1.95, 0.28, 32, { ...COAL, at: [0, 0.02, 0] }),
      brickRound((y) => belly(y) + 0.03, FURNACE, 0.14),
      ...[0.42, 1.55, 2.5].flatMap((y) => strap(belly(y) + 0.06, y)),
      ...firebox(0.86, 1.08).map((g) => g.translate(0, 0.2, belly(0.5) + 0.02)),
      ...[-1, 1].flatMap((s) =>
        firebox(0.36, 0.5).map((g) =>
          g.translate(0, 1.72, belly(1.9) + 0.02).rotateY(s * 0.72),
        ),
      ),
      // Le gueulard, creux, et sa couronne de fer.
      ...flue({
        r: 0.86,
        lip: 1.12,
        y: FURNACE + 0.46,
        tall: 0.42,
        depth: 0.8,
      }),
      ...ring(10, 1.05).map(([x, z, a]) =>
        box(0.2, 0.28, 0.24, {
          ...IRON,
          at: [x, FURNACE + 0.56, z],
          turn: [0, -a, 0],
        }),
      ),
      // La coulée : une rigole pavée part du creuset vers l'avant.
      ...[0, 1, 2, 3].flatMap((i) => [
        box(0.36, 0.1, 0.42, { ...MOLTEN, at: [0, 0.16, 1.72 + i * 0.4] }),
        ...[-1, 1].map((s) =>
          hewn(0.16, 0.26, 0.38, i * 2 + s + 3, {
            ...COAL,
            at: [s * 0.27, 0.16, 1.74 + i * 0.4],
          }),
        ),
      ]),
      // La tuyauterie de laiton.
      ...[-1, 1].flatMap((s) => [
        limb(
          [
            [s * 1.35, 0.1, -0.5],
            [s * 1.75, 0.6, -0.45],
            [s * 1.72, 1.6, -0.4],
            [s * 1.4, 2.4, -0.3],
            [s * 0.9, 2.75, -0.1],
          ],
          0.12,
          0.12,
          BRASS,
        ),
        hoop(0.14, 0.035, [s * 1.73, 1.1, -0.42], IRON, [Math.PI / 2, 0, 0]),
      ]),
      ...gear(0.5, 0.13, BRASS).map((g) =>
        g.rotateX(Math.PI / 2).translate(-1.02, 1.05, 1.2),
      ),
      // Le bâti du marteau-pilon.
      ...[
        hewn(0.95, 0.3, 0.85, 4, { ...COAL, at: [0, 0.12, 0] }),
        ...[-0.4, 0.4].map((x) =>
          box(0.14, 2.3, 0.18, { ...IRON, at: [x, 1.4, 0] }),
        ),
        box(1.12, 0.24, 0.34, { ...IRON, at: [0, 2.6, 0] }),
        drum(0.2, 0.2, 0.55, 18, { ...BRASS, at: [0, 2.9, 0] }),
        ...anvil(0.8).map((g) => g.translate(0, 0.24, 0)),
        box(0.36, 0.06, 0.13, { ...MOLTEN, at: [0, 0.71, 0] }),
      ].map((g) => g.translate(...HAMMER)),
    ],
    false,
    [
      {
        id: 'hammer',
        count: 1,
        parts: [
          {
            geometry: paint(box(0.56, 0.42, 0.44, IRON), {
              ...IRON,
              at: [0, 0.21, 0],
            }),
          },
        ],
        pose: (_, t, out) => {
          // Il monte lentement, puis tombe d'un coup.
          const u = (t / BLOW) % 1
          const lift = u < 0.72 ? Math.sin((u / 0.72) * (Math.PI / 2)) : 0
          const drop = u >= 0.72 ? Math.max(0, 1 - ((u - 0.72) / 0.09) ** 2) : 0
          out.x = HAMMER[0]
          out.z = HAMMER[2]
          out.y = 0.74 + Math.max(lift, drop) * 1.2
        },
      },
      {
        id: 'spark',
        count: 18,
        parts: [{ geometry: rock(0.045, 2, { ...MOLTEN, glow: 1 }) }],
        pose: (i, t, out) => {
          const u = ((t / BLOW + 0.19) % 1) * 2.4
          const a = hash(i, 1) * TAU
          const far = u * (0.5 + hash(i, 2) * 0.9)
          out.x = HAMMER[0] + Math.cos(a) * far
          out.z = HAMMER[2] + Math.sin(a) * far
          out.y = 0.75 + u * (1.4 + hash(i, 3) * 1.5) - u * u * 2.9
          out.size = u < 1 ? 1.3 * (1 - u) : 0
        },
      },
      plume('forge-smoke', 9, [0, FURNACE + 0.6, 0], {
        seed: 5,
        paint: { color: '#8a6a68', top: '#f3dfd2', glow: 0.1 },
        rise: 2.4,
        drift: [2.6, 0.6],
        size: 0.8,
        speed: 0.07,
      }),
    ],
  )
}
/** Durée d'un coup de marteau. */
const BLOW = 2.3

export const forge = (): PropSet => ({
  tall: [
    chimney(1.7),
    pouringCrane(),
    plantedGear(),
    pipework(),
    armourStand(),
  ],
  low: [
    ingots(),
    coalHeap(),
    quenchBarrel(),
    model(0.8, coalBarrow()),
    model(0.6, [
      crag(0.36, 4, {
        ...COAL,
        cracks: 3,
        seam: { color: '#ffa03c', glow: 0.8 },
        at: [0, 0.14, 0],
      }),
      rock(0.18, 6, { ...COAL, at: [0.4, 0.02, 0.16] }),
    ]),
  ],
  cover: [
    pebbles('#2b2a33', '#726d7a'),
    model(0.1, [rock(0.07, 2, { ...MOLTEN, at: [0, 0.02, 0] })]),
    model(
      0.12,
      gear(0.13, 0.05, BRASS).map((g) => g.translate(0, 0.03, 0)),
    ),
  ],
  bridge: footbridge(),
  landmark: blastFurnace(),
})
