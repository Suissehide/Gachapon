// La Tour de Prisme : un phare démesuré, une couleur du spectre par tronçon.
// Au sommet, la grande lentille balaie le ciel.

import type { BufferGeometry } from 'three'

import { bole, crag, plank } from '../../battle/grid/scenery/carving.ts'
import { type Actor, circling } from '../../battle/grid/scenery/life.ts'
import {
  blade,
  blob,
  box,
  cone,
  drum,
  fuse,
  isFine,
  limb,
  type Paint,
} from '../../battle/grid/scenery/modeling.ts'
import { hash } from '../../battle/grid/scenery/noise.ts'
import {
  BRASS,
  beams,
  CORAL,
  coil,
  DRIFTWOOD,
  lens,
  ROPE,
  SLATE,
  SPECTRUM,
  torus,
  WHITEWASH,
} from '../../battle/grid/scenery/props/harbor.ts'
import { arch, ring } from '../../battle/grid/scenery/props/shared.ts'
import { RADIUS } from '../climbLayout.ts'
import {
  balcony,
  bay,
  casement,
  davits,
  fogBell,
  frame,
  netting,
  oriel,
  porthole,
  rose,
  scales,
  TRIM,
} from './harborParts.ts'
import {
  type Architecture,
  LEFT_BAY,
  motes,
  mount,
  RIGHT_BAY,
  rightOf,
  SPAN,
  SPIRE_FOOT,
  SPIRES,
} from './kit.ts'

/** Le même spectre, assourdi : une couleur de façade, pas un néon. */
const COAT: readonly Paint[] = [
  { color: '#e0604f', top: '#ff9a84', glow: 0.12 },
  { color: '#ee9440', top: '#ffc58a', glow: 0.12 },
  { color: '#ecc24a', top: '#fff0a0', glow: 0.12 },
  { color: '#56b884', top: '#a8ecc0', glow: 0.12 },
  { color: '#48a4d2', top: '#a4e2fa', glow: 0.12 },
  { color: '#8a7ce0', top: '#ccc2ff', glow: 0.12 },
]
/** Le crépi du phare : blanc, crème ou bleu pâle, clair même à l'ombre. */
const PLASTERS: readonly Paint[] = [
  { color: '#f4f4ee', top: '#ffffff', glow: 0.3 },
  { color: '#f7e6cc', top: '#fff6e4', glow: 0.28 },
  { color: '#dcecf6', top: '#f6fcff', glow: 0.28 },
]
const [PLASTER] = PLASTERS
const LAMPLIGHT = { color: '#ffb84a', top: '#fff0b8', glow: 0.65 }

/** Une assise de pierres à joints fins, d'un bloc. */
const wall = (from: number, to: number, p: Paint) =>
  bole(
    [
      [0, from, 0],
      [0, (from + to) / 2, 0],
      [0, to, 0],
    ],
    {
      sides: isFine() ? 112 : 36,
      rings: isFine() ? 28 : 6,
      radius: (t, a) => {
        const y = from + t * (to - from)
        const row = Math.floor(y / 0.35)
        const joint = Math.abs((y / 0.35) % 1) < 0.1
        const seam = Math.abs(((a / 0.224 + (row % 2) / 2) % 1) - 0.5) > 0.44
        return RADIUS - (joint || seam ? 0.022 : 0)
      },
      shade: (t, a) => {
        const y = from + t * (to - from)
        const row = Math.floor(y / 0.35)
        const stone = Math.floor(a / 0.224 + (row % 2) / 2)
        const joint =
          Math.abs((y / 0.35) % 1) < 0.1 ||
          Math.abs(((a / 0.224 + (row % 2) / 2) % 1) - 0.5) > 0.44
        if (joint) {
          return 0.84
        }
        return 0.93 + hash(stone, row, 4) * 0.12
      },
    },
    p,
  )

/** Une guirlande de pavillons, tendue le long du mur. */
const bunting = (angle: number, k: number) => {
  const r = RADIUS + 0.12
  const at = (y: number) =>
    [
      Math.sin(angle + Math.sin(y * 1.8) * 0.05) * r,
      y,
      Math.cos(angle + Math.sin(y * 1.8) * 0.05) * r,
    ] as const
  return [
    limb(
      [at(0), at(SPAN / 3), at((SPAN * 2) / 3), at(SPAN)],
      0.018,
      0.018,
      ROPE,
    ),
    ...Array.from({ length: 7 }, (_, i) => {
      const [x, y, z] = at(0.25 + i * 0.5)
      const s = Math.sign(angle)
      return blade([x, y, z], [x + s * 0.42, y - 0.12, z + 0.05], 0.3, {
        color: SPECTRUM[(i + k) % 6],
        tone: 1,
      })
    }),
  ]
}

/** Les façades du haut des tronçons : pierre, bardeaux, bandes, clins. */
const facade = (k: number, coat: Paint): BufferGeometry[] => {
  const [from, to] = [SPAN * 0.52, SPAN]
  const row = (
    n: number,
    build: (y: number, h: number, i: number) => Paint,
  ) => {
    const h = (to - from) / n
    return Array.from({ length: n }, (_, i) => {
      const y = from + (i + 0.5) * h
      return drum(RADIUS - 0.01, RADIUS + 0.035, h, 72, build(y, h, i))
    })
  }
  switch (k % 4) {
    case 1:
      return [
        drum(RADIUS - 0.03, RADIUS - 0.03, to - from, 48, {
          ...coat,
          at: [0, (from + to) / 2, 0],
        }),
        ...scales(() => RADIUS - 0.02, from + 0.08, to - 0.02, coat, 0.36),
      ]
    case 2:
      return row(5, (y, _, i) => ({
        ...(i % 2 ? PLASTER : coat),
        at: [0, y, 0],
      }))
    case 3:
      return row(9, (y, _, i) => ({
        ...coat,
        color: i % 3 === 1 ? (coat.top ?? coat.color) : coat.color,
        at: [0, y, 0],
      }))
    default:
      return [wall(from, to, coat)]
  }
}

/** Une petite rangée d'œils-de-bœuf, là où l'escalier laisse le mur nu. */
const bullseyes = (k: number) =>
  [-1.02, 1.02].flatMap((a, i) =>
    mount(
      [
        torus(0.2, 0.05, { ...TRIM, at: [0, 0, 0.03] }),
        drum(0.19, 0.19, 0.04, 24, {
          color: SPECTRUM[(k * 2 + i) % 6],
          top: '#ffffff',
          glow: 0.4,
          turn: [Math.PI / 2, 0, 0],
          at: [0, 0, 0.02],
        }),
        ...[0, Math.PI / 2].map((t) =>
          box(0.36, 0.03, 0.04, { ...TRIM, turn: [0, 0, t], at: [0, 0, 0.05] }),
        ),
      ],
      a,
      i ? 0.95 : 2.65,
    ),
  )

const LEFT_PIECES = [casement, oriel, rose, balcony] as const
const RIGHT_PIECES = [
  (tint: Paint) => porthole(tint),
  davits,
  fogBell,
  (_: Paint, k: number) => netting(k),
] as const

/** Le dôme du phare : une cloche d'écailles de corail, filetée de laiton. */
const dome = (from: number, r: number, h: number): BufferGeometry[] => {
  const at = (y: number) => {
    const t = Math.min(1, Math.max(0, y / h))
    return r * (0.05 + 0.95 * ((1 + Math.cos(Math.PI * t)) / 2) ** 0.85)
  }
  return [
    bole(
      [
        [0, 0, 0],
        [0, h / 2, 0],
        [0, h, 0],
      ],
      {
        sides: isFine() ? 48 : 20,
        rings: isFine() ? 24 : 9,
        radius: (t) => at(t * h) - 0.03,
      },
      { color: '#c9402c', top: '#f0785a' },
    ),
    ...scales(
      at,
      0.06,
      h * 0.78,
      { color: '#e4523a', top: '#ff8a66' },
      0.27,
      -2,
    ),
    ...ring(8, 1, Math.PI / 8).map(([x, z]) =>
      limb(
        [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => {
          const out = at(t * h) + 0.04
          return [x * out, t * h, z * out] as const
        }),
        0.035,
        0.03,
        BRASS,
      ),
    ),
  ].map((g) => g.translate(0, from, 0))
}

/** Un plancher rond : des lames en rayons, cerclées de laiton. */
const decking = (r: number, y: number): BufferGeometry[] => [
  drum(r - 0.02, r - 0.02, 0.05, 48, {
    color: '#6b4c34',
    at: [0, y - 0.02, 0],
  }),
  ...ring(isFine() ? 44 : 20, r / 2).map(([x, z, a], i) => {
    const wide = (Math.PI * 2 * r) / (isFine() ? 44 : 20)
    return box(wide * 0.94, 0.05, r, {
      ...DRIFTWOOD,
      color: ['#b98d62', '#a87c54', '#c79c70'][i % 3],
      top: '#ecc999',
      at: [x, y + 0.012 + (i % 2) * 0.004, z],
      turn: [0, Math.PI / 2 - a, 0],
    })
  }),
  torus(r, 0.045, { ...BRASS, at: [0, y, 0], turn: [Math.PI / 2, 0, 0] }),
]

/** L'arc d'une guirlande entre deux poteaux de la galerie. */
const swag = (r: number, y: number, from: number, to: number, k: number) => {
  const at = (t: number) => {
    const a = from + (to - from) * t
    return [
      Math.sin(a) * r,
      y - Math.sin(t * Math.PI) * 0.16,
      Math.cos(a) * r,
    ] as const
  }
  return [
    limb([at(0), at(0.5), at(1)], 0.014, 0.014, ROPE),
    ...[0.2, 0.5, 0.8].map((t, i) => {
      const [x, y0, z] = at(t)
      return blade([x, y0, z], [x * 1.02, y0 - 0.24, z * 1.02], 0.2, {
        color: SPECTRUM[(i + k) % 6],
        tone: 1.05,
      })
    }),
  ]
}

const DECK = 0.62
const ROOM = 1.85
const LANTERN = 2.02
const EAVE = 3.72
const GLASSHOUSE = 1.22

/** Le haut du phare : galerie, chambre de veille, lanterne, dôme, girouette. */
const lanternHouse = (): BufferGeometry[] => {
  const edge = RADIUS + 0.95
  const posts = ring(24, edge - 0.1)
  return [
    // La galerie s'évase sur ses consoles.
    drum(RADIUS + 0.34, RADIUS + 0.02, 0.36, 56, { ...TRIM, at: [0, 0.16, 0] }),
    ...ring(22, 1).map(([x, z]) =>
      limb(
        [
          [x * (RADIUS + 0.02), -0.42, z * (RADIUS + 0.02)],
          [x * (RADIUS + 0.22), 0, z * (RADIUS + 0.22)],
          [x * (edge - 0.12), DECK - 0.16, z * (edge - 0.12)],
        ],
        0.075,
        0.09,
        DRIFTWOOD,
      ),
    ),
    drum(edge, edge - 0.05, 0.15, 64, {
      ...DRIFTWOOD,
      at: [0, DECK - 0.06, 0],
    }),
    ...decking(edge, DECK),
    // La balustrade blanche : des balustres tournés, une main courante.
    ...posts.flatMap(([x, z]) => [
      drum(0.05, 0.035, 0.24, 10, { ...TRIM, at: [x, DECK + 0.14, z] }),
      drum(0.03, 0.05, 0.24, 10, { ...TRIM, at: [x, DECK + 0.38, z] }),
    ]),
    ...[DECK + 0.06, DECK + 0.52].map((y) =>
      torus(edge - 0.1, 0.05, {
        ...TRIM,
        at: [0, y, 0],
        turn: [Math.PI / 2, 0, 0],
      }),
    ),
    ...ring(8, edge - 0.1, Math.PI / 8).flatMap(([x, z], i) => [
      drum(0.085, 0.085, 0.72, 14, { ...TRIM, at: [x, DECK + 0.34, z] }),
      blob(0.115, 1, 0, { ...BRASS, at: [x, DECK + 0.78, z] }, 3),
      ...swag(
        edge - 0.02,
        DECK + 0.42,
        (i / 8) * Math.PI * 2 + Math.PI / 8,
        ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8,
        i,
      ),
    ]),
    // La chambre de veille : des baies éclairées tout autour.
    drum(ROOM - 0.03, ROOM + 0.05, 1.2, 56, {
      ...PLASTER,
      at: [0, DECK + 0.6, 0],
    }),
    drum(ROOM + 0.09, ROOM + 0.09, 0.14, 56, {
      ...SLATE,
      at: [0, DECK + 0.08, 0],
    }),
    ...ring(14, 1).flatMap(([, , a], i) =>
      Math.cos(a) < -0.2
        ? []
        : [
            bay(0.3, 0.72, 0.02, { ...LAMPLIGHT, at: [0, 0, 0.02] }),
            frame(0.3, 0.72, 0.06, 0.07, i % 2 ? CORAL : TRIM),
            box(0.025, 0.6, 0.03, { ...TRIM, at: [0, 0.32, 0.04] }),
            box(0.3, 0.025, 0.03, { ...TRIM, at: [0, 0.4, 0.04] }),
          ].map((g) => g.translate(0, DECK + 0.26, ROOM).rotateY(a)),
    ),
    // La corniche et la petite coursive de la lanterne.
    drum(ROOM + 0.3, ROOM + 0.02, 0.2, 56, {
      ...TRIM,
      at: [0, DECK + 1.28, 0],
    }),
    ...decking(ROOM + 0.32, DECK + 1.4),
    ...ring(26, ROOM + 0.22).map(([x, z]) =>
      drum(0.017, 0.017, 0.3, 6, { ...BRASS, at: [x, DECK + 1.56, z] }),
    ),
    torus(ROOM + 0.22, 0.028, {
      ...BRASS,
      at: [0, DECK + 1.72, 0],
      turn: [Math.PI / 2, 0, 0],
    }),
    // La lanterne : le grand prisme derrière ses montants croisés.
    ...lens(0.92, 1.5).map((g) => g.translate(0, LANTERN + 0.1, 0)),
    ...ring(12, GLASSHOUSE).map(([x, z]) =>
      drum(0.04, 0.04, EAVE - LANTERN, 8, {
        ...TRIM,
        at: [x, (EAVE + LANTERN) / 2, z],
      }),
    ),
    ...[LANTERN + 0.06, (LANTERN + EAVE) / 2, EAVE - 0.06].map((y) =>
      torus(GLASSHOUSE, 0.045, {
        ...TRIM,
        at: [0, y, 0],
        turn: [Math.PI / 2, 0, 0],
      }),
    ),
    // Le toit : une sablière de laiton, ses pampilles, le dôme.
    drum(1.6, 1.36, 0.18, 56, { ...BRASS, at: [0, EAVE + 0.04, 0] }),
    ...ring(20, 1.52).map(([x, z], i) =>
      blob(
        0.065,
        1,
        0,
        {
          color: SPECTRUM[i % 6],
          top: '#ffffff',
          glow: 0.3,
          at: [x, EAVE - 0.12, z],
          size: [1, 1.4, 1],
        },
        2,
      ),
    ),
    ...dome(EAVE + 0.12, 1.5, 1.62),
    // Quatre lucarnes rondes au pied du dôme.
    ...[-0.79, 0, 0.79].flatMap((a) =>
      [
        torus(0.15, 0.045, { ...BRASS, at: [0, 0, 0.04] }),
        drum(0.14, 0.14, 0.06, 20, {
          ...LAMPLIGHT,
          turn: [Math.PI / 2, 0, 0],
          at: [0, 0, 0.02],
        }),
      ].map((g) =>
        g
          .rotateX(-0.42)
          .translate(0, EAVE + 0.52, 1.38)
          .rotateY(a),
      ),
    ),
    // La girouette : un poisson de cuivre au-dessus de la rose des vents.
    blob(0.15, 1, 0, { ...BRASS, at: [0, EAVE + 1.78, 0] }, 4),
    drum(0.022, 0.03, 0.62, 8, { ...BRASS, at: [0, EAVE + 2.04, 0] }),
    ...[0, Math.PI / 2].map((a) =>
      box(0.5, 0.025, 0.025, {
        ...BRASS,
        at: [0, EAVE + 2, 0],
        turn: [0, a + 0.5, 0],
      }),
    ),
    ...[
      blob(0.13, 1, 0, { ...BRASS, size: [2, 0.8, 0.35] }, 3),
      cone(0.13, 0.2, 4, {
        ...BRASS,
        at: [-0.32, 0, 0],
        turn: [0, 0, -Math.PI / 2],
        size: [1, 1, 0.3],
      }),
      cone(0.07, 0.12, 4, { ...BRASS, at: [0, 0.12, 0], size: [1, 1, 0.3] }),
    ].map((g) => g.rotateY(0.35).translate(0, EAVE + 2.34, 0)),
  ]
}

/** Un phare sur deux porte des ailes de moulin ; l'autre, une hélice à plat. */
const upright = (seed: number) => seed % 2 === 0
/**
 * Hauteur du moyeu au-dessus de la terrasse : les ailes passent au-dessus de
 * la rambarde, qui monte à 0,45.
 */
const hubOf = (standing: boolean) => (standing ? 2.15 : 1.35)
/** Taille des pales : elles tournent sans toucher la tour voisine. */
const BLADES = { sails: 0.86, propeller: 0.78 }

/** Le mât qui porte les pales, coiffé d'un petit dôme. */
const mast = (seed: number): BufferGeometry[] => {
  const hub = hubOf(upright(seed))
  return [
    drum(0.24, 0.4, hub - 0.1, 24, {
      ...PLASTERS[seed % 3],
      at: [0, (hub - 0.1) / 2, 0],
    }),
    drum(0.44, 0.44, 0.1, 24, { ...SLATE, at: [0, 0.05, 0] }),
    drum(0.31, 0.31, 0.12, 24, { ...COAT[seed % 6], at: [0, 0.72, 0] }),
    ...(upright(seed)
      ? [
          blob(
            0.33,
            1,
            0,
            { ...CORAL, at: [0, hub, 0], size: [1, 0.95, 1.1] },
            4,
          ),
          drum(0.07, 0.07, 0.5, 14, {
            ...BRASS,
            at: [0, hub, 0.38],
            turn: [Math.PI / 2, 0, 0],
          }),
        ]
      : [drum(0.09, 0.2, 0.24, 18, { ...BRASS, at: [0, hub - 0.08, 0] })]),
  ]
}

/** Quatre ailes entoilées, face à la caméra. */
const sails = (): BufferGeometry[] => [
  ...[0, 1, 2, 3].flatMap((i) =>
    [
      box(0.07, 1.75, 0.06, { ...DRIFTWOOD, at: [0, 0.9, 0] }),
      box(0.38, 1.25, 0.025, {
        ...(i % 2 ? CORAL : TRIM),
        glow: 0.15,
        at: [0.22, 1.1, 0.01],
      }),
      ...[0.5, 0.92, 1.34, 1.7].map((y) =>
        box(0.44, 0.035, 0.05, { ...DRIFTWOOD, at: [0.21, y, 0.02] }),
      ),
      box(0.035, 1.25, 0.05, { ...DRIFTWOOD, at: [0.41, 1.1, 0.02] }),
    ].map((g) => g.rotateZ((i * Math.PI) / 2)),
  ),
  drum(0.17, 0.17, 0.12, 20, { ...BRASS, turn: [Math.PI / 2, 0, 0] }),
  blob(0.1, 1, 0, { ...BRASS, at: [0, 0, 0.08] }, 3),
]

/** Une hélice à plat : trois pales vrillées autour d'une ogive. */
const propeller = (): BufferGeometry[] => [
  ...[0, 1, 2].flatMap((i) =>
    [
      box(1.35, 0.045, 0.4, {
        color: '#4fa6d6',
        top: '#b4e6fb',
        glow: 0.12,
        turn: [0.36, 0, 0],
        at: [0.88, 0, 0],
      }),
      box(0.24, 0.055, 0.42, {
        ...CORAL,
        turn: [0.36, 0, 0],
        at: [1.52, 0, 0],
      }),
      drum(0.05, 0.07, 0.35, 12, {
        ...BRASS,
        turn: [0, 0, -Math.PI / 2],
        at: [0.22, 0, 0],
      }),
    ].map((g) => g.rotateY((i * Math.PI * 2) / 3)),
  ),
  drum(0.2, 0.2, 0.16, 22, BRASS),
  blob(0.18, 1, 0, { ...CORAL, at: [0, 0.1, 0], size: [1, 1.3, 1] }, 4),
]

/** Les pales des phares lointains, en rotation. */
const rotors = (): Actor[] =>
  [true, false].map((standing) => {
    const spots = SPIRES.map((spot, i) => ({ spot, seed: i + 1 })).filter(
      ({ seed }) => upright(seed) === standing,
    )
    const k = standing ? BLADES.sails : BLADES.propeller
    return {
      id: standing ? 'spire-sails' : 'spire-propeller',
      fixture: true,
      count: spots.length,
      parts: [
        { geometry: fuse(standing ? sails() : propeller()).scale(k, k, k) },
      ],
      pose: (i, t, out) => {
        const [x, d, h] = spots[i].spot
        out.x = x
        out.y = SPIRE_FOOT + h + 0.1 + hubOf(standing) + (standing ? 0 : 0.12)
        out.z = -d + (standing ? 0.62 : 0)
        if (standing) {
          out.roll = 0.4 + i - t * (0.5 + (i % 3) * 0.12)
        } else {
          out.yaw = i + t * (1.1 + (i % 3) * 0.25)
        }
      },
    }
  })

export const harborTower: Architecture = {
  storey: (k) => {
    const coat = COAT[k % 6]
    const right = rightOf(k)
    const tint = COAT[(k + 3) % 6]
    return [
      wall(0, SPAN * 0.52, PLASTERS[k % 3]),
      ...facade(k, coat),
      ...[0.02, SPAN * 0.52].map((y) =>
        drum(RADIUS + 0.09, RADIUS + 0.09, 0.13, 56, {
          ...TRIM,
          at: [0, y, 0],
        }),
      ),
      // La corniche repose sur des corbeaux ; une corde court dessous.
      ...ring(30, RADIUS + 0.06, 0.05).flatMap(([x, z, a]) =>
        z < -1
          ? []
          : [
              box(0.16, 0.15, 0.13, {
                ...(k % 2 ? coat : TRIM),
                at: [x, SPAN * 0.52 - 0.13, z],
                turn: [0, -a, 0],
              }),
            ],
      ),
      torus(RADIUS + 0.05, 0.03, {
        ...ROPE,
        at: [0, 0.14, 0],
        turn: [Math.PI / 2, 0, 0],
      }),
      ...mount(LEFT_PIECES[k % 4](tint, k), LEFT_BAY.angle, LEFT_BAY.y),
      ...(k > 0
        ? mount(RIGHT_PIECES[right](tint, k), RIGHT_BAY.angle, RIGHT_BAY.y)
        : []),
      // Les pavillons, un tronçon sur deux ; sinon, deux œils-de-bœuf.
      ...(k % 2
        ? bullseyes(k)
        : [...bunting(1.25, k), ...bunting(-1.25, k + 3)]),
      // Le tronçon du bas porte encore la marque des marées.
      ...(k === 0
        ? Array.from({ length: isFine() ? 46 : 14 }, (_, i) => {
            const a = (hash(i, 2) - 0.5) * 3
            const y = 0.15 + hash(i, 3) ** 2 * 0.9
            return blob(
              0.05 + hash(i, 4) * 0.05,
              1,
              0,
              {
                color: i % 3 ? '#e8ddc8' : '#3f7a68',
                top: i % 3 ? '#ffffff' : '#8fd0a8',
                at: [
                  Math.sin(a) * (RADIUS + 0.02),
                  y,
                  Math.cos(a) * (RADIUS + 0.02),
                ],
                size: [1, 1, 0.7],
              },
              1,
            )
          })
        : []),
    ]
  },
  porch: () => [
    drum(RADIUS + 0.7, RADIUS + 1, 0.34, 48, { ...SLATE, at: [0, 0, 0] }),
    ...ring(11, RADIUS + 1.05, 0.2).map(([x, z], i) =>
      crag(0.42 + hash(i, 3) * 0.3, i + 3, {
        ...SLATE,
        detail: 8,
        at: [x, -0.15, z],
      }),
    ),
    ...mount(
      [
        arch(1.15, 1.6, 0.22, SLATE),
        arch(0.88, 1.38, 0.28, CORAL).translate(0, 0.02, 0),
        ...[-0.22, 0, 0.22].map((x) =>
          box(0.03, 1.1, 0.03, { color: '#8f2f24', at: [x, 0.58, 0.15] }),
        ),
        torus(0.08, 0.02, { ...BRASS, at: [0.24, 0.62, 0.18] }),
      ],
      0.42,
      0.12,
    ),
    ...coil([-1.9, 0.18, 2.35], 0.24),
  ],
  crown: lanternHouse,
  tread: (i) => [
    plank(0.38, 0.1, 0.8, i, {
      ...DRIFTWOOD,
      color: i % 3 ? DRIFTWOOD.color : '#8f7460',
    }),
    ...[-0.3, 0.3].flatMap((z) =>
      [-0.1, 0.1].map((x) =>
        blob(0.018, 1, 0, { ...SLATE, at: [x, 0.052, z] }, 1),
      ),
    ),
  ],
  rail: { post: WHITEWASH, hand: ROPE },
  ledge: () => [
    ...[-0.8, -0.4, 0, 0.4, 0.8].map((x, i) =>
      plank(0.37, 0.11, 2.05 - Math.abs(x) * 0.75, i + 3, {
        ...DRIFTWOOD,
        at: [x, -0.2, 0],
      }),
    ),
    ...[-0.55, 0.55].map((x) =>
      limb(
        [
          [x, -0.25, 0.6],
          [x * 0.95, -0.7, -0.2],
          [x * 0.85, -1.2, -0.95],
        ],
        0.075,
        0.085,
        WHITEWASH,
      ),
    ),
    // Une traverse chevillée, une corde nouée aux deux bouts.
    plank(1.9, 0.09, 0.12, 8, { ...DRIFTWOOD, at: [0, -0.3, 0.6] }),
    ...[-0.8, -0.4, 0, 0.4, 0.8].map((x) =>
      blob(
        0.03,
        1,
        0,
        { ...SLATE, at: [x, -0.14, 0.76 - Math.abs(x) * 0.3] },
        1,
      ),
    ),
    limb(
      [
        [-0.95, -0.24, 0.62],
        [-0.5, -0.42, 0.98],
        [0, -0.3, 1.06],
        [0.5, -0.45, 0.98],
        [0.95, -0.24, 0.62],
      ],
      0.026,
      0.026,
      ROPE,
    ),
    ...[-0.95, 0, 0.95].map((x) =>
      blob(
        0.055,
        3,
        0.1,
        { ...ROPE, at: [x, x ? -0.24 : -0.3, x ? 0.62 : 1.06] },
        2,
      ),
    ),
    // Une étoile de mer et des coquillages.
    ...ring(5, 0.13, 0.3).map(([x, y]) =>
      limb(
        [
          [0.5, -0.27, 0.93],
          [0.5 + x * 0.6, -0.27 + y * 0.6, 0.94],
          [0.5 + x, -0.27 + y, 0.92],
        ],
        0.036,
        0.014,
        { color: '#e0662f', top: '#ffb070' },
      ),
    ),
    ...[0, 1, 2].map((i) =>
      blob(
        0.05 - i * 0.008,
        i,
        0.05,
        {
          color: '#d8b8a8',
          top: '#fff6ee',
          at: [0.1 + i * 0.1, -0.23, 0.97 - i * 0.02],
          size: [1, 0.8, 0.7],
        },
        2,
      ),
    ),
    torus(0.2, 0.06, { ...CORAL, at: [-0.62, -0.46, 0.86] }),
    ...ring(4, 0.2, 0.4).map(([x, y, a]) =>
      box(0.07, 0.14, 0.14, {
        ...WHITEWASH,
        at: [-0.62 + x, -0.46 + y, 0.86],
        turn: [0, 0, a],
      }),
    ),
  ],
  lamp: (lit) => [
    drum(0.03, 0.045, 0.8, 10, { ...WHITEWASH, at: [0, 0.32, 0] }),
    drum(0.11, 0.09, 0.05, 12, { ...BRASS, at: [0, 0.72, 0] }),
    drum(0.085, 0.085, 0.2, 10, {
      ...(lit
        ? { ...LAMPLIGHT, glow: 1 }
        : { color: '#4a5a68', top: '#8fa3ad' }),
      at: [0, 0.84, 0],
    }),
    cone(0.14, 0.13, 14, { ...CORAL, at: [0, 1, 0] }),
    // La cage du fanal, sa boule, l'embase et une bague de cuivre.
    ...ring(5, 0.096).map(([x, z]) =>
      drum(0.009, 0.009, 0.21, 5, { ...BRASS, at: [x, 0.84, z] }),
    ),
    drum(0.13, 0.13, 0.025, 14, { ...BRASS, at: [0, 0.94, 0] }),
    blob(0.03, 1, 0, { ...BRASS, at: [0, 1.09, 0] }, 2),
    drum(0.07, 0.12, 0.08, 14, { ...SLATE, at: [0, -0.04, 0] }),
    drum(0.055, 0.055, 0.04, 12, { ...CORAL, at: [0, 0.4, 0] }),
    ...coil([0, 0.02, 0], 0.13).slice(0, 2),
  ],
  life: (top) => [
    { ...beams('tower-beam', top + 2.87, 19), fixture: true },
    ...rotors(),
    motes(top, { color: '#ffffff', top: '#dff6ff', glow: 0.6 }, 0.035),
    ...[0.15, 0.42, 0.68, 0.93].map((k, i) =>
      circling(
        `tower-gull-${i}`,
        {
          body: { color: '#e6ebee', top: '#ffffff' },
          wing: { color: '#aebcc6', top: '#e8eef2' },
          beak: '#f0a030',
          tip: '#2b3038',
          belly: '#ffffff',
          span: 0.62,
        },
        {
          count: 3,
          radius: 5.2 + (i % 2),
          height: top * k,
          speed: 0.34,
          size: 1.25,
        },
      ),
    ),
  ],
  spire: (h, seed) => {
    // Un phare de plus au loin : un fût maçonné, ses bandes, ses fenêtres.
    const r = 0.82 + hash(seed, 1) * 0.16
    const wide = (y: number) => r * (1.12 - (y / h) * 0.26)
    const coat = COAT[(seed * 2 + 1) % 6]
    const every = 2.6
    const levels = Array.from(
      { length: Math.floor((h - 1.2) / every) },
      (_, i) => h - 1.5 - i * every,
    )
    return [
      drum(wide(h), wide(0), h, 32, {
        ...PLASTERS[seed % 3],
        at: [0, h / 2, 0],
      }),
      drum(r * 1.3, r * 1.45, 0.7, 24, { ...SLATE, at: [0, 0.1, 0] }),
      ...levels.flatMap((y, i) => [
        // Des bandes pleines, ou deux filets rapprochés.
        ...(seed % 2 ? [0] : [-0.3, 0.3]).map((d) => {
          const tall = seed % 2 ? 0.95 : 0.26
          return drum(
            wide(y + d + tall / 2) + 0.02,
            wide(y + d - tall / 2) + 0.02,
            tall,
            32,
            { ...coat, at: [0, y + d, 0] },
          )
        }),
        ...[
          bay(0.22, 0.44, 0.02, { ...LAMPLIGHT, at: [0, 0, 0.02] }),
          frame(0.22, 0.44, 0.05, 0.06, TRIM),
          box(0.4, 0.05, 0.12, { ...TRIM, at: [0, -0.03, 0.04] }),
        ].map((g) =>
          g
            .translate(0, y - every / 2 - 0.2, wide(y - every / 2) - 0.02)
            .rotateY((i % 2 ? 0.35 : -0.3) + seed * 0.02),
        ),
      ]),
      // La terrasse : une corniche, un plancher, une rambarde.
      drum(wide(h) + 0.42, wide(h) + 0.02, 0.36, 32, {
        ...TRIM,
        at: [0, h - 0.12, 0],
      }),
      ...decking(wide(h) + 0.42, h + 0.07),
      ...ring(14, wide(h) + 0.34).map(([x, z]) =>
        drum(0.024, 0.024, 0.34, 6, { ...TRIM, at: [x, h + 0.24, z] }),
      ),
      torus(wide(h) + 0.34, 0.03, {
        ...TRIM,
        at: [0, h + 0.42, 0],
        turn: [Math.PI / 2, 0, 0],
      }),
      ...mast(seed).map((g) => g.translate(0, h + 0.1, 0)),
    ]
  },
  cloud: { color: '#d5e6f2', top: '#ffffff', glow: 0.14 },
}
