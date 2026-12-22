import {
  type CardElement,
  type CardRarity,
  ELEMENT_COLOR,
} from '../../../constants/card.constant'
import type { CapsuleType } from '../../../constants/gacha.constant'
import type { PullBatchResult } from '../../../queries/useGacha'
import { resolveEffectKey } from '../reveal/rarityConfig'

// Enveloppe des capsules affichées : gacha classique, capsule astrale
// (nébuleuse jour / nuit) ou capsule classique teintée (élément, Comète). Ne
// change que l'habillage, jamais la chorégraphie.
export type CapsuleKind =
  | 'classic'
  | 'astral'
  | 'comet'
  | 'fire'
  | 'water'
  | 'nature'
  | 'earth'

export const CAPSULE_KINDS: readonly CapsuleKind[] = [
  'classic',
  'astral',
  'comet',
  'fire',
  'water',
  'nature',
  'earth',
]

export const ELEMENT_CAPSULE_KINDS = [
  'fire',
  'water',
  'nature',
  'earth',
] as const

// Type d'inventaire côté API d'une capsule payée en stock (tout sauf classic).
export function capsuleTypeOf(kind: Exclude<CapsuleKind, 'classic'>) {
  return kind.toUpperCase() as CapsuleType
}

// Chaque capsule a sa garantie (compteur sur la ligne d'inventaire) ; seul
// le gacha classique suit celle des jetons.
export type OwnPityType = CapsuleType
export function ownPityTypeOf(kind: CapsuleKind): OwnPityType | undefined {
  return kind === 'classic' ? undefined : capsuleTypeOf(kind)
}

export const OWN_PITY_LABEL_KEY = {
  ASTRAL: 'gacha:cards.pityAstral',
  COMET: 'gacha:cards.pityComet',
  FIRE: 'gacha:cards.pityFire',
  WATER: 'gacha:cards.pityWater',
  NATURE: 'gacha:cards.pityNature',
  EARTH: 'gacha:cards.pityEarth',
} as const satisfies Record<OwnPityType, string>

// Couleur de la capsule Constellation (type d'inventaire `COMET`) : three.js
// veut une couleur concrète, comme ELEMENT_COLOR.
const COMET_CAPSULE_COLOR = '#14b8a6'

// Éclats de la pluie d'étoiles au burst d'une capsule Constellation.
export const CONSTELLATION_SPARK_COLORS = [
  COMET_CAPSULE_COLOR,
  '#5eead4',
  '#ccfbf1',
  '#ffffff',
]

// Capsules livrées par un événement céleste (étoile filante, constellation) :
// elles éclatent en pluie d'étoiles à l'ouverture.
export function hasSkyArrival(kind: CapsuleKind): boolean {
  return kind === 'astral' || kind === 'comet'
}

// Teinte d'une capsule classique teintée ; null pour classic et astral.
export function capsuleTint(kind: CapsuleKind): string | null {
  if (kind === 'classic' || kind === 'astral') {
    return null
  }
  return kind === 'comet'
    ? COMET_CAPSULE_COLOR
    : ELEMENT_COLOR[capsuleTypeOf(kind) as CardElement]
}

// Rayon des mini-capsules des machines (globe du gashapon, bac de la pince).
export const MINI_CAPSULE_RADIUS = 0.11

export type AstralPalette = {
  daySky: string
  dayHaze: string
  dayCloud: string
  dayEmber: string
  nightDeep: string
  nightViolet: string
  nightPink: string
  nightBlue: string
  gold: string
  goldDeep: string
  pearl: string
}

let astralPaletteCache: AstralPalette | null = null

// Couleurs de la capsule astrale, lues une fois dans les jetons `--astral-*`
// de `_colors.css` (thème unique, pas de variante sombre) : three.js veut des
// couleurs concrètes, la source reste la feuille de style.
export function astralPalette(): AstralPalette {
  if (astralPaletteCache) {
    return astralPaletteCache
  }
  const css = getComputedStyle(document.documentElement)
  const read = (name: string) => css.getPropertyValue(name).trim()
  astralPaletteCache = {
    daySky: read('--astral-day-sky'),
    dayHaze: read('--astral-day-haze'),
    dayCloud: read('--astral-day-cloud'),
    dayEmber: read('--astral-day-ember'),
    nightDeep: read('--astral-night-deep'),
    nightViolet: read('--astral-night-violet'),
    nightPink: read('--astral-night-pink'),
    nightBlue: read('--astral-night-blue'),
    gold: read('--astral-gold'),
    goldDeep: read('--astral-gold-deep'),
    pearl: read('--astral-pearl'),
  }
  return astralPaletteCache
}

// Lumière interne d'une machine : violette quand elle distribue de l'astral,
// à la teinte de la capsule sinon.
export function machineLightColor(kind: CapsuleKind, classic: string): string {
  return kind === 'astral'
    ? astralPalette().nightViolet
    : (capsuleTint(kind) ?? classic)
}

// Palier de tease de la capsule : la capsule « annonce » la MEILLEURE rareté
// du lot avant de s'ouvrir, sans jamais spoiler la carte précise.
//   0 COMMON · 1 UNCOMMON · 2 RARE · 3 EPIC · 4 BRILLIANT · 5 LEGENDARY
//   6 HOLOGRAPHIC
export type TeaseTier = 0 | 1 | 2 | 3 | 4 | 5 | 6

const TIER_BY_EFFECT: Record<string, TeaseTier> = {
  COMMON: 0,
  UNCOMMON: 1,
  RARE: 2,
  EPIC: 3,
  BRILLIANT: 4,
  LEGENDARY: 5,
  HOLOGRAPHIC: 6,
}

// Palier d'une carte tirée (rareté, relevée par le vernis).
export function pullTier(pull: PullBatchResult['pulls'][number]): TeaseTier {
  return (
    TIER_BY_EFFECT[
      resolveEffectKey(pull.card.rarity as CardRarity, pull.card.variant)
    ] ?? 0
  )
}

// Palier à partir duquel une carte compte parmi les temps forts du récap.
export const QUICK_MODE_SHOW_TIER: TeaseTier = 3

export function computeTeaseTier(result: PullBatchResult): TeaseTier {
  let best: TeaseTier = 0
  for (const pull of result.pulls) {
    const tier = pullTier(pull)
    if (tier > best) {
      best = tier
    }
  }
  return best
}

export interface CapsuleTierConfig {
  label: string
  // Couleur émissive / aura principale
  color: string
  // Halo externe (plus sombre, donne la profondeur)
  colorOuter: string
  // Couleur du flash plein écran au burst
  flash: string
  // Durée de la phase de charge/vibration (s) — plus haut = plus long
  chargeDuration: number
  // Durée de l'inhale (aspiration avant explosion, s)
  inhaleDuration: number
  // Durée du déverrouillage, lumière qui déborde du joint (s)
  crackDuration: number
  // Amplitude du jitter de vibration
  vibrateAmp: number
  // Intensité de l'aura shader
  aura: number
  // Opacité des rayons rotatifs (0 = aucun)
  rays: number
  // Cyclage de teinte prismatique (HOLO)
  hueCycle: boolean
  // Intensité bloom max (au pic de charge)
  bloom: number
  // Part des étincelles de charge actives (0..1)
  sparkRatio: number
  // Étincelles qui scintillent (taille pulsée) au lieu d'un flux continu
  twinkle: boolean
}

// Capsule neutre : résultat réseau pas encore arrivé. Blanc froid discret —
// la montée en couleur au moment où le résultat tombe EST le micro-moment.
export const NEUTRAL_TIER: CapsuleTierConfig = {
  label: 'neutral',
  color: '#cdd5e4',
  colorOuter: '#5c6478',
  flash: '#ffffff',
  chargeDuration: 0.68,
  inhaleDuration: 0.19,
  crackDuration: 0.26,
  vibrateAmp: 0.04,
  aura: 0.5,
  rays: 0,
  hueCycle: false,
  bloom: 0.8,
  sparkRatio: 0.2,
  twinkle: false,
}

export const CAPSULE_TIERS: readonly CapsuleTierConfig[] = [
  {
    label: 'common',
    color: '#aab4c4',
    colorOuter: '#4c5361',
    flash: '#e6e9ef',
    chargeDuration: 0.6,
    inhaleDuration: 0.18,
    crackDuration: 0.24,
    vibrateAmp: 0.035,
    aura: 0.45,
    rays: 0,
    hueCycle: false,
    bloom: 0.7,
    sparkRatio: 0.15,
    twinkle: false,
  },
  {
    label: 'uncommon',
    color: '#34d97b',
    colorOuter: '#0d5c34',
    flash: '#7cf0ae',
    chargeDuration: 0.72,
    inhaleDuration: 0.21,
    crackDuration: 0.27,
    vibrateAmp: 0.045,
    aura: 0.7,
    rays: 0,
    hueCycle: false,
    bloom: 1,
    sparkRatio: 0.3,
    twinkle: false,
  },
  {
    label: 'rare',
    color: '#3f8cff',
    colorOuter: '#123d8f',
    flash: '#7ab5ff',
    chargeDuration: 0.85,
    inhaleDuration: 0.24,
    crackDuration: 0.32,
    vibrateAmp: 0.055,
    aura: 0.95,
    rays: 0.35,
    hueCycle: false,
    bloom: 1.3,
    sparkRatio: 0.45,
    twinkle: false,
  },
  {
    label: 'epic',
    color: '#a855f7',
    colorOuter: '#3b1276',
    flash: '#c084fc',
    chargeDuration: 1.05,
    inhaleDuration: 0.27,
    crackDuration: 0.4,
    vibrateAmp: 0.07,
    aura: 1.2,
    rays: 0.6,
    hueCycle: false,
    bloom: 1.7,
    sparkRatio: 0.65,
    twinkle: false,
  },
  {
    // Blanc champagne sans rayons : les rayons ambre appartiennent à
    // LEGENDARY, la brillante se reconnaît à son scintillement.
    label: 'brilliant',
    color: '#fff3d1',
    colorOuter: '#a8781c',
    flash: '#fffbeb',
    chargeDuration: 1.15,
    inhaleDuration: 0.29,
    crackDuration: 0.44,
    vibrateAmp: 0.075,
    aura: 1.35,
    rays: 0,
    hueCycle: false,
    bloom: 1.9,
    sparkRatio: 0.75,
    twinkle: true,
  },
  {
    label: 'legendary',
    color: '#ffb020',
    colorOuter: '#93300a',
    flash: '#ffcf5c',
    chargeDuration: 1.35,
    inhaleDuration: 0.32,
    crackDuration: 0.5,
    vibrateAmp: 0.09,
    aura: 1.6,
    rays: 0.9,
    hueCycle: false,
    bloom: 2.3,
    sparkRatio: 0.9,
    twinkle: false,
  },
  {
    label: 'holographic',
    color: '#7ae0ff',
    colorOuter: '#7c2bb8',
    flash: '#c9f2ff',
    chargeDuration: 1.55,
    inhaleDuration: 0.35,
    crackDuration: 0.55,
    vibrateAmp: 0.1,
    aura: 1.8,
    rays: 1,
    hueCycle: true,
    bloom: 2.6,
    sparkRatio: 1,
    twinkle: false,
  },
]

export function tierConfig(tier: TeaseTier | null): CapsuleTierConfig {
  return tier === null ? NEUTRAL_TIER : CAPSULE_TIERS[tier]
}

// Réglages exposés via leva en dev (multiplicateurs globaux sur le feel).
export interface CapsuleTuning {
  bloom: number
  chargeSpeed: number
  auraBoost: number
  vibrateBoost: number
  dolly: number
}

// Hauteurs de la scène : capsule posée au sol, puis en lévitation à y = 0.
export const GROUND_Y = -1.55
export const REST_Y = GROUND_Y + 0.92

// Valeurs mutées par gsap, lues par useFrame — jamais dans du state React.
export interface CapsuleAnim {
  // Échelle d'apparition de la capsule (0→1)
  pop: number
  // Hauteur, tour sur elle-même et bascule de la capsule
  y: number
  spin: number
  tilt: number
  // Tassement cartoon (1 = écrasée, négatif = étirée)
  squash: number
  // Dernier contact au sol : compteur, force et onde (0→1)
  landings: number
  landPower: number
  landRing: number
  // Lumière qui fuit par le joint (0..1)
  leak: number
  // Présence des débris en orbite (feuilles, pierres, gouttes… 0..1)
  orbit: number
  // Charge/vibration (0→1 sur chargeDuration)
  charge: number
  // Aspiration avant l'ouverture (0→1)
  inhale: number
  // Déverrouillage : le couvercle se décolle, la lumière déborde (0→1)
  crack: number
  // Ouverture de la coque, au style de la capsule (0→1)
  split: number
  // Cartes : elles sortent de la coque, puis foncent vers la caméra (0→1)
  rise: number
  rush: number
  // Flash de tease quand la rareté tombe (pic 1 puis retombe)
  sting: number
  // Position Z caméra (dolly)
  camZ: number
  // Secousse caméra (amplitude, retombe à 0)
  camShake: number
  // Vol de l'étoile filante astrale : 1 = au fond du ciel, 0 = arrivée
  fall: number
  // Étoile d'impact et traits de vitesse de l'arrivée astrale (0→1)
  impact: number
  // Flash blanc plein cadre de l'arrivée astrale (0 = absent, 1 = opaque)
  flash: number
  // Gel de l'image à l'impact astral (1 = tout est figé)
  hitstop: number
  // Constellation : repli des étoiles vers le point d'arrivée (0→1)
  gather: number
  // Constellation : onde de lumière après le flash (0→1)
  ring: number
}

export function createCapsuleAnim(): CapsuleAnim {
  return {
    pop: 0,
    y: REST_Y,
    spin: 0,
    tilt: 0,
    squash: 0,
    landings: 0,
    landPower: 0,
    landRing: 0,
    leak: 0,
    orbit: 0,
    charge: 0,
    inhale: 0,
    crack: 0,
    split: 0,
    rise: 0,
    rush: 0,
    sting: 0,
    camZ: 7,
    camShake: 0,
    fall: 0,
    impact: 0,
    flash: 0,
    hitstop: 0,
    gather: 0,
    ring: 0,
  }
}
