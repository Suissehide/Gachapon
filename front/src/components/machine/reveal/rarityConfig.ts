import type { CardRarity } from '../../../constants/card.constant'

export type { CardRarity as Rarity }

// Clé d'effet : la variante écrase la rareté (remplacement total, décision de
// spec). BRILLIANT et HOLOGRAPHIC ont leur propre animation, la rareté ne
// pilote alors plus rien.
export type EffectKey = CardRarity | 'BRILLIANT' | 'HOLOGRAPHIC'

export function resolveEffectKey(
  rarity: CardRarity,
  variant: string | null | undefined,
): EffectKey {
  return variant === 'BRILLIANT' || variant === 'HOLOGRAPHIC' ? variant : rarity
}

export type ParticleSetKey =
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'brilliant'
  | 'holo'

export const PARTICLE_COLORS: Record<ParticleSetKey, string[]> = {
  uncommon: ['#22c55e', '#86efac', '#14532d', '#fff'],
  rare: ['#3b82f6', '#93c5fd', '#1e3a8a', '#fff', '#60a5fa'],
  epic: ['#8b5cf6', '#c4b5fd', '#4c1d95', '#fff', '#a78bfa'],
  legendary: ['#f59e0b', '#fcd34d', '#ec4899', '#78350f', '#fbbf24', '#fff'],
  // Palette or : star sparkles (BRILLIANT) + fond ambiant. Pas de particules
  // classiques pour BRILLIANT (counts à 0) — les étoiles sont la signature.
  brilliant: ['#f59e0b', '#fde68a', '#fbbf24', '#fffbe6', '#b45309'],
  // Couleurs de DÉPART holo — la teinte cycle ensuite au rendu (hue-shift).
  holo: ['#22d3ee', '#a855f7', '#f59e0b', '#ec4899', '#38bdf8'],
}

// ── Ambient background (persistent post-reveal atmosphere) ──────────────────
// Consumed by RevealAmbientBackground. auraIntensity = opacité du radial-gradient
// derrière les cartes ; particleCount = cap dur de particules simultanées ;
// particleSpeed = vitesse de dérive verticale (px/frame @60fps) ; glow = shadowBlur.
export interface AmbientConfig {
  auraIntensity: number
  rays: boolean
  particleCount: number
  particleSpeed: number
  particleSize: [number, number]
  glow: number
}

export const AMBIENT_CONFIG: Record<EffectKey, AmbientConfig> = {
  COMMON: {
    auraIntensity: 0.06,
    rays: false,
    particleCount: 12,
    particleSpeed: 0.25,
    particleSize: [2, 4],
    glow: 0,
  },
  UNCOMMON: {
    auraIntensity: 0.12,
    rays: false,
    particleCount: 24,
    particleSpeed: 0.35,
    particleSize: [2, 5],
    glow: 4,
  },
  RARE: {
    auraIntensity: 0.18,
    rays: true,
    particleCount: 42,
    particleSpeed: 0.45,
    particleSize: [2, 6],
    glow: 6,
  },
  EPIC: {
    auraIntensity: 0.23,
    rays: true,
    particleCount: 64,
    particleSpeed: 0.55,
    particleSize: [3, 7],
    glow: 8,
  },
  LEGENDARY: {
    auraIntensity: 0.28,
    rays: true,
    particleCount: 90,
    particleSpeed: 0.65,
    particleSize: [3, 8],
    glow: 12,
  },
  // Intensité ≈ EPIC — aura dorée
  BRILLIANT: {
    auraIntensity: 0.24,
    rays: true,
    particleCount: 64,
    particleSpeed: 0.55,
    particleSize: [3, 7],
    glow: 10,
  },
  // Intensité ≈ LEGENDARY — champ prismatique
  HOLOGRAPHIC: {
    auraIntensity: 0.28,
    rays: true,
    particleCount: 90,
    particleSpeed: 0.65,
    particleSize: [3, 8],
    glow: 12,
  },
}
