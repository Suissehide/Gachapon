import i18n from '../../../i18n/index.ts'

// ── Rarity tokens ──────────────────────────────────────────────────────────────
// Drives --rar / --rar-light / --rar-dark CSS vars on the card root.

export type RarityKey = 'COMMON' | 'UNCOMMON' | 'RARE' | 'EPIC' | 'LEGENDARY'

export type RarityTone = {
  hex: string
  light: string
  dark: string
  /** Trait du cadre : plus vif que `hex`, et des teintes écartées l'une de
   *  l'autre (bleu azur, violet magenta) pour se lire en vignette. */
  line: string
  /** Pointes, losanges et petits textes de la carte. */
  accent: string
  label: string
}

// `label` vient de `common:cardRarity.*` — une entrée séparée de
// `common:rarity.*` (libs/rarity.ts) : le texte source diffère réellement
// ("Commun" ici, "Commune" là-bas, un accord de genre resté incohérent entre
// les deux copies avant cette extraction — signalé tel quel dans le rapport
// de la tâche 6, pas corrigé ici, cette étape déplace le texte sans le
// réécrire). Résolu une fois au chargement du module — sûr ici parce que
// `useLocale().switchTo` fait toujours un rechargement dur de la page (voir
// `i18n/useLocale.ts`).
export const RARITY_TONES: Record<RarityKey, RarityTone> = {
  COMMON: {
    hex: '#6b7280',
    light: '#d1d5db',
    dark: '#374151',
    line: '#c5ccd8',
    accent: '#e8ecf2',
    label: i18n.t('common:cardRarity.common'),
  },
  UNCOMMON: {
    hex: '#22c55e',
    light: '#86efac',
    dark: '#14532d',
    line: '#35d870',
    accent: '#8ff5b0',
    label: i18n.t('common:cardRarity.uncommon'),
  },
  RARE: {
    hex: '#3b82f6',
    light: '#93c5fd',
    dark: '#1e3a8a',
    line: '#2f97ff',
    accent: '#86c8ff',
    label: i18n.t('common:cardRarity.rare'),
  },
  EPIC: {
    hex: '#8b5cf6',
    light: '#c4b5fd',
    dark: '#4c1d95',
    line: '#b83dff',
    accent: '#e0a3ff',
    label: i18n.t('common:cardRarity.epic'),
  },
  LEGENDARY: {
    hex: '#f59e0b',
    light: '#fcd34d',
    dark: '#78350f',
    line: '#ffb920',
    accent: '#ffe07a',
    label: i18n.t('common:cardRarity.legendary'),
  },
}

export const getRarityTone = (rarity: string): RarityTone =>
  // Le cadre d'un boss (`monsterFrame`) a l'or du légendaire.
  RARITY_TONES[(rarity === 'BOSS' ? 'LEGENDARY' : rarity) as RarityKey] ??
  RARITY_TONES.COMMON

// ── Stats ──────────────────────────────────────────────────────────────────────

export type StatKey = 'pv' | 'atq' | 'def' | 'vit'

export type StatDef = {
  key: StatKey
  label: string
  color: string
}

export const STAT_DEFS: StatDef[] = [
  { key: 'pv', label: 'PV', color: '#ef4444' },
  { key: 'atq', label: 'ATQ', color: '#f59e0b' },
  { key: 'def', label: 'DEF', color: '#3b82f6' },
  { key: 'vit', label: 'VIT', color: '#8b5cf6' },
]

// ── Variant overlays ───────────────────────────────────────────────────────────
// Full-art CSS layers stacked over the card art for BRILLIANT / HOLOGRAPHIC.
// HOLOGRAPHIC additionally gets the mouse-tracked <HoloOverlay /> on top.

export type VariantOverlayLayer = {
  id: string
  bg: string
  bgSize: string
  animation: string
  blendMode: string
  /** Number, or a CSS expression (e.g. `var(--holo-opc, 0)` for pointer-driven layers). */
  opacity: number | string
  /** Boîte du calque quand elle déborde de la carte (calque animé en transform). */
  box?: { left: string; top: string; width: string; height: string }
}

export const VARIANT_OVERLAYS: Record<string, VariantOverlayLayer[]> = {
  BRILLIANT: [
    {
      // 1. Gilding — warm hue cast (blend `color` = art keeps its own luminance,
      //    so the illustration stays readable under the gold, unlike a flat tint).
      id: 'brilliant-gilding',
      bg: 'linear-gradient(165deg, #ffd75e 0%, #ffb63c 45%, #de8a1f 100%)',
      bgSize: '100% 100%',
      animation: 'none',
      blendMode: 'color',
      opacity: 0.7,
    },
    {
      // 2. Relief — warm vignette pressing the edges down like an embossed
      //    gold plate; keeps a bright "polished" pool near the top of the art.
      id: 'brilliant-relief',
      bg: 'radial-gradient(130% 115% at 50% 28%, rgba(255,238,190,0.2) 0%, rgba(150,78,0,0.24) 68%, rgba(92,44,0,0.5) 100%)',
      bgSize: '100% 100%',
      animation: 'none',
      blendMode: 'multiply',
      opacity: 1,
    },
    {
      // 3. Metal surface — fine brushed grain (two near-horizontal pitches that
      //    interfere into a subtle shimmer) + large soft conic facets that catch
      //    the light at different angles, like a milled ingot face.
      id: 'brilliant-surface',
      bg: [
        'repeating-linear-gradient(100deg, rgba(255,233,160,0.20) 0px, rgba(255,233,160,0.20) 1px, transparent 1px, transparent 3px)',
        'repeating-linear-gradient(100deg, rgba(84,42,0,0.20) 0px, rgba(84,42,0,0.20) 1px, transparent 1px, transparent 7px)',
        'conic-gradient(from 210deg at 50% 42%, rgba(255,224,130,0.30) 0deg, rgba(120,60,0,0.22) 55deg, rgba(255,242,190,0.32) 120deg, rgba(150,84,10,0.20) 185deg, rgba(255,224,130,0.28) 245deg, rgba(105,52,0,0.24) 300deg, rgba(255,224,130,0.30) 360deg)',
      ].join(', '),
      bgSize: 'auto, auto, 100% 100%',
      animation: 'none',
      blendMode: 'overlay',
      opacity: 0.85,
    },
    {
      // 4. Molten sweep — a hot white-gold specular beam travelling the diagonal
      //    once, then resting off-card (goldSweep), like light rolling over metal.
      //    The layer is 320% of the card and moved by transform (composited, no
      //    per-frame repaint). Band must stay narrower than the card (here
      //    14% × 320% ≈ 45% of the card), otherwise it covers the whole art and
      //    reads as a static rectangle instead of a moving beam.
      id: 'brilliant-sweep',
      bg: 'linear-gradient(115deg, transparent 43%, rgba(255,208,96,0.45) 47%, rgba(255,252,235,0.95) 50%, rgba(255,208,96,0.45) 53%, transparent 57%)',
      bgSize: '100% 100%',
      box: { left: '-253%', top: '-253%', width: '320%', height: '320%' },
      animation: 'goldSweep 6.5s ease-in-out infinite',
      blendMode: 'screen',
      opacity: 0.85,
    },
    {
      // 5. Star glints — a handful of pinpoint sparkles breathing in and out
      //    (goldTwinkle drives the layer opacity; layers stagger via delay).
      id: 'brilliant-glints',
      bg: [
        'radial-gradient(circle 2.5px at 16% 20%, rgba(255,255,250,0.95) 30%, transparent 100%)',
        'radial-gradient(circle 1.5px at 78% 12%, rgba(255,240,190,0.9) 30%, transparent 100%)',
        'radial-gradient(circle 2px at 88% 55%, rgba(255,255,240,0.85) 30%, transparent 100%)',
        'radial-gradient(circle 1.5px at 30% 72%, rgba(255,246,210,0.9) 30%, transparent 100%)',
      ].join(', '),
      bgSize: '100% 100%',
      animation: 'goldTwinkle 3.6s ease-in-out infinite',
      blendMode: 'screen',
      opacity: 1,
    },
    {
      id: 'brilliant-glints-b',
      bg: [
        'radial-gradient(circle 2px at 62% 30%, rgba(255,255,245,0.9) 30%, transparent 100%)',
        'radial-gradient(circle 1.5px at 10% 48%, rgba(255,238,180,0.85) 30%, transparent 100%)',
        'radial-gradient(circle 2.5px at 70% 84%, rgba(255,250,225,0.9) 30%, transparent 100%)',
      ].join(', '),
      bgSize: '100% 100%',
      animation: 'goldTwinkle 4.4s ease-in-out -2.1s infinite',
      blendMode: 'screen',
      opacity: 1,
    },
    {
      // 6. Pointer glare — bright gold spot following the cursor (CSS vars set by
      //    useHoloPointer; opacity rides --holo-opc so it fades in on hover only).
      id: 'brilliant-glare',
      bg: 'radial-gradient(farthest-corner circle at calc(var(--holo-lp, 50) * 1%) calc(var(--holo-tp, 50) * 1%), rgba(255,250,230,0.9) 8%, rgba(255,198,84,0.5) 26%, rgba(74,36,0,0.55) 88%)',
      bgSize: '100% 100%',
      animation: 'none',
      blendMode: 'overlay',
      opacity: 'var(--holo-opc, 0)',
    },
  ],
  HOLOGRAPHIC: [
    {
      // Horizontal diffraction scan-lines — the characteristic parallel line structure
      // of real holographic foil that splits light into rainbow.
      // Tight pitch, cool blue-white; a faint perpendicular set adds the secondary
      // grating axis. Completely different from the BRILLIANT diagonal diamond cuts.
      id: 'holographic-scanlines',
      bg: [
        'repeating-linear-gradient(  0deg, transparent 0px, transparent 3px, rgba(210,235,255,0.26) 3px, rgba(210,235,255,0.26) 4px)',
        'repeating-linear-gradient( 90deg, transparent 0px, transparent 7px, rgba(210,235,255,0.10) 7px, rgba(210,235,255,0.10) 8px)',
      ].join(', '),
      bgSize: 'auto',
      animation: 'none',
      blendMode: 'overlay',
      opacity: 1,
    },
  ],
}

// Les éléments (libellés, couleurs, icônes) vivent dans
// `constants/card.constant.ts`, seule source alignée sur l'enum `CardElement`
// du back — ne pas en redéclarer ici.
