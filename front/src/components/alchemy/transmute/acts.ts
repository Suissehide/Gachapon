import type { AlchemyFromRarity } from '../../../constants/alchemy.constant.ts'
import type { CardRarity } from '../../../constants/card.constant.ts'

/** Raretés qu'une transmutation peut donner. */
export type TransmuteRarity = Exclude<CardRarity, 'COMMON'>
export const TRANSMUTE_TO: Record<AlchemyFromRarity, TransmuteRarity> = {
  COMMON: 'UNCOMMON',
  UNCOMMON: 'RARE',
  RARE: 'EPIC',
  EPIC: 'LEGENDARY',
}

/** Géométrie d'une gerbe : d'où partent les grains, et vers où. */
export type Spray = 'sphere' | 'crown' | 'star' | 'spiral'
/** Forme d'un grain. */
export type Grain = 'glow' | 'flake' | 'rune'

export type Family = {
  spray: Spray
  grain: Grain
  count: number
  /** Vitesse (unités/s) et freinage de l'air. */
  speed: [number, number]
  drag: number
  gravity: number
  size: [number, number]
  life: [number, number]
  /** Étirement dans le sens de la course. */
  stretch: number
  /** Retard après la détonation (s). */
  delay: number
  spin?: number
}

export type Ring = {
  /** Rayon final, épaisseur, retard, durée. */
  radius: number
  width: number
  delay: number
  duration: number
  /** Inclinaison du plan (rad). */
  tilt?: [number, number]
}

/** Liquide projeté par l'éclatement ; les nombres valent pour un grand écran. */
export type Splash = {
  /** Jets inégaux d'où part la part `grouping` des gouttes, le reste au hasard. */
  jets: number
  grouping: number
  /** Filaments qui se rompent en gouttes, gouttes, brume. */
  strands: number
  drops: number
  mist: number
  /** Grosses gouttes qui frôlent l'œil, gorgées qui traversent l'écran. */
  near: number
  gulps: number
  /** Gouttes arrachées à la surface du breuvage par le souffle. */
  heave: number
  size: number
  /** Hauteurs d'écran par s². */
  gravity: number
  /** Instants des gerbes (s après l'éclatement) ; elles se partagent les gouttes. */
  waves: number[]
}

export type Act = {
  /** Durée du gonflement de la bulle, puis silence avant l'explosion. */
  charge: number
  hush: number
  /** Temps donné à l'explosion avant de passer à la révélation. */
  after: number
  shake: number
  flash: number
  rays: number
  /** Force de l'aspiration vers la bulle pendant la montée. */
  suction: number
  /** Seconde détonation (s après la première), ou null. */
  echo: number | null
  splash: Splash
  families: Family[]
  rings: Ring[]
  /** Couronnes de runes projetées depuis la carte. */
  runes: number
}

const motes = (count: number, speed: number): Family => ({
  spray: 'sphere',
  grain: 'glow',
  count,
  speed: [0.5, speed * 1.5],
  drag: 3.6,
  gravity: -0.12,
  size: [0.03, 0.085],
  life: [0.9, 2.2],
  stretch: 0.01,
  delay: 0,
})

/**
 * Quatre transmutations, de plus en plus lourdes. Toutes soufflent une bulle au
 * bas de l'écran, chacune à sa façon — simple, sur une colonne d'eau, aspirant
 * tout, couverte de runes — puis une explosion part de la carte.
 */
export const ACTS: Record<TransmuteRarity, Act> = {
  // Une bulle enfle, crève, tout gicle.
  UNCOMMON: {
    charge: 1.5,
    hush: 0.11,
    after: 1.05,
    shake: 0.6,
    flash: 0.8,
    rays: 0.12,
    suction: 0,
    echo: null,
    runes: 0,
    rings: [{ radius: 3.2, width: 0.14, delay: 0, duration: 0.52 }],
    splash: {
      jets: 11,
      grouping: 0.5,
      strands: 30,
      drops: 162,
      mist: 176,
      near: 4,
      gulps: 9,
      heave: 60,
      size: 1.1,
      gravity: 3.6,
      waves: [0],
    },
    families: [motes(110, 7)],
  },
  // La colonne d'eau et ses bulles satellites, un éclat en étoile.
  RARE: {
    charge: 1.8,
    hush: 0.11,
    after: 1.15,
    shake: 0.85,
    flash: 1,
    rays: 0.25,
    suction: 0,
    echo: null,
    runes: 0,
    rings: [
      { radius: 4.1, width: 0.13, delay: 0, duration: 0.6 },
      {
        radius: 3.5,
        width: 0.08,
        delay: 0.05,
        duration: 0.75,
        tilt: [1.15, 0.5],
      },
      {
        radius: 3.5,
        width: 0.08,
        delay: 0.11,
        duration: 0.79,
        tilt: [1.15, -0.5],
      },
    ],
    splash: {
      jets: 7,
      grouping: 0.82,
      strands: 39,
      drops: 176,
      mist: 230,
      near: 4,
      gulps: 9,
      heave: 70,
      size: 0.95,
      gravity: 3.4,
      waves: [0],
    },
    families: [
      {
        spray: 'star',
        grain: 'glow',
        count: 210,
        speed: [3, 26],
        drag: 5.0,
        gravity: 0,
        size: [0.03, 0.075],
        life: [0.5, 1.2],
        stretch: 0.075,
        delay: 0,
      },
      motes(130, 8),
    ],
  },
  // L'implosion : tout est aspiré, la bulle se contracte, deux coups.
  EPIC: {
    charge: 2.1,
    hush: 0.14,
    after: 1.35,
    shake: 1.25,
    flash: 1.25,
    rays: 0.45,
    suction: 1,
    echo: 0.2,
    runes: 1,
    rings: [
      { radius: 4.7, width: 0.16, delay: 0, duration: 0.6 },
      { radius: 3.7, width: 0.06, delay: 0.04, duration: 0.83, tilt: [1.3, 0] },
      { radius: 6.0, width: 0.11, delay: 0.2, duration: 0.71 },
    ],
    splash: {
      jets: 9,
      grouping: 0.55,
      strands: 49,
      drops: 230,
      mist: 270,
      near: 5,
      gulps: 14,
      heave: 100,
      size: 0.95,
      gravity: 3,
      waves: [0, 0.2],
    },
    families: [
      {
        spray: 'sphere',
        grain: 'glow',
        count: 260,
        speed: [3, 27],
        drag: 4.8,
        gravity: 0,
        size: [0.03, 0.08],
        life: [0.5, 1.3],
        stretch: 0.06,
        delay: 0,
      },
      {
        spray: 'spiral',
        grain: 'glow',
        count: 200,
        speed: [3, 18],
        drag: 3.9,
        gravity: 0,
        size: [0.04, 0.1],
        life: [0.7, 1.7],
        stretch: 0.03,
        delay: 0.2,
        spin: -2.2,
      },
      {
        spray: 'sphere',
        grain: 'rune',
        count: 26,
        speed: [3, 14],
        drag: 3.6,
        gravity: -0.2,
        size: [0.13, 0.24],
        life: [0.9, 1.7],
        stretch: 0,
        delay: 0.03,
      },
      motes(150, 9),
    ],
  },
  // Le Grand Œuvre : breuvage d'or, bulle gravée de runes, feuilles d'or.
  LEGENDARY: {
    charge: 2.6,
    hush: 0.17,
    after: 1.55,
    shake: 1.7,
    flash: 1.6,
    rays: 0.85,
    suction: 0.8,
    echo: 0.24,
    runes: 2,
    rings: [
      { radius: 5.5, width: 0.19, delay: 0, duration: 0.64 },
      {
        radius: 4.1,
        width: 0.08,
        delay: 0.04,
        duration: 0.9,
        tilt: [1.2, 0.6],
      },
      {
        radius: 4.1,
        width: 0.08,
        delay: 0.09,
        duration: 0.94,
        tilt: [1.2, -0.6],
      },
      { radius: 7.2, width: 0.13, delay: 0.24, duration: 0.75 },
    ],
    splash: {
      jets: 10,
      grouping: 0.6,
      strands: 46,
      drops: 202,
      mist: 202,
      near: 5,
      gulps: 18,
      heave: 130,
      size: 1.2,
      gravity: 4.2,
      waves: [0, 0.24],
    },
    families: [
      {
        spray: 'sphere',
        grain: 'glow',
        count: 380,
        speed: [3, 33],
        drag: 4.9,
        gravity: 0,
        size: [0.03, 0.085],
        life: [0.5, 1.5],
        stretch: 0.075,
        delay: 0,
      },
      {
        spray: 'star',
        grain: 'glow',
        count: 200,
        speed: [4, 26],
        drag: 4.2,
        gravity: 0,
        size: [0.035, 0.09],
        life: [0.6, 1.5],
        stretch: 0.06,
        delay: 0.24,
      },
      {
        spray: 'crown',
        grain: 'flake',
        count: 130,
        speed: [3, 16],
        drag: 3.4,
        gravity: 3.4,
        size: [0.05, 0.12],
        life: [1.4, 2.6],
        stretch: 0,
        delay: 0.02,
      },
      {
        spray: 'sphere',
        grain: 'rune',
        count: 34,
        speed: [3, 16],
        drag: 3.5,
        gravity: -0.2,
        size: [0.14, 0.27],
        life: [1, 2.1],
        stretch: 0,
        delay: 0.03,
      },
      motes(200, 10),
    ],
  },
}

/** Les ingrédients plongent dans le chaudron entre ces deux instants (s). */
export const DIVE: [number, number] = [0.1, 1.5]
/** Plongée d'une carte (s). */
export const DIVE_EACH = 0.45
/** Le breuvage monte du bas de l'écran, puis la bulle commence à gonfler. */
export const RISE_AT = 1.2
export const CHARGE_AT = 1.65
/** Un clic accélère tout ce qui reste, chaudron de la page compris. */
export const HURRY = 2.6
export const tempo = { speed: 1 }
