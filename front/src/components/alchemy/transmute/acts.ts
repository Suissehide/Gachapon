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
export type Grain = 'glow' | 'drop' | 'flake' | 'rune'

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

export type Act = {
  /** Durée de la montée propre à la rareté, puis silence avant l'explosion. */
  charge: number
  hush: number
  /** Temps donné à l'explosion avant de passer à la révélation. */
  after: number
  shake: number
  flash: number
  rays: number
  /** Force de l'aspiration vers le col pendant la montée. */
  suction: number
  /** Seconde détonation (s après la première), ou null. */
  echo: number | null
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
 * Quatre transmutations, de plus en plus lourdes. Chacune a son geste — la
 * bulle, la trombe, l'implosion, la fonte changée en or — et toutes finissent
 * de la même façon : une explosion qui part de la carte.
 */
export const ACTS: Record<TransmuteRarity, Act> = {
  // La potion déborde : une bulle enfle, crève, tout gicle.
  UNCOMMON: {
    charge: 0.75,
    hush: 0.05,
    after: 0.85,
    shake: 0.35,
    flash: 0.8,
    rays: 0.12,
    suction: 0.15,
    echo: null,
    runes: 0,
    rings: [{ radius: 2.7, width: 0.09, delay: 0, duration: 0.7 }],
    families: [
      {
        spray: 'crown',
        grain: 'drop',
        count: 260,
        speed: [2, 9.5],
        drag: 1.4,
        gravity: 8.5,
        size: [0.018, 0.085],
        life: [0.7, 1.5],
        stretch: 0.05,
        delay: 0,
      },
      motes(110, 7),
    ],
  },
  // La trombe : le breuvage se dresse en spirale, puis se déchire.
  RARE: {
    charge: 1.0,
    hush: 0.06,
    after: 0.95,
    shake: 0.55,
    flash: 1,
    rays: 0.25,
    suction: 0.45,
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
      {
        spray: 'spiral',
        grain: 'drop',
        count: 160,
        speed: [2, 8],
        drag: 1.9,
        gravity: 4,
        size: [0.016, 0.065],
        life: [0.8, 1.6],
        stretch: 0.05,
        delay: 0.02,
        spin: 1.5,
      },
      motes(130, 8),
    ],
  },
  // L'implosion : la marmite décolle, tout est aspiré, le noir, deux coups.
  EPIC: {
    charge: 1.3,
    hush: 0.12,
    after: 1.2,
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
  // Le Grand Œuvre : la fonte elle-même devient or avant d'éclater.
  LEGENDARY: {
    charge: 1.9,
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

/** Apparition des effets d'image : lueur, vignette (s). */
export const LENS_IN = 0.55
/** Les ingrédients plongent entre ces deux instants. */
export const DIVE: [number, number] = [0.1, 1.5]
/** La montée commence sur les derniers plongeons. */
export const CHARGE_AT = 1.35
/** Un clic accélère tout ce qui reste. */
export const HURRY = 2.6
