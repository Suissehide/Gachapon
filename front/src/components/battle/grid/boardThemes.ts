// Le décor d'un plateau. Un thème ne change aucune règle : seulement les
// couleurs du terrain, ce qui pousse autour et la forme des obstacles.

export type PropKind =
  | 'tree'
  | 'dead'
  | 'reed'
  | 'crystal'
  | 'pine'
  | 'cactus'
  | 'column'
  | 'tomb'
export type ObstacleKind = 'rock' | 'crystal' | 'ice' | 'pillar' | 'stele'

export type BoardTheme = {
  /** Dessus de la terre, autour des cases. */
  land: string
  /** Flanc du socle. */
  cliff: string
  /** Ce qui remplit les vides : herbe basse, eau, lave, néant. */
  gap: string
  /** Vrai si le vide luit de lui-même (lave, néant). */
  gapGlows?: boolean
  /** Case neutre, entre les deux camps. */
  tile: string
  /** Dalle d'une case bloquée, et ce qui la bloque. */
  slab: string
  rock: string
  obstacle: ObstacleKind
  /** Ce qui pousse sur le pourtour, et ses deux teintes. */
  prop: PropKind
  propColors: readonly [string, string]
  trunk: string
}

const MEADOW: BoardTheme = {
  land: '#cfe0b3',
  cliff: '#c9a888',
  gap: '#b4cf96',
  tile: '#f1ebdf',
  slab: '#a9a0bd',
  rock: '#b9b1c9',
  obstacle: 'rock',
  prop: 'tree',
  propColors: ['#f6b34a', '#f48fb1'],
  trunk: '#6b587f',
}

export const BOARD_THEMES: Record<string, BoardTheme> = {
  meadow: MEADOW,
  lava: {
    land: '#5b4a52',
    cliff: '#3a2f37',
    gap: '#f2682c',
    gapGlows: true,
    tile: '#d9cfc8',
    slab: '#4a3d45',
    rock: '#2f262d',
    obstacle: 'rock',
    prop: 'dead',
    propColors: ['#2f262d', '#f2682c'],
    trunk: '#2f262d',
  },
  water: {
    land: '#e9dcb4',
    cliff: '#b89f77',
    gap: '#6fc3e0',
    tile: '#f3efe2',
    slab: '#7fa7a6',
    rock: '#8fb8b4',
    obstacle: 'rock',
    prop: 'reed',
    propColors: ['#5fa56b', '#f08a7b'],
    trunk: '#4d8a59',
  },
  crystal: {
    land: '#8a7bb8',
    cliff: '#5a4a86',
    gap: '#352659',
    tile: '#e6defa',
    slab: '#6c5ca0',
    rock: '#7de3e8',
    obstacle: 'crystal',
    prop: 'crystal',
    propColors: ['#7de3e8', '#f39be0'],
    trunk: '#5a4a86',
  },
  snow: {
    land: '#f3f8fc',
    cliff: '#a9bfd1',
    gap: '#c5e4f5',
    tile: '#ffffff',
    slab: '#b7d3e6',
    rock: '#cfe9f7',
    obstacle: 'ice',
    prop: 'pine',
    propColors: ['#4f8f8a', '#f3f8fc'],
    trunk: '#6b5a4d',
  },
  sand: {
    land: '#f0dca6',
    cliff: '#cfa56c',
    gap: '#e3c88a',
    tile: '#faf3dc',
    slab: '#c79a63',
    rock: '#d6a873',
    obstacle: 'rock',
    prop: 'cactus',
    propColors: ['#6fae6a', '#f08a7b'],
    trunk: '#6fae6a',
  },
  stone: {
    land: '#c9c6d2',
    cliff: '#8d8a99',
    gap: '#a5a2b0',
    tile: '#efedf3',
    slab: '#8d8a99',
    rock: '#e4e1ea',
    obstacle: 'pillar',
    prop: 'column',
    propColors: ['#e4e1ea', '#cfcbd9'],
    trunk: '#b5b1c2',
  },
  shadow: {
    land: '#4a4063',
    cliff: '#2b2440',
    gap: '#1b1530',
    gapGlows: true,
    tile: '#d8d2e8',
    slab: '#3a3152',
    rock: '#9a8fc0',
    obstacle: 'stele',
    prop: 'tomb',
    propColors: ['#9a8fc0', '#6f63a0'],
    trunk: '#2b2440',
  },
}

export const themeOf = (id: string | undefined): BoardTheme =>
  (id && BOARD_THEMES[id]) || MEADOW
