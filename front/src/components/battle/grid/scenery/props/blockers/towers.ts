// Obstacles des quatre tours : forge, port, canopée et vallée des colosses.
import { type BufferGeometry, CylinderGeometry, TorusGeometry } from 'three'

import { barkAt, bole, crag, hewn, plank } from '../../carving.ts'
import { blade, blob, box, cone, drum, limb, paint } from '../../modeling.ts'
import { hash } from '../../noise.ts'
import { AMBER, bigLeaf, drop, GIANT, LEAF, THATCH } from '../canopy.ts'
import {
  anvil,
  BRICK,
  brickRound,
  COAL,
  chain,
  BRASS as FORGE_BRASS,
  firebox,
  flue,
  gear,
  IRON,
  MOLTEN,
  strap,
  TIMBER,
} from '../forge.ts'
import {
  BRASS,
  CORAL,
  coil,
  lens,
  SLATE,
  splinter,
  torus,
  WHITEWASH,
} from '../harbor.ts'
import { EARTH, glyph, TITAN } from '../monolith.ts'
import { model, ring, TAU } from '../shared.ts'
import {
  type At,
  facing,
  fern,
  moss,
  mushroom,
  rubble,
  tuft,
  vine,
} from './parts.ts'

// ── Forge ────────────────────────────────────────────────────────────────────

/** Une enclume sur son billot, une lame géante encore rouge plantée dedans. */
export const hornedAnvil = () =>
  facing(
    model(2.1, [
      hewn(1.05, 0.3, 0.86, 3, { ...COAL, at: [0, 0.26, 0] }),
      drum(0.4, 0.46, 0.34, 20, { ...TIMBER, at: [0, 0.54, 0] }),
      ...[0.45, 0.63].map((y) =>
        drum(0.43, 0.43, 0.05, 20, { ...IRON, at: [0, y, 0] }),
      ),
      ...anvil(1.35).map((g) => g.translate(0.04, 0.68, 0)),
      // La lame : deux tranchants, une gorge incandescente.
      ...[
        ...[-1, 1].map((s) =>
          blade([s * 0.055, 0, 0], [s * 0.02, 1.06, 0], 0.02, {
            color: '#ffe9a0',
          }),
        ),
        box(0.25, 0.86, 0.05, {
          color: '#ff8a24',
          top: '#c9d3e0',
          glow: 0.35,
          at: [0, 0.43, 0],
        }),
        box(0.08, 0.72, 0.065, {
          color: '#ffe48a',
          top: '#ff9a3a',
          glow: 0.9,
          at: [0, 0.38, 0],
        }),
        box(0.52, 0.08, 0.13, { ...FORGE_BRASS, at: [0, 0.88, 0] }),
        ...[-1, 1].map((s) =>
          blob(0.065, 1, 0, { ...FORGE_BRASS, at: [s * 0.28, 0.88, 0] }, 3),
        ),
        drum(0.045, 0.045, 0.3, 12, {
          color: '#6b2f2a',
          top: '#b0564a',
          at: [0, 1.06, 0],
        }),
        blob(0.075, 1, 0, { ...FORGE_BRASS, at: [0, 1.25, 0] }, 3),
        blob(0.042, 1, 0, { ...MOLTEN, at: [0, 1.25, 0.055] }, 2),
      ].map((g) => g.rotateZ(-0.13).translate(0.02, 1.32, 0)),
      // Le marteau et les pinces, posés contre le billot.
      ...[
        drum(0.035, 0.04, 0.78, 10, { ...TIMBER, at: [0, 0.4, 0] }),
        box(0.34, 0.18, 0.18, { ...IRON, at: [0, 0.8, 0] }),
        box(0.04, 0.2, 0.2, { ...FORGE_BRASS, at: [0.13, 0.8, 0] }),
      ].map((g) => g.rotateZ(0.36).rotateY(0.3).translate(0.66, 0.16, 0.34)),
      ...chain([-0.42, 0.95, 0.27], 0.5, 1.1),
      ...gear(0.24, 0.07, FORGE_BRASS).map((g) =>
        g.rotateX(1.2).translate(-0.56, 0.36, 0.5),
      ),
      ...rubble(COAL, 9, 0.7),
      ...[
        [0.36, 0.56],
        [-0.14, 0.66],
      ].map(([x, z], i) =>
        crag(0.08, i + 3, { ...MOLTEN, cracks: 0, at: [x, 0.17, z] }),
      ),
    ]),
  )

/** Un foyer de briques, sa hotte et son tuyau ; le soufflet au flanc. */
export const smithHearth = () => {
  const r = (y: number) => (y < 0.85 ? 0.6 : 0.6 - (y - 0.85) * 0.42)
  return facing(
    model(2.15, [
      hewn(1.4, 0.16, 1.2, 6, { ...COAL, at: [0, 0.2, 0] }),
      brickRound((y) => r(y) + 0.02, 1.36, 0.24),
      ...strap(0.64, 0.98),
      ...firebox(0.52, 0.56).map((g) => g.translate(0, 0.34, 0.58)),
      drum(0.27, 0.33, 0.12, 20, { ...IRON, at: [0, 1.64, 0] }),
      // Le tuyau, ouvert en haut.
      paint(new CylinderGeometry(0.2, 0.2, 0.46, 24, 1, true), {
        ...FORGE_BRASS,
        at: [0, 1.88, 0],
      }),
      ...flue({ r: 0.19, lip: 0.29, y: 2.17, tall: 0.12, depth: 0.2 }),
      // Le soufflet : des plis de cuir entre deux planches.
      ...[
        ...[0, 1, 2, 3].map((i) =>
          drum(0.24 - i * 0.012, 0.24 - i * 0.012, 0.06, 18, {
            color: i % 2 ? '#5a2f24' : '#8f4f38',
            top: i % 2 ? '#7a4334' : '#c47a58',
            at: [0, i * 0.075, 0],
          }),
        ),
        plank(0.52, 0.045, 0.42, 3, { ...TIMBER, at: [0, 0.31, 0] }),
        plank(0.52, 0.045, 0.42, 5, { ...TIMBER, at: [0, -0.06, 0] }),
        limb(
          [
            [-0.2, 0.12, 0],
            [-0.36, 0.08, 0],
            [-0.5, 0.08, 0.02],
          ],
          0.05,
          0.035,
          FORGE_BRASS,
        ),
      ].map((g) => g.rotateZ(-0.16).translate(0.86, 0.36, 0.14)),
      // Des outils pendus à la ceinture de fer.
      ...[-0.75, -0.95, -1.15].flatMap((a, i) =>
        [
          drum(0.018, 0.018, 0.42, 6, { ...IRON, at: [0, -0.2, 0] }),
          i === 1
            ? torus(0.06, 0.018, { ...IRON, at: [0, -0.46, 0] })
            : box(0.13, 0.08, 0.06, { ...IRON, at: [0, -0.44, 0] }),
        ].map((g) => g.translate(0, 0.96, 0.68).rotateY(a)),
      ),
      ...rubble({ ...BRICK }, 6, 0.74),
      ...rubble(COAL, 5, 0.66),
    ]),
  )
}

// ── Port ─────────────────────────────────────────────────────────────────────

/** Une bouée à cloche, échouée sur son rocher. */
export const bellBuoy = () =>
  model(2.15, [
    crag(0.5, 5, { ...SLATE, at: [-0.22, 0.2, 0.1], size: [1.2, 0.6, 1] }),
    crag(0.32, 8, { ...SLATE, at: [0.48, 0.2, -0.14] }),
    ...[
      drum(0.52, 0.4, 0.34, 32, { ...CORAL, at: [0, 0, 0] }),
      drum(0.53, 0.53, 0.09, 32, { ...WHITEWASH, at: [0, 0.03, 0] }),
      drum(0.4, 0.52, 0.12, 32, { ...CORAL, at: [0, 0.22, 0] }),
      torus(0.5, 0.05, {
        ...SLATE,
        at: [0, 0.16, 0],
        turn: [Math.PI / 2, 0, 0],
      }),
      // La cage, la cloche dedans, le fanal au sommet.
      ...ring(4, 1, 0.7).flatMap(([x, z]) => [
        limb(
          [
            [x * 0.36, 0.26, z * 0.36],
            [x * 0.25, 0.75, z * 0.25],
            [x * 0.13, 1.2, z * 0.13],
          ],
          0.034,
          0.028,
          CORAL,
        ),
      ]),
      ...[0.52, 0.94].map((y, i) =>
        torus(0.31 - i * 0.11, 0.02, {
          ...WHITEWASH,
          at: [0, y, 0],
          turn: [Math.PI / 2, 0, 0],
        }),
      ),
      bole(
        [
          [0, 0.5, 0],
          [0, 0.68, 0],
          [0, 0.88, 0],
        ],
        {
          sides: 32,
          rings: 16,
          radius: (t) => 0.23 - 0.13 * Math.sqrt(t) + (1 - t) ** 6 * 0.03,
        },
        BRASS,
      ),
      blob(0.05, 1, 0, { ...BRASS, at: [0.02, 0.48, 0.02] }, 2),
      drum(0.18, 0.15, 0.07, 20, { ...WHITEWASH, at: [0, 1.22, 0] }),
      drum(0.1, 0.1, 0.2, 16, {
        color: '#ff8a3a',
        top: '#fff0b0',
        glow: 0.9,
        at: [0, 1.35, 0],
      }),
      ...ring(5, 0.115).map(([x, z]) =>
        drum(0.01, 0.01, 0.21, 5, { ...SLATE, at: [x, 1.35, z] }),
      ),
      cone(0.16, 0.14, 20, { ...CORAL, at: [0, 1.52, 0] }),
    ].map((g) => g.rotateZ(0.14).rotateX(0.07).translate(0.04, 0.58, 0)),
    // Des algues et des moules accrochées, l'amarre qui traîne.
    ...ring(9, 0.47, 0.2).map(([x, z], i) =>
      blade([x, 0.5, z], [x * 1.18, 0.2 + hash(i, 2) * 0.14, z * 1.18], 0.09, {
        color: '#2f7a55',
        top: '#8fd08a',
      }),
    ),
    ...Array.from({ length: 14 }, (_, i) =>
      blob(
        0.035 + hash(i, 1) * 0.02,
        1,
        0,
        {
          color: '#26344a',
          top: '#7f93b4',
          at: [
            -0.62 + hash(i, 3) * 0.6,
            0.3 + hash(i, 4) * 0.16,
            0.36 + hash(i, 5) * 0.18,
          ],
          size: [0.7, 0.7, 1.3],
          turn: [0, i, 0],
        },
        1,
      ),
    ),
    ...coil([0.42, 0.13, 0.5], 0.17),
    ...rubble(SLATE, 7, 0.72),
  ])

/** La lentille d'un ancien phare : elle éclate la lumière en couleurs. */
export const crystalLens = () =>
  facing(
    model(2.2, [
      drum(0.62, 0.68, 0.16, 8, { ...SLATE, flat: true, at: [0, 0.2, 0] }),
      drum(0.46, 0.54, 0.18, 24, { ...BRASS, at: [0, 0.36, 0] }),
      ...ring(8, 0.5).map(([x, z]) =>
        blob(0.028, 1, 0, { ...BRASS, at: [x, 0.36, z] }, 1),
      ),
      ...lens(0.44, 1.22).map((g) => g.translate(0, 0.5, 0)),
      // La monture : des montants cintrés, deux couronnes.
      ...ring(6, 1, 0.3).map(([x, z]) =>
        limb(
          [
            [x * 0.42, 0.42, z * 0.42],
            [x * 0.53, 0.85, z * 0.53],
            [x * 0.52, 1.35, z * 0.52],
            [x * 0.3, 1.84, z * 0.3],
          ],
          0.026,
          0.026,
          BRASS,
        ),
      ),
      ...[
        [0.52, 1.1],
        [0.32, 1.8],
      ].map(([r, y]) =>
        torus(r, 0.028, { ...BRASS, at: [0, y, 0], turn: [Math.PI / 2, 0, 0] }),
      ),
      cone(0.36, 0.26, 24, { ...CORAL, at: [0, 1.96, 0] }),
      blob(0.06, 1, 0, { ...BRASS, at: [0, 2.12, 0] }, 2),
      // Le volant qui la faisait tourner.
      ...[
        torus(0.2, 0.026, BRASS),
        ...ring(6, 0.1).map(([x, y, a]) =>
          box(0.2, 0.022, 0.022, { ...BRASS, at: [x, y, 0], turn: [0, 0, a] }),
        ),
        drum(0.045, 0.045, 0.14, 12, { ...SLATE, turn: [Math.PI / 2, 0, 0] }),
      ].map((g) => g.rotateY(0.5).translate(0.42, 0.46, 0.5)),
      // Des éclats tombés, chacun sa couleur.
      ...ring(7, 0.72, 0.5).map(([x, z], i) =>
        splinter(i, 0.2 + hash(i, 9) * 0.16, [x, 0.13, z]),
      ),
      ...rubble(SLATE, 6, 0.62),
    ]),
  )

// ── Canopée ──────────────────────────────────────────────────────────────────

/** Une ruche dans une souche fendue : des rayons de miel, la sève qui coule. */
export const honeyHive = () => {
  const bark = barkAt(12, 7, 0.9)
  const open = (t: number, a: number) => {
    const da = Math.atan2(Math.sin(a), Math.cos(a))
    return Math.max(0, 1 - Math.hypot(da / 0.75, (t - 0.55) / 0.4)) ** 0.6
  }
  const cells: BufferGeometry[] = []
  for (let row = 0; row < 7; row++) {
    for (let k = 0; k < 5; k++) {
      const x = (k - 2 + (row % 2) / 2) * 0.115
      const y = 0.62 + row * 0.1
      if (Math.hypot(x / 0.27, (y - 0.93) / 0.4) > 1) {
        continue
      }
      const full = hash(row, k, 4) > 0.35
      cells.push(
        drum(0.062, 0.062, 0.12, 6, {
          ...THATCH,
          flat: true,
          turn: [Math.PI / 2, 0, 0],
          at: [x, y, 0.27],
        }),
        drum(0.044, 0.044, 0.13, 6, {
          ...(full ? AMBER : { color: '#6b3d12' }),
          flat: true,
          turn: [Math.PI / 2, 0, 0],
          at: [x, y, 0.275],
        }),
      )
    }
  }
  return facing(
    model(2.1, [
      bole(
        [
          [0, 0.08, 0],
          [-0.04, 0.75, 0],
          [0.04, 1.5, 0],
        ],
        {
          sides: 96,
          rings: 44,
          radius: (t, a) =>
            0.47 +
            0.27 * (1 - t) ** 5 * (0.6 + 0.4 * Math.cos(a * 5 + 1)) +
            bark(t, a) * 0.055 -
            open(t, a) * 0.27,
          shade: (t, a) =>
            (0.55 + bark(t, a) * 0.58) *
            (1 - Math.min(1, open(t, a) * 1.2) * 0.62),
          rim: (a) =>
            Math.sin(a * 2 + 2) * 0.12 +
            hash(Math.floor((a / TAU) * 12), 3) * 0.2,
        },
        GIANT,
      ),
      ...cells,
      // Le miel déborde de l'ouverture et goutte sur les racines.
      ...[
        [-0.14, 0.62, 0.2],
        [0.05, 0.58, 0.34],
        [0.18, 0.64, 0.16],
      ].flatMap(([x, y, long]) => [
        limb(
          [
            [x, y, 0.33],
            [x * 1.08, y - long * 0.5, 0.47],
            [x * 1.12, y - long, 0.53],
          ],
          0.035,
          0.05,
          AMBER,
        ),
        blob(
          0.066,
          1,
          0,
          { ...AMBER, at: [x * 1.12, y - long, 0.54], size: [1, 1.3, 1] },
          3,
        ),
      ]),
      drop(0.15, [0.3, 0.24, 0.62]),
      drop(0.1, [0.06, 0.2, 0.72]),
      // Un rejet a repris sur le bord.
      limb(
        [
          [-0.34, 1.5, -0.05],
          [-0.44, 1.78, 0],
          [-0.36, 2.02, 0.04],
        ],
        0.05,
        0.025,
        GIANT,
      ),
      ...[-1.4, 0.2, 1.7].flatMap((a, i) =>
        bigLeaf(0.46, 0.13, LEAF, 0.5).map((g) =>
          g
            .rotateX(0.7)
            .rotateY(a)
            .translate(-0.38, 1.86 + i * 0.07, 0.03),
        ),
      ),
      ...mushroom([0.52, 0.2, 0.36], 0.12, {
        color: '#d8682f',
        top: '#ffb06a',
      }),
      ...mushroom([0.66, 0.15, 0.2], 0.08, {
        color: '#d8682f',
        top: '#ffb06a',
      }),
      ...vine(
        [
          [-0.55, 0.2, 0.36],
          [-0.47, 0.7, 0.24],
          [-0.44, 1.15, 0.2],
          [-0.38, 1.55, 0.12],
        ],
        0.11,
        LEAF,
      ),
      ...moss([0.32, 1.62, 0.1], 0.18, 4),
      ...moss([-0.52, 0.26, 0.5], 0.17, 8),
      ...fern([-0.7, 0.13, 0.1], 0.34, LEAF),
      ...tuft(0.72, -0.1, LEAF),
    ]),
  )
}

/** Un escargot géant assoupi : sa coquille porte un jardin de mousse. */
export const mossSnail = () => {
  const SKIN = { color: '#b98a5c', top: '#f0d2a0' }
  // La spirale : un tube qui s'enroule en se resserrant, vu de profil.
  const TURNS = 2.6
  const whorl = Array.from({ length: 27 }, (_, i) => {
    const t = i / 26
    const a = -0.5 - t * TURNS * TAU
    const r = 0.52 * (1 - t) ** 1.15
    return [Math.cos(a) * r, Math.sin(a) * r, 0.06 + t * 0.26] as const
  })
  const side = (z: number) =>
    paint(limb(whorl, 0.33, 0.05, { color: '#8a4a2c', top: '#f0a860' }), {
      color: '#8a4a2c',
      top: '#f2b46c',
      bands: { colors: ['#a85a30', '#f0b878', '#c9743c'], pitch: 0.16 },
      size: [1, 1, z],
    })
  return {
    ...model(2.05, [
      // La sole, qui déborde, et le cou relevé vers la droite.
      blob(
        0.36,
        3,
        0.03,
        { ...SKIN, at: [0.02, 0.24, 0], size: [2.05, 0.46, 1.15] },
        5,
      ),
      limb(
        [
          [0.42, 0.28, 0.04],
          [0.7, 0.5, 0.08],
          [0.82, 0.82, 0.1],
        ],
        0.25,
        0.16,
        SKIN,
      ),
      blob(
        0.2,
        2,
        0.02,
        { ...SKIN, at: [0.86, 0.9, 0.12], size: [1.1, 0.95, 1] },
        4,
      ),
      ...[-1, 1].flatMap((s) => [
        limb(
          [
            [0.86, 1, 0.12 + s * 0.09],
            [0.92, 1.24, 0.14 + s * 0.14],
            [0.94, 1.4, 0.16 + s * 0.17],
          ],
          0.034,
          0.026,
          SKIN,
        ),
        blob(
          0.06,
          1,
          0,
          { color: '#2a1f1c', at: [0.945, 1.42, 0.16 + s * 0.17] },
          3,
        ),
        blob(
          0.018,
          1,
          0,
          { color: '#ffffff', glow: 0.6, at: [0.975, 1.45, 0.2 + s * 0.17] },
          1,
        ),
        limb(
          [
            [1.0, 0.86, 0.14 + s * 0.06],
            [1.1, 0.83, 0.16 + s * 0.09],
            [1.13, 0.78, 0.17 + s * 0.1],
          ],
          0.024,
          0.016,
          SKIN,
        ),
      ]),
      ...[side(1), side(-1).rotateX(0)].map((g) =>
        g.rotateZ(0.1).translate(-0.16, 1.02, 0.02),
      ),
      ...moss([-0.2, 1.84, 0.02], 0.3, 3),
      ...moss([-0.62, 1.52, 0.05], 0.2, 6),
      ...mushroom([-0.12, 1.9, 0.1], 0.1, { color: '#d8682f', top: '#ffb06a' }),
      ...mushroom([-0.34, 1.86, 0.04], 0.065, {
        color: '#d8682f',
        top: '#ffb06a',
      }),
      ...fern([-0.42, 1.82, -0.06], 0.26, LEAF),
      ...tuft(-0.74, 0.32, LEAF),
      ...tuft(0.28, 0.6, LEAF),
      ...bigLeaf(0.62, 0.17, LEAF, 0.6).map((g) =>
        g.rotateX(0.6).rotateY(-1.1).translate(-0.62, 0.14, 0.3),
      ),
    ]),
    faces: true,
  }
}

// ── Vallée des colosses ──────────────────────────────────────────────────────

/** Une main de géant tendue hors de terre, une rune au creux de la paume. */
export const titanHand = () => {
  const joint = (r: number, seed: number, at: At) =>
    crag(r, seed, { ...TITAN, cracks: 0, detail: 5, at })
  return facing(
    model(2.1, [
      crag(0.56, 4, { ...EARTH, at: [0, 0.16, 0], size: [1.3, 0.46, 1.1] }),
      hewn(0.46, 0.5, 0.42, 3, { ...TITAN, at: [0, 0.5, 0] }),
      // Un bracelet de bronze, ses perles éteintes.
      drum(0.36, 0.36, 0.12, 28, {
        color: '#8f5a26',
        top: '#f0bd64',
        at: [0, 0.62, 0],
        turn: [0.05, 0, -0.08],
      }),
      ...ring(8, 0.36).map(([x, z]) =>
        blob(
          0.034,
          1,
          0,
          {
            color: '#17c4b0',
            top: '#b6fff0',
            glow: 0.5,
            at: [x, 0.62 - x * 0.08, z],
          },
          2,
        ),
      ),
      crag(0.46, 9, {
        ...TITAN,
        detail: 13,
        at: [0, 1.02, -0.02],
        size: [0.98, 0.92, 0.58],
      }),
      ...glyph(1, 0.17, [0, 1.02, 0.265]),
      // Quatre doigts de trois phalanges, un peu repliés vers l'avant.
      ...(
        [
          [-0.33, 0.2, 0.25],
          [-0.115, 0.27, 0.07],
          [0.115, 0.26, -0.07],
          [0.33, 0.2, -0.27],
        ] as const
      ).flatMap(([x, long, lean], i) => {
        const side = -Math.sin(lean)
        const at = (k: number, z: number): At => [
          x * 1.05 + side * k,
          1.32 + k - Math.abs(x) * 0.22,
          z,
        ]
        return [
          joint(0.115, i + 40, at(0, 0.02)),
          hewn(0.19, long, 0.2, i + 7, {
            ...TITAN,
            at: at(long * 0.56, 0.02),
            turn: [0.04, 0, lean],
          }),
          joint(0.1, i + 50, at(long * 1.12, 0.03)),
          hewn(0.17, long * 0.8, 0.18, i + 12, {
            ...TITAN,
            at: at(long * 1.56, 0.09),
            turn: [0.42, 0, lean],
          }),
          hewn(0.145, long * 0.6, 0.155, i + 17, {
            ...TITAN,
            at: at(long * 2.05, 0.22),
            turn: [0.95, 0, lean],
          }),
        ]
      }),
      // Le pouce, écarté.
      joint(0.14, 60, [0.43, 0.92, 0.08]),
      hewn(0.2, 0.32, 0.21, 21, {
        ...TITAN,
        at: [0.57, 1.06, 0.12],
        turn: [0.15, 0, -0.75],
      }),
      hewn(0.17, 0.26, 0.18, 22, {
        ...TITAN,
        at: [0.72, 1.28, 0.2],
        turn: [0.5, 0, -0.3],
      }),
      ...vine(
        [
          [-0.34, 0.22, 0.36],
          [-0.27, 0.6, 0.26],
          [-0.4, 0.95, 0.2],
          [-0.42, 1.35, 0.14],
        ],
        0.11,
        { color: '#a8481f', top: '#ffac48' },
      ),
      ...moss([0.36, 0.3, 0.32], 0.17, 4, { color: '#8a8a3a', top: '#dfd06a' }),
      ...moss([-0.28, 1.42, -0.1], 0.13, 7, {
        color: '#8a8a3a',
        top: '#dfd06a',
      }),
      ...tuft(0.64, 0.3, { color: '#b98a34', top: '#f2d878' }),
      ...tuft(-0.66, 0.14, { color: '#b98a34', top: '#f2d878' }),
      ...rubble(TITAN, 6, 0.7),
      ...rubble(EARTH, 7, 0.62),
    ]),
  )
}

/** Un trilithe : deux pierres levées, un linteau, une rune qui flotte. */
export const runeArch = () => {
  const post = (x: number, seed: number, lean: number) =>
    hewn(0.42, 1.42, 0.46, seed, {
      ...TITAN,
      at: [x, 0.84, 0],
      turn: [0, x * 0.2, lean],
    })
  const lit: At = [0, 0.98, 0]
  return facing(
    model(2.1, [
      hewn(1.5, 0.14, 1.05, 2, { ...EARTH, at: [0, 0.18, 0] }),
      post(-0.5, 4, 0.03),
      post(0.52, 9, -0.05),
      hewn(1.62, 0.34, 0.56, 6, {
        ...TITAN,
        cap: '#c9b45a',
        at: [0.02, 1.7, 0],
        turn: [0, 0, 0.045],
      }),
      hewn(0.6, 0.2, 0.44, 8, {
        ...TITAN,
        at: [-0.2, 1.95, 0],
        turn: [0, 0.3, 0],
      }),
      ...glyph(0, 0.13, [-0.48, 0.62, 0.24]),
      ...glyph(3, 0.13, [-0.48, 1.05, 0.24]),
      ...glyph(1, 0.13, [0.52, 0.62, 0.24]),
      ...glyph(2, 0.13, [0.51, 1.05, 0.24]),
      ...[-0.45, 0, 0.45].flatMap((x, i) =>
        glyph(i + 1, 0.075, [x, 1.72 + x * 0.045, 0.3]),
      ),
      // Le sceau, suspendu dans le passage.
      paint(new TorusGeometry(0.2, 0.034, 8, 6), {
        color: '#17c4b0',
        top: '#b6fff0',
        glow: 0.85,
        flat: true,
        at: lit,
      }),
      ...glyph(1, 0.1, lit),
      ...vine(
        [
          [0.76, 1.55, 0.18],
          [0.8, 1.2, 0.2],
          [0.76, 0.8, 0.24],
          [0.82, 0.35, 0.26],
        ],
        0.12,
        { color: '#a8481f', top: '#ffac48' },
      ),
      ...moss([-0.55, 1.9, 0.12], 0.18, 4, {
        color: '#8a8a3a',
        top: '#dfd06a',
      }),
      ...moss([0.62, 1.9, 0.02], 0.2, 8, { color: '#8a8a3a', top: '#dfd06a' }),
      ...tuft(-0.72, 0.42, { color: '#b98a34', top: '#f2d878' }),
      ...tuft(0.3, 0.52, { color: '#b98a34', top: '#f2d878' }),
      ...rubble(TITAN, 9, 0.76),
    ]),
  )
}
