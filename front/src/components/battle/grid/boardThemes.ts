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
}

export const themeOf = (id: string | undefined): BoardTheme =>
  BOARD_THEMES[id as ThemeId] ?? BOARD_THEMES.meadow
