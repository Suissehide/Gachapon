// Le décor d'un plateau. Un thème ne change aucune règle : seulement le
// relief, la lumière, ce qui remplit les creux et ce qui pousse autour.
// Les modèles de chaque décor sont dans `scenery/props/`.
import type { LiquidColors, LiquidKind } from './scenery/materials.ts'
import type { CoursePoint, Waters } from './scenery/waters.ts'

export type ThemeId =
  | 'meadow'
  | 'lava'
  | 'water'
  | 'crystal'
  | 'snow'
  | 'sand'
  | 'stone'
  | 'shadow'
  | 'forest'
  | 'swamp'
  | 'abyss'
  | 'storm'
  | 'sanctuary'
  | 'throne'
  | 'forge'
  | 'harbor'
  | 'canopy'
  | 'monolith'

/** Ce qui flotte dans l'air du décor. */
export type Motes = {
  color: string
  count: number
  size: number
  /** Vitesse verticale : négative, ça tombe (neige) ; positive, ça monte (braises). */
  rise: number
  /** Dérive horizontale. */
  drift: number
  glow?: boolean
  /** De la pluie : des traits penchés au lieu de points. */
  rain?: boolean
}

export type BoardTheme = {
  id: ThemeId
  /** Sol du pourtour : deux teintes mêlées par le bruit. */
  land: readonly [string, string]
  /** Flanc des falaises, en strates. */
  cliff: readonly [string, string]
  /** Bord de l'eau, de la lave ou du vide. */
  shore: string
  /** Hauteur du terrain au large ; sous le liquide, le plateau est une île. */
  outer: number
  /** Sol de roche au trait net, sans dégradé : sa lueur au ras du liquide. */
  rock?: number
  /** Sous la mer : la lumière ondule sur le sol. */
  caustics?: number
  /** Relief du terrain au large. */
  hills: number
  liquid: LiquidKind
  /** Lacs et rivières creusés autour du plateau, quand il n'est pas une île. */
  waters?: Waters
  liquidColors: LiquidColors
  /** Case neutre, entre les deux camps. */
  tile: string
  /** Grain des cases. */
  tileGrain: number
  /** Dalle d'une case bloquée. */
  slab: string
  sun: { color: string; power: number }
  sky: { above: string; below: string; power: number }
  /** Brume du lointain, et couleur du bord de l'écran. */
  haze: string
  /** Force des ombres de nuages qui passent : 0 sous terre ou de nuit. */
  clouds: number
  /** Des nappes de brume, ou de neige soufflée, au ras du sol. */
  mist?: { color: string; opacity: number; drift: number }
  /** Les trajets gardés libres où roulent les buissons secs. */
  trails?: readonly (readonly CoursePoint[])[]
  /** Couverture basse au mètre carré : herbe, cailloux, éclats. */
  cover: number
  /** Nombre de grands éléments tentés : une forêt, ou un désert. */
  woods: number
  motes: Motes
}

export const BOARD_THEMES: Record<ThemeId, BoardTheme> = {
  meadow: {
    id: 'meadow',
    land: ['#7fb04a', '#a8c95a'],
    cliff: ['#9a6b45', '#c08d5c'],
    shore: '#dcc48b',
    outer: -0.5,
    hills: 0.75,
    liquid: 'water',
    waters: {
      courses: [
        [
          [62, 17, 1.5],
          [55, 7, 1.4],
          [28, 3.4, 1.3],
          [-10, 2.7, 1.2],
          [-48, 2.7, 1.7],
          [-88, 2.7, 1.3],
          [-125, 2.9, 1],
          [-158, 5.5, 1.3],
          [-172, 16, 1.6],
        ],
        [
          [-66, 17, 1.2],
          [-78, 18, 3.1],
          [-90, 20, 3.6],
          [-101, 17, 1.8],
          [-110, 19, 1.4],
        ],
        [
          [96, 13, 3],
          [84, 16, 4],
        ],
      ],
      bridge: 0.76,
    },
    liquidColors: { shallow: '#6fd0d4', deep: '#2f8fb8', glint: '#f4ffff' },
    tile: '#e9dfc8',
    tileGrain: 0.14,
    slab: '#a59c88',
    sun: { color: '#fff0d2', power: 2.7 },
    sky: { above: '#dcefff', below: '#a8b46a', power: 1.35 },
    haze: '#cfe8dc',
    clouds: 0.2,
    cover: 1.5,
    woods: 260,
    motes: { color: '#fff6c9', count: 40, size: 0.09, rise: 0.12, drift: 0.35 },
  },
  lava: {
    id: 'lava',
    rock: 0.7,
    land: ['#45434f', '#66636f'],
    cliff: ['#2b2933', '#4d4854'],
    shore: '#d9582c',
    outer: -1.7,
    hills: 1.5,
    liquid: 'lava',
    liquidColors: { shallow: '#f0702f', deep: '#c2412a', glint: '#ffc65e' },
    tile: '#cfc0b8',
    tileGrain: 0.2,
    slab: '#3b3943',
    sun: { color: '#ffd9b8', power: 2.3 },
    sky: { above: '#e8cfca', below: '#e8805a', power: 1.35 },
    haze: '#8a4030',
    clouds: 0,
    cover: 0.5,
    woods: 420,
    motes: {
      color: '#ffb066',
      count: 45,
      size: 0.08,
      rise: 0.75,
      drift: 0.4,
      glow: true,
    },
  },
  water: {
    id: 'water',
    land: ['#ecd9a4', '#f5e8c0'],
    cliff: ['#b79a6c', '#dcc391'],
    shore: '#d9bf86',
    outer: -1.9,
    hills: 1.7,
    liquid: 'water',
    liquidColors: { shallow: '#5fe0d6', deep: '#1277b0', glint: '#ffffff' },
    tile: '#efe8d6',
    tileGrain: 0.13,
    slab: '#8faea8',
    sun: { color: '#fff3d6', power: 2.8 },
    sky: { above: '#d6f1ff', below: '#7fd0d0', power: 1.35 },
    haze: '#a9e0ea',
    clouds: 0.14,
    cover: 0.35,
    woods: 300,
    motes: { color: '#ffffff', count: 30, size: 0.08, rise: 0.2, drift: 0.5 },
  },
  crystal: {
    id: 'crystal',
    rock: 0.55,
    land: ['#6d5ca6', '#8b78c4'],
    cliff: ['#3b2d6b', '#5f4d99'],
    shore: '#7fd6ea',
    outer: -1.9,
    hills: 1.6,
    liquid: 'void',
    liquidColors: { shallow: '#5a43a8', deep: '#1a1140', glint: '#8cf0ff' },
    tile: '#ded5f2',
    tileGrain: 0.14,
    slab: '#6656a0',
    sun: { color: '#fff4f2', power: 2.5 },
    sky: { above: '#e4ddff', below: '#6ad8f0', power: 1.35 },
    haze: '#3a2a78',
    clouds: 0,
    cover: 0.6,
    woods: 420,
    motes: {
      color: '#9df3ff',
      count: 70,
      size: 0.09,
      rise: 0.25,
      drift: 0.25,
      glow: true,
    },
  },
  snow: {
    id: 'snow',
    land: ['#eaf3fb', '#ffffff'],
    cliff: ['#7f9db8', '#b4cde0'],
    shore: '#d3e8f5',
    outer: -0.45,
    hills: 0.95,
    liquid: 'ice',
    waters: {
      courses: [
        [
          [80, 16, 1.6],
          [66, 6.5, 2.6],
          [48, 4.8, 2.6],
          [20, 4.4, 1.2],
          [-15, 3, 1],
          [-50, 3, 1.1],
          [-85, 3.6, 2.2],
          [-115, 4.6, 2.4],
          [-140, 9, 1.4],
          [-150, 18, 1.6],
        ],
        [
          [-66, 17, 1.2],
          [-78, 18, 3.1],
          [-90, 20, 3.6],
          [-101, 17, 1.8],
          [-110, 19, 1.4],
        ],
      ],
      bridge: 0.55,
    },
    liquidColors: { shallow: '#bfe6f5', deep: '#5fa9cf', glint: '#ffffff' },
    tile: '#dfeaf3',
    tileGrain: 0.1,
    slab: '#a9c4d8',
    sun: { color: '#fff1dc', power: 2.2 },
    sky: { above: '#cfe4ff', below: '#b9d2ea', power: 1.5 },
    haze: '#dcebf6',
    clouds: 0.16,
    mist: { color: '#ffffff', opacity: 0.3, drift: 1.1 },
    cover: 0.25,
    woods: 230,
    motes: { color: '#ffffff', count: 160, size: 0.09, rise: -0.7, drift: 0.5 },
  },
  sand: {
    id: 'sand',
    land: ['#e8c47e', '#f3d99c'],
    cliff: ['#b9764a', '#dda468'],
    shore: '#cfae6a',
    outer: -0.42,
    hills: 1.05,
    liquid: 'water',
    waters: {
      courses: [
        [
          [-4, 14, 1.8],
          [-10, 7, 2],
          [-36, 4, 2.6],
          [-62, 3.9, 2.4],
          [-92, 3.6, 1.4],
          [-122, 4.6, 1.1],
          [-142, 14, 1.6],
        ],
        [
          [72, 9, 2.6],
          [58, 10, 3],
        ],
        [
          [-66, 19, 1.2],
          [-78, 20, 3.1],
          [-90, 22, 3.6],
          [-101, 19, 1.8],
          [-110, 21, 1.4],
        ],
      ],
    },
    liquidColors: { shallow: '#63d3b8', deep: '#1f8a96', glint: '#f6fff4' },
    tile: '#f3e6c6',
    tileGrain: 0.16,
    slab: '#bf8d5c',
    sun: { color: '#ffe9bd', power: 3 },
    sky: { above: '#ffeecb', below: '#e0a868', power: 1.2 },
    haze: '#f6dfae',
    clouds: 0.13,
    trails: [
      [
        [196, 15, 0.45],
        [206, 6, 0.45],
        [232, 1.1, 0.45],
        [262, 0.7, 0.45],
        [296, 0.8, 0.45],
        [330, 1.2, 0.45],
        [356, 2.6, 0.45],
        [385, 6, 0.45],
        [400, 15, 0.45],
      ],
      [
        [176, 15, 0.45],
        [166, 8, 0.45],
        [150, 7, 0.45],
        [120, 6.5, 0.45],
        [95, 3.6, 0.45],
        [70, 2.6, 0.45],
        [45, 3.4, 0.45],
        [32, 14, 0.45],
      ],
    ],
    cover: 0.35,
    woods: 120,
    motes: { color: '#f8e3b0', count: 60, size: 0.07, rise: 0.05, drift: 1.4 },
  },
  stone: {
    id: 'stone',
    land: ['#83a052', '#b2b873'],
    cliff: ['#77716f', '#a49c94'],
    shore: '#8a8f6c',
    outer: -0.45,
    hills: 0.7,
    liquid: 'water',
    waters: {
      courses: [
        [
          [88, 16, 1.4],
          [78, 5.5, 1.3],
          [48, 3.4, 1.2],
          [12, 3, 1.1],
          [-25, 3.2, 1.2],
          [-58, 4.2, 2.6],
          [-85, 5, 2],
          [-115, 7, 1.3],
          [-125, 18, 1.8],
        ],
        [
          [-66, 17, 1.2],
          [-78, 18, 3.1],
          [-90, 20, 3.6],
          [-101, 17, 1.8],
          [-110, 19, 1.4],
        ],
      ],
      bridge: 0.34,
    },
    liquidColors: { shallow: '#7fb8a4', deep: '#2f6a70', glint: '#e8fff2' },
    tile: '#dcd7cd',
    tileGrain: 0.2,
    slab: '#8d8880',
    sun: { color: '#ffe8c6', power: 2.6 },
    sky: { above: '#dde6f5', below: '#8f8f78', power: 1.35 },
    haze: '#cdd6d2',
    clouds: 0.2,
    cover: 0.8,
    woods: 170,
    motes: { color: '#fff2cf', count: 40, size: 0.07, rise: 0.08, drift: 0.3 },
  },
  shadow: {
    id: 'shadow',
    land: ['#425f68', '#74988f'],
    cliff: ['#272f42', '#566079'],
    shore: '#33465a',
    outer: -0.6,
    hills: 1.05,
    liquid: 'water',
    waters: {
      courses: [
        [
          [100, 15, 2.6],
          [88, 5.5, 2.4],
          [60, 3.6, 1.8],
          [25, 3.2, 1.1],
          [-15, 2.8, 1],
          [-55, 2.8, 1.3],
          [-90, 3, 1.6],
          [-122, 3, 1],
          [-150, 7, 1.4],
          [-160, 17, 1.8],
        ],
        [
          [-66, 17, 1.2],
          [-78, 18, 3.1],
          [-90, 20, 3.6],
          [-101, 17, 1.8],
          [-110, 19, 1.4],
        ],
      ],
      bridge: 0.78,
    },
    liquidColors: { shallow: '#5fb0c4', deep: '#23567f', glint: '#b9dcf2' },
    tile: '#c6cfcd',
    tileGrain: 0.2,
    slab: '#4f5c61',
    sun: { color: '#dfe8ff', power: 2.3 },
    sky: { above: '#a9c2e0', below: '#33524e', power: 1.15 },
    haze: '#1a2c36',
    clouds: 0,
    mist: { color: '#a9cfe0', opacity: 0.38, drift: 0.25 },
    cover: 0.9,
    woods: 170,
    motes: {
      color: '#8dffcf',
      count: 60,
      size: 0.1,
      rise: 0.12,
      drift: 0.35,
      glow: true,
    },
  },
  forest: {
    id: 'forest',
    land: ['#33604a', '#5f8a4c'],
    cliff: ['#54402f', '#8a6b4a'],
    shore: '#8a7a4e',
    outer: -0.5,
    hills: 0.95,
    liquid: 'water',
    waters: {
      courses: [
        [
          [112, 15, 1.4],
          [98, 6, 1.3],
          [70, 3.6, 1.1],
          [34, 3, 1],
          [-8, 2.8, 1.1],
          [-44, 3, 1.9],
          [-80, 2.9, 1.1],
          [-118, 3.4, 1.2],
          [-146, 8, 1.4],
          [-158, 17, 1.6],
        ],
        [
          [-66, 17, 1.2],
          [-78, 18, 3.1],
          [-90, 20, 3.6],
          [-101, 17, 1.8],
          [-110, 19, 1.4],
        ],
      ],
      bridge: 0.6,
    },
    liquidColors: { shallow: '#4fc9b4', deep: '#17566b', glint: '#d6fff2' },
    tile: '#dcd9bd',
    tileGrain: 0.16,
    slab: '#6f6a52',
    sun: { color: '#e9f0c4', power: 1.95 },
    sky: { above: '#8fd0d6', below: '#3f7060', power: 1.35 },
    haze: '#7fae94',
    clouds: 0.3,
    mist: { color: '#cfeed8', opacity: 0.2, drift: 0.3 },
    cover: 2,
    woods: 300,
    motes: {
      color: '#d9ff9a',
      count: 70,
      size: 0.1,
      rise: 0.1,
      drift: 0.3,
      glow: true,
    },
  },
  swamp: {
    id: 'swamp',
    land: ['#5d6b38', '#8f9350'],
    cliff: ['#4a3d2c', '#7a6a48'],
    shore: '#6b6238',
    outer: -0.5,
    hills: 0.6,
    liquid: 'water',
    waters: {
      courses: [
        [
          [84, 15, 2],
          [66, 5.5, 2.4],
          [36, 3.8, 2.2],
          [4, 3.3, 1.6],
          [-32, 3.4, 2],
          [-66, 3.6, 2.4],
          [-100, 3.4, 1.8],
          [-134, 4.4, 2.2],
          [-164, 7, 2],
          [-176, 16, 2],
        ],
        [
          [150, 8, 2.2],
          [139, 9.5, 2.6],
        ],
        [
          [-66, 17, 1.2],
          [-78, 18, 3.1],
          [-90, 20, 4.4],
          [-101, 17, 1.8],
          [-110, 19, 1.4],
        ],
      ],
    },
    liquidColors: { shallow: '#a3b35a', deep: '#3f6650', glint: '#eef2b8' },
    tile: '#dcd6b4',
    tileGrain: 0.2,
    slab: '#6b6448',
    sun: { color: '#ffe7a8', power: 2.2 },
    sky: { above: '#d3dcae', below: '#6b7040', power: 1.3 },
    haze: '#a8ae7c',
    clouds: 0.12,
    mist: { color: '#e0e6b8', opacity: 0.34, drift: 0.22 },
    cover: 1.3,
    woods: 190,
    motes: { color: '#e6ff8a', count: 60, size: 0.08, rise: 0.08, drift: 0.2 },
  },
  abyss: {
    id: 'abyss',
    land: ['#5f93ad', '#a5cfd0'],
    cliff: ['#2b4568', '#547fa0'],
    shore: '#5fd0d0',
    outer: -1.1,
    hills: 1.5,
    caustics: 0.34,
    liquid: 'mist',
    liquidColors: { shallow: '#1f6f9c', deep: '#0b2347', glint: '#6fe0e6' },
    tile: '#c9dfe0',
    tileGrain: 0.14,
    slab: '#4f7590',
    sun: { color: '#cdf3ff', power: 2.2 },
    sky: { above: '#8fd6f0', below: '#2f6a9c', power: 1.45 },
    haze: '#14406b',
    clouds: 0,
    cover: 0.8,
    woods: 420,
    motes: {
      color: '#c4f6ff',
      count: 90,
      size: 0.1,
      rise: 0.55,
      drift: 0.12,
      glow: true,
    },
  },
  storm: {
    id: 'storm',
    land: ['#4d6155', '#7b8a72'],
    cliff: ['#333b48', '#667282'],
    shore: '#57636a',
    outer: -0.55,
    hills: 1.2,
    liquid: 'water',
    waters: {
      courses: [
        [
          [92, 16, 1.8],
          [80, 6, 1.9],
          [52, 4, 1.7],
          [18, 3.4, 1.4],
          [-20, 3, 1.3],
          [-56, 3.4, 2.1],
          [-92, 3.8, 1.8],
          [-124, 5, 1.4],
          [-140, 16, 1.8],
        ],
        [
          [-66, 17, 1.2],
          [-78, 18, 3.1],
          [-90, 20, 3.6],
          [-101, 17, 1.8],
          [-110, 19, 1.4],
        ],
      ],
      bridge: 0.5,
    },
    liquidColors: { shallow: '#7fa6b4', deep: '#2b4a63', glint: '#eaf6ff' },
    tile: '#c8cfd2',
    tileGrain: 0.2,
    slab: '#59636e',
    sun: { color: '#d6e4f5', power: 1.9 },
    sky: { above: '#a3b8cc', below: '#4a5a5c', power: 1.4 },
    haze: '#5b6b7c',
    clouds: 0.38,
    mist: { color: '#c3d2dc', opacity: 0.3, drift: 2.2 },
    cover: 1,
    woods: 190,
    motes: {
      color: '#d6ecff',
      count: 260,
      size: 0.5,
      rise: -9,
      drift: 3.4,
      rain: true,
    },
  },
  sanctuary: {
    id: 'sanctuary',
    land: ['#86ac52', '#bccb74'],
    cliff: ['#85807a', '#b9b3a6'],
    shore: '#ddd2b0',
    outer: -0.48,
    hills: 0.6,
    liquid: 'water',
    waters: {
      courses: [
        [
          [78, 16, 1.4],
          [66, 6, 1.4],
          [38, 3.4, 1.2],
          [6, 2.9, 1.1],
          [-28, 3.2, 1.6],
          [-62, 4, 2.6],
          [-94, 3.6, 1.6],
          [-126, 4, 1.2],
          [-146, 9, 1.4],
          [-158, 17, 1.6],
        ],
        [
          [-66, 17, 1.2],
          [-78, 18, 3.1],
          [-90, 20, 3.6],
          [-101, 17, 1.8],
          [-110, 19, 1.4],
        ],
      ],
      bridge: 0.4,
    },
    liquidColors: { shallow: '#8fdccb', deep: '#3a8f9c', glint: '#ffffff' },
    tile: '#ece6d8',
    tileGrain: 0.12,
    slab: '#a39e92',
    sun: { color: '#ffeede', power: 2.6 },
    sky: { above: '#ffe6ee', below: '#a5b06a', power: 1.35 },
    haze: '#f3dfe2',
    clouds: 0.14,
    cover: 1.4,
    woods: 200,
    motes: { color: '#ffd3de', count: 60, size: 0.09, rise: -0.25, drift: 0.6 },
  },
  throne: {
    id: 'throne',
    rock: 0.3,
    land: ['#cfc8da', '#f2edf4'],
    cliff: ['#9a90b4', '#cfc6dc'],
    shore: '#ffd98a',
    outer: -1.9,
    hills: 1.65,
    liquid: 'mist',
    liquidColors: { shallow: '#ffffff', deep: '#a9c1f0', glint: '#fff1dc' },
    tile: '#f1ecf6',
    tileGrain: 0.1,
    slab: '#b9b0cc',
    sun: { color: '#fff0c9', power: 2.5 },
    sky: { above: '#e4efff', below: '#c9c0ea', power: 1.35 },
    haze: '#cfe0f8',
    clouds: 0,
    mist: { color: '#ffffff', opacity: 0.4, drift: 0.5 },
    cover: 0.6,
    woods: 400,
    motes: {
      color: '#ffe9a0',
      count: 60,
      size: 0.1,
      rise: 0.3,
      drift: 0.2,
      glow: true,
    },
  },
  forge: {
    id: 'forge',
    rock: 0.5,
    land: ['#6b4a45', '#9a7061'],
    cliff: ['#4a2f30', '#7d4d42'],
    shore: '#ffb03a',
    outer: -0.45,
    hills: 0.6,
    liquid: 'lava',
    waters: {
      courses: [
        [
          [70, 14, 0.9],
          [58, 6, 0.9],
          [26, 3.2, 0.8],
          [-12, 2.8, 0.85],
          [-50, 2.9, 1.2],
          [-88, 2.8, 0.85],
          [-126, 3.2, 0.8],
          [-156, 6, 0.9],
          [-168, 16, 1],
        ],
        [
          [-66, 17, 1],
          [-78, 18, 2.2],
          [-90, 20, 2.6],
          [-101, 17, 1.3],
          [-110, 19, 1],
        ],
        [
          [98, 13, 2],
          [84, 15, 2.6],
        ],
      ],
      bridge: 0.76,
    },
    liquidColors: { shallow: '#ff9a24', deep: '#e8620e', glint: '#ffe08a' },
    tile: '#dccbbd',
    tileGrain: 0.18,
    slab: '#51404a',
    sun: { color: '#ffdcae', power: 2.5 },
    sky: { above: '#f0d6cc', below: '#ff9a4a', power: 1.35 },
    haze: '#7a3b34',
    clouds: 0,
    cover: 0.35,
    woods: 95,
    motes: {
      color: '#ff9a3a',
      count: 60,
      size: 0.055,
      rise: 0.9,
      drift: 0.3,
      glow: true,
    },
  },
  harbor: {
    id: 'harbor',
    rock: 0.12,
    land: ['#6f8796', '#a9bcc0'],
    cliff: ['#3d5062', '#6b8292'],
    shore: '#e4f6f2',
    outer: -1.95,
    hills: 1.6,
    liquid: 'water',
    liquidColors: { shallow: '#5fd4d2', deep: '#2478a6', glint: '#ffffff' },
    tile: '#e9ecea',
    tileGrain: 0.13,
    slab: '#6c8391',
    sun: { color: '#fff2dc', power: 2.7 },
    sky: { above: '#dcecff', below: '#7fb8c8', power: 1.35 },
    haze: '#b6dbe8',
    clouds: 0.16,
    mist: { color: '#ffffff', opacity: 0.22, drift: 0.7 },
    cover: 0.55,
    woods: 330,
    motes: { color: '#ffffff', count: 40, size: 0.08, rise: 0.15, drift: 0.9 },
  },
  canopy: {
    id: 'canopy',
    rock: 0,
    land: ['#7f9c38', '#bcd25c'],
    cliff: ['#4f3422', '#8f6440'],
    shore: '#8f6a3e',
    outer: -1.95,
    hills: 1.75,
    liquid: 'clouds',
    liquidColors: { shallow: '#f4faec', deep: '#b9d9c4', glint: '#ffffff' },
    tile: '#efe6cc',
    tileGrain: 0.14,
    slab: '#8a6a48',
    sun: { color: '#fff0c0', power: 2.8 },
    sky: { above: '#eaffdc', below: '#a8c860', power: 1.35 },
    haze: '#cdeaa8',
    clouds: 0.2,
    mist: { color: '#f6ffd8', opacity: 0.3, drift: 0.35 },
    cover: 1.8,
    woods: 420,
    motes: {
      color: '#ffd76a',
      count: 60,
      size: 0.09,
      rise: 0.14,
      drift: 0.25,
      glow: true,
    },
  },
  monolith: {
    id: 'monolith',
    rock: 0.1,
    land: ['#b56a3c', '#e0a562'],
    cliff: ['#7d3f2a', '#c4774c'],
    shore: '#ffe2b0',
    outer: -0.45,
    hills: 1.1,
    liquid: 'water',
    waters: {
      courses: [
        [
          [84, 16, 1.6],
          [70, 6, 1.5],
          [38, 3.4, 1.3],
          [0, 2.9, 1.2],
          [-40, 2.9, 1.8],
          [-80, 2.7, 1.3],
          [-120, 3, 1.1],
          [-150, 6, 1.4],
          [-166, 16, 1.7],
        ],
        [
          [-66, 17, 1.2],
          [-78, 18, 3.1],
          [-90, 20, 3.6],
          [-101, 17, 1.8],
          [-110, 19, 1.4],
        ],
      ],
      bridge: 0.77,
    },
    liquidColors: { shallow: '#58d8c4', deep: '#1f7f8c', glint: '#f0fff8' },
    tile: '#f0dfc6',
    tileGrain: 0.16,
    slab: '#94694e',
    sun: { color: '#ffe3b4', power: 2.8 },
    sky: { above: '#ffeedd', below: '#d98a50', power: 1.3 },
    haze: '#f0cfa0',
    clouds: 0.16,
    cover: 0.9,
    woods: 200,
    motes: {
      color: '#9dffe6',
      count: 45,
      size: 0.08,
      rise: 0.2,
      drift: 0.25,
      glow: true,
    },
  },
}

export const themeOf = (id: string | undefined): BoardTheme =>
  BOARD_THEMES[id as ThemeId] ?? BOARD_THEMES.meadow
