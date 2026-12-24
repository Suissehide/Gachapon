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
  /** Grosses gouttes qui frôlent l'œil, et celles qui s'écrasent sur l'écran. */
  near: number
  glass: number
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
  speed: [0.5, speed],
  drag: 2.6,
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
    hush: 0.05,
    after: 1.15,
    shake: 0.35,
    flash: 0.8,
    rays: 0.12,
    suction: 0,
    echo: null,
    runes: 0,
    rings: [{ radius: 2.7, width: 0.09, delay: 0, duration: 0.7 }],
    splash: {
      jets: 11,
      grouping: 0.5,
      strands: 22,
      drops: 120,
      mist: 130,
      near: 4,
      glass: 5,
      size: 1.1,
      gravity: 3.6,
      waves: [0],
    },
    families: [motes(110, 7)],
  },
  // La colonne d'eau et ses bulles satellites, un éclat en étoile.
  RARE: {
    charge: 1.8,
    hush: 0.06,
    after: 1.25,
    shake: 0.55,
    flash: 1,
    rays: 0.25,
    suction: 0,
    echo: null,
    runes: 0,
    rings: [
      { radius: 3.4, width: 0.08, delay: 0, duration: 0.8 },
      { radius: 2.9, width: 0.05, delay: 0.05, duration: 1, tilt: [1.15, 0.5] },
      {
        radius: 2.9,
        width: 0.05,
        delay: 0.11,
        duration: 1.05,
        tilt: [1.15, -0.5],
      },
    ],
    splash: {
      jets: 7,
      grouping: 0.82,
      strands: 29,
      drops: 130,
      mist: 170,
      near: 4,
      glass: 5,
      size: 0.95,
      gravity: 3.4,
      waves: [0],
    },
    families: [
      {
        spray: 'star',
        grain: 'glow',
        count: 210,
        speed: [3, 17],
        drag: 3.6,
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
    hush: 0.12,
    after: 1.4,
    shake: 0.9,
    flash: 1.25,
    rays: 0.45,
    suction: 1,
    echo: 0.2,
    runes: 1,
    rings: [
      { radius: 3.9, width: 0.1, delay: 0, duration: 0.8 },
      { radius: 3.1, width: 0.04, delay: 0.04, duration: 1.1, tilt: [1.3, 0] },
      { radius: 5, width: 0.07, delay: 0.2, duration: 0.95 },
    ],
    splash: {
      jets: 9,
      grouping: 0.55,
      strands: 36,
      drops: 170,
      mist: 200,
      near: 5,
      glass: 6,
      size: 0.95,
      gravity: 3,
      waves: [0, 0.2],
    },
    families: [
      {
        spray: 'sphere',
        grain: 'glow',
        count: 260,
        speed: [3, 18],
        drag: 3.4,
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
        speed: [3, 12],
        drag: 2.8,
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
        speed: [3, 9],
        drag: 2.6,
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
    hush: 0.16,
    after: 1.6,
    shake: 1.25,
    flash: 1.6,
    rays: 0.85,
    suction: 0.8,
    echo: 0.24,
    runes: 2,
    rings: [
      { radius: 4.6, width: 0.12, delay: 0, duration: 0.85 },
      {
        radius: 3.4,
        width: 0.05,
        delay: 0.04,
        duration: 1.2,
        tilt: [1.2, 0.6],
      },
      {
        radius: 3.4,
        width: 0.05,
        delay: 0.09,
        duration: 1.25,
        tilt: [1.2, -0.6],
      },
      { radius: 6, width: 0.08, delay: 0.24, duration: 1 },
    ],
    splash: {
      jets: 10,
      grouping: 0.6,
      strands: 34,
      drops: 150,
      mist: 150,
      near: 5,
      glass: 6,
      size: 1.2,
      gravity: 4.2,
      waves: [0, 0.24],
    },
    families: [
      {
        spray: 'sphere',
        grain: 'glow',
        count: 380,
        speed: [3, 22],
        drag: 3.5,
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
        speed: [4, 17],
        drag: 3,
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
        speed: [3, 11],
        drag: 2.4,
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
        speed: [3, 11],
        drag: 2.5,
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
