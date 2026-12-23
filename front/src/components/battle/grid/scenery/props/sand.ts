import { type BufferGeometry, Color } from 'three'

import { circling } from '../life.ts'
import {
  blob,
  box,
  cone,
  drum,
  isFine,
  limb,
  type Paint,
  stem,
} from '../modeling.ts'
import { hash } from '../noise.ts'
import {
  blades,
  boulder,
  lilies,
  model,
  type PropModel,
  type PropSet,
  palm,
  pebbles,
  petals,
  reeds,
  ring,
} from './shared.ts'

const CACTUS = { color: '#4a8a4c', top: '#93c46c' }

const saguaro = (): PropModel =>
  model(2.1, [
    stem(
      [
        [0, -0.12, 0],
        [0, 0.7, 0],
        [0.02, 1.5, 0],
        [0.03, 2.05, 0],
      ],
      0.23,
      CACTUS,
    ),
    stem(
      [
        [0.1, 0.72, 0],
        [0.38, 0.74, 0.02],
        [0.51, 0.95, 0.02],
        [0.52, 1.55, 0.02],
      ],
      0.13,
      CACTUS,
    ),
    stem(
      [
        [-0.1, 0.5, 0],
        [-0.35, 0.52, 0],
        [-0.47, 0.72, 0],
        [-0.48, 1.2, 0],
      ],
      0.12,
      CACTUS,
    ),
    // Une fleur ouverte et deux boutons, posés sur l'arrondi.
    ...petals([0.05, 2.02, 0.05], 0.15, '#ff8fb0', '#ffd75e'),
    ...petals([0.53, 1.53, 0.04], 0.1, '#ffd0dc', '#ffd75e'),
    blob(0.045, 1, 0.05, { color: '#d9577c', at: [-0.46, 1.21, 0.03] }, 2),
    blob(0.04, 2, 0.05, { color: '#d9577c', at: [-0.09, 1.98, 0.1] }, 2),
  ])

/** Un figuier de Barbarie : des raquettes charnues, fleuries sur la tranche. */
const pricklyPear = (): PropModel => {
  const pad = (
    x: number,
    y: number,
    z: number,
    r: number,
    lean: number,
    turn: number,
  ) =>
    blob(r, 1, 0.012, {
      ...CACTUS,
      at: [x, y, z],
      turn: [0, turn, lean],
      size: [0.82, 1.1, 0.34],
    })
  return model(0.8, [
    pad(0, 0.2, 0, 0.27, 0, 0.3),
    pad(0.2, 0.52, 0.03, 0.2, -0.5, 0.5),
    pad(-0.17, 0.55, -0.02, 0.21, 0.4, 0.1),
    pad(0.02, 0.38, 0.17, 0.17, 0.1, 1.2),
    ...petals([0.3, 0.7, 0.03], 0.07, '#ffb03d', '#fff0a8'),
    ...petals([-0.26, 0.76, -0.02], 0.07, '#ff8fb0', '#ffd75e'),
  ])
}

/**
 * La pyramide : des assises de blocs usés, un reste de parement lisse sous la
 * pointe dorée, et une entrée à portique gardée par deux obélisques.
 */
const pyramid = (): PropModel => {
  const HALF = 2.35
  const COURSES = isFine() ? 11 : 6
  const top = 3.35
  const rise = top / COURSES
  const halfAt = (y: number) => HALF * (1 - y / (top + 0.42))
  const stone = { color: '#e2bb80', top: '#f7deac' }
  const blocks: BufferGeometry[] = []
  const cased = COURSES - Math.round(COURSES * 0.24)
  for (let i = 0; i < cased; i++) {
    const half = halfAt(i * rise)
    const count = Math.max(2, Math.round((half * 2) / (isFine() ? 0.62 : 1)))
    const long = (half * 2) / count
    blocks.push(
      box(half * 1.9, rise, half * 1.9, {
        color: '#cda268',
        at: [0, (i + 0.5) * rise, 0],
      }),
    )
    for (let side = 0; side < 4; side++) {
      const turn = (side * Math.PI) / 2
      for (let j = 0; j < count; j++) {
        const pick = hash(i * 31 + j, side, 3)
        // Quelques blocs manquent : l'assise du dessous se voit.
        if (pick < 0.035 && i > 0) {
          continue
        }
        const along = -half + (j + 0.5) * long
        const inset = half - 0.17 - pick * 0.035
        const tone = new Color(stone.color).multiplyScalar(0.8 + pick * 0.3)
        const light = new Color(stone.top).multiplyScalar(0.88 + pick * 0.16)
        blocks.push(
          box(long * 0.96, rise * 0.96, 0.36, {
            color: `#${tone.getHexString()}`,
            top: `#${light.getHexString()}`,
            at: [
              Math.cos(turn) * along + Math.sin(turn) * inset,
              (i + 0.5) * rise,
              -Math.sin(turn) * along + Math.cos(turn) * inset,
            ],
            turn: [0, turn, 0],
          }),
        )
      }
    }
  }
  const smoothFrom = cased * rise
  const cap = (from: number, to: number, grow: number, p: Paint) => {
    const [low, high] = [halfAt(from) + grow, halfAt(to) + grow]
    return drum(high * Math.SQRT2, low * Math.SQRT2, to - from, 4, {
      ...p,
      flat: true,
      at: [0, (from + to) / 2, 0],
      turn: [0, Math.PI / 4, 0],
    })
  }
  const gold = { color: '#d99a2b', top: '#ffe08a', glow: 0.12 }
  const front = HALF
  const obelisk = (x: number) => [
    box(0.5, 0.2, 0.5, { ...stone, at: [x, 0.02, front + 1.05] }),
    drum(0.13, 0.2, 1.7, 4, {
      ...stone,
      flat: true,
      at: [x, 0.95, front + 1.05],
      turn: [0, Math.PI / 4, 0],
    }),
    cone(0.13, 0.24, 4, {
      ...gold,
      flat: true,
      at: [x, 1.92, front + 1.05],
      turn: [0, Math.PI / 4, 0],
    }),
  ]
  return model(
    3.9,
    [
      ...blocks,
      cap(smoothFrom, top - 0.12, 0.05, { color: '#eed6a6', top: '#fbeecb' }),
      cap(top - 0.14, top + 0.36, 0.07, gold),
      // L'entrée : deux jambages, un linteau à corniche, le seuil dans l'ombre.
      box(1.5, 1.25, 0.75, { ...stone, at: [0, 0.55, front - 0.12] }),
      box(0.62, 0.95, 0.1, { color: '#3b2618', at: [0, 0.45, front + 0.25] }),
      ...[-0.46, 0.46].map((x) =>
        box(0.24, 1.05, 0.26, {
          color: '#e2bb7f',
          top: '#f7e0b0',
          at: [x, 0.5, front + 0.3],
        }),
      ),
      box(1.36, 0.2, 0.34, {
        color: '#e2bb7f',
        top: '#f7e0b0',
        at: [0, 1.1, front + 0.3],
      }),
      box(1.6, 0.1, 0.44, {
        color: '#2f8f8a',
        top: '#5cc4b5',
        at: [0, 1.25, front + 0.3],
      }),
      blob(0.1, 1, 0, {
        ...gold,
        at: [0, 1.11, front + 0.48],
        size: [1, 1, 0.4],
      }),
      ...[0, 1, 2].map((i) =>
        box(1.1 + i * 0.22, 0.12, 0.3, {
          ...stone,
          at: [0, 0.06 - i * 0.1, front + 0.52 + i * 0.24],
        }),
      ),
      ...obelisk(-1.25),
      ...obelisk(1.25),
      // Le sable monte contre les assises.
      ...ring(9, 2.75, 0.35).map(([x, z], i) =>
        blob(0.8, i, 0.05, {
          color: '#e6bf78',
          top: '#f4d996',
          at: [x, -0.24, z],
          size: [1.5, 0.42, 1.2],
        }),
      ),
    ],
    false,
    undefined,
    [
      circling(
        'vulture',
        {
          body: { color: '#4a382e', top: '#7a6350' },
          wing: { color: '#3d2f28', top: '#8a725c' },
          beak: '#e0b060',
          tip: '#1f1815',
          belly: '#8f7860',
          span: 0.74,
        },
        {
          count: 3,
          radius: 3.6,
          height: 3.3,
          speed: 0.34,
          beat: 1.6,
          size: 1.2,
        },
      ),
    ],
  )
}

export const sand = (): PropSet => ({
  tall: [saguaro(), saguaro(), palm()],
  low: [
    boulder(7, '#a8683f', '#e0ab70'),
    pricklyPear(),
    // Un crâne blanchi et ses cornes.
    model(0.4, [
      blob(
        0.19,
        2,
        0.04,
        {
          color: '#d9cbb0',
          top: '#fff8e8',
          at: [0, 0.14, 0],
          size: [0.9, 0.8, 1.3],
        },
        2,
      ),
      limb(
        [
          [0.12, 0.2, -0.08],
          [0.32, 0.26, -0.1],
          [0.42, 0.44, -0.04],
        ],
        0.05,
        0.012,
        { color: '#c9b894', top: '#f4ead0' },
      ),
      limb(
        [
          [-0.12, 0.2, -0.08],
          [-0.32, 0.26, -0.1],
          [-0.42, 0.44, -0.04],
        ],
        0.05,
        0.012,
        { color: '#c9b894', top: '#f4ead0' },
      ),
      blob(0.045, 1, 0, { color: '#4a3a2c', at: [0.09, 0.19, 0.16] }, 1),
      blob(0.045, 1, 0, { color: '#4a3a2c', at: [-0.09, 0.19, 0.16] }, 1),
    ]),
  ],
  cover: [
    pebbles('#a8683f', '#e8bd84'),
    model(
      0.25,
      blades(5, 0.26, 0.14, 0.022, { color: '#a98a45', top: '#e2cf86' }),
      true,
    ),
  ],
  // Les palmiers se serrent au bord de l'oasis.
  shore: [palm(), reeds('#7d9a45', '#d3d67a'), reeds('#5f9448', '#b5d368')],
  afloat: [lilies('#4a9455', '#a5d873', '#ffffff')],
  landmark: pyramid(),
})
