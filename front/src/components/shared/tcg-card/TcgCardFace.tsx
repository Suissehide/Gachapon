import { Heart, type LucideIcon, Shield, Sword, Zap } from 'lucide-react'
import { type CSSProperties, type RefObject, useEffect, useState } from 'react'

import placeholderImg from '../../../assets/data/not-found.png'
import {
  ARCHETYPE_ICONS,
  archetypeName,
} from '../../../constants/archetypes.constant.ts'
import {
  type CardArchetype,
  type CardElement,
  ELEMENT_COLOR,
  ELEMENT_ICON,
  ELEMENT_LABELS,
} from '../../../constants/card.constant.ts'
import {
  type CardImageSize,
  cardImage,
  handleCardImageError,
} from './cardImage.ts'
import {
  getRarityTone,
  type RarityTone,
  STAT_DEFS,
  type StatKey,
  VARIANT_OVERLAYS,
} from './config.ts'
import { ElementAuraOverlay } from './ElementAuraOverlay.tsx'
import { HoloOverlay, useHoloPointer } from './HoloOverlay.tsx'

// Une grille de collection monte des centaines de cartes, chacune avec des
// dizaines d'animations infinies (holo, auras, étoiles) : hors de l'écran, on
// les met en pause. Un seul observateur partagé par toutes les faces.
const offscreenObserver =
  typeof IntersectionObserver === 'undefined'
    ? null
    : new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            for (const animation of entry.target.getAnimations({
              subtree: true,
            })) {
              // Seulement running ↔ paused : play() relancerait depuis le
              // début une animation ponctuelle déjà terminée.
              if (entry.isIntersecting && animation.playState === 'paused') {
                animation.play()
              } else if (
                !entry.isIntersecting &&
                animation.playState === 'running'
              ) {
                animation.pause()
              }
            }
          }
        },
        { rootMargin: '200px' },
      )

function usePauseAnimationsOffscreen(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!(el && offscreenObserver)) {
      return
    }
    offscreenObserver.observe(el)
    return () => offscreenObserver.unobserve(el)
  }, [ref])
}

const STAT_ICONS: Record<StatKey, LucideIcon> = {
  pv: Heart,
  atq: Sword,
  def: Shield,
  vit: Zap,
}

// ── Props ──────────────────────────────────────────────────────────────────────

export type CardStats = Record<StatKey, number>

type Props = {
  rarity: string
  name: string
  /** Family / set label shown above the name as a small breadcrumb tag. */
  setName: string
  imageUrl?: string | null
  isOwned?: boolean
  /** BRILLIANT / HOLOGRAPHIC render full-art foil overlays over the image. */
  variant?: string | null
  compact?: boolean
  /** Largeur d'affichage, pilote l'attribut `sizes` du `<img>` (défaut : déduit de `compact`). */
  imageSize?: CardImageSize
  /** When provided, renders the level square at the top of the right column. */
  level?: number | null
  /** When provided, renders the vertical stat pill column on the right. */
  stats?: CardStats | null
  /** When provided, renders the element badge under the level square. */
  element?: CardElement | null
  /** When provided, renders the archetype badge under the element badge. */
  archetype?: CardArchetype | null
  /** Description / lore / passive effect shown in the bottom area. */
  description?: string | null
  /** CSS `object-position` for the art image (e.g. `'50% 18%'`). */
  artPosition?: string
  /** Hide the family tag + name band + description stack (art-only mode). */
  showName?: boolean
  /** Hide just the family/set tag above the name band, independently of
   *  `showName` — for subjects with no set to label (e.g. a raid boss)
   *  where the name band and description should still render. */
  showSetName?: boolean
  /** Show a "NOUVEAU" badge in the top-right corner. Used by the pull reveal to
   *  flag first-time cards without extra external wrappers. */
  newBadge?: boolean
}

// Trapezoidal tag: straight left edge, right edge slanted toward the right
// (bottom-right pulled in so the slope goes `/`).
const TAG_CLIP_PATH = 'polygon(0 0, 100% 0, calc(100% - 4px) 100%, 0 100%)'

const getFoilLayers = (variant: string | null | undefined, isOwned: boolean) =>
  isOwned && variant && variant !== 'NORMAL'
    ? (VARIANT_OVERLAYS[variant] ?? null)
    : null

// Fond pâle teinté par la rareté (lit `--rar-light`) : l'état « chargement »
// d'une carte, partagé par le placeholder, le fond de carte et CardLoadingFace.
const LOADING_FILL =
  'linear-gradient(160deg, color-mix(in srgb, var(--rar-light) 40%, #fff) 0%, color-mix(in srgb, var(--rar-light) 65%, #fff) 100%)'

// Loading placeholder — a calm, static, pale rarity-tinted fill shown while the
// art is still loading. Sits above the <img> (z-1) but below the foil overlays
// and frame chrome, so a loading card shows its frame/level over a themed fill
// rather than a bare white rectangle or a half-drawn image. It is simply unmounted
// once `onLoad` fires (the art pops in), with no pulse or cross-fade — those read
// as a "strange fade" on the /play hover card, whose heavy art reloads on every
// open. Reads `--rar-light` set on the card root.
function ArtPlaceholder({ loaded }: { loaded: boolean }) {
  if (loaded) {
    return null
  }
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-[1]"
      style={{
        background: LOADING_FILL,
      }}
    />
  )
}

/** Carte « en cours de chargement » sans contenu : le fond teinté et le cadre
 *  qu'affiche une TcgCardFace avant que son image n'arrive. Sert de carte
 *  mystère (résultat d'alchimie) — le parent fixe la taille (`relative`). */
export function CardLoadingFace({
  rarity,
  compact = false,
}: {
  rarity: string
  compact?: boolean
}) {
  const tone = getRarityTone(rarity)
  return (
    <div
      aria-hidden
      className="absolute inset-0 overflow-hidden shadow-[0_2px_4px_rgba(0,0,0,0.06),0_14px_30px_-18px_rgba(27,23,38,0.4)]"
      style={
        {
          '--rar-light': tone.light,
          borderRadius: compact ? '8px' : '10px',
          background: LOADING_FILL,
        } as CSSProperties
      }
    >
      <InternalFrame compact={compact} />
    </div>
  )
}

// ── Component ──────────────────────────────────────────────────────────────────

export function TcgCardFace({
  rarity,
  name,
  setName,
  imageUrl,
  isOwned = true,
  variant,
  compact = false,
  imageSize,
  level,
  stats,
  element,
  archetype,
  description,
  artPosition,
  showName = true,
  showSetName = true,
  newBadge = false,
}: Props) {
  const tone = getRarityTone(rarity)
  const outerRadius = compact ? '8px' : '10px'

  // Tracks whether the art has loaded. Until then a static, pale rarity-tinted
  // placeholder covers the <img> so a card never flashes a bare white rectangle
  // (or a half-streamed image) — see the placeholder layer below.
  const [loaded, setLoaded] = useState(false)

  const { imgProps, sources } = cardImage(
    imageUrl,
    imageSize,
    compact,
    placeholderImg,
  )

  const overlayLayers = getFoilLayers(variant, isOwned)
  const isHolo = isOwned && variant === 'HOLOGRAPHIC'
  const { rootRef, holoActive, onHoloMouseMove, onHoloMouseLeave } =
    useHoloPointer()
  usePauseAnimationsOffscreen(rootRef)
  // Any foil variant tracks the pointer: HOLOGRAPHIC feeds <HoloOverlay />,
  // BRILLIANT feeds its `brilliant-glare` layer via the same CSS vars.
  const holoHandlers = overlayLayers
    ? { onMouseMove: onHoloMouseMove, onMouseLeave: onHoloMouseLeave }
    : undefined

  const rootStyle = {
    '--rar': tone.hex,
    '--rar-light': tone.light,
    '--rar-dark': tone.dark,
  } as CSSProperties

  // Frame inset values — content (name, tag, stats) aligns to these edges.
  const frameInset = compact ? '6px' : '8px'

  return (
    <div
      ref={rootRef}
      className="absolute inset-0 overflow-hidden shadow-[0_2px_4px_rgba(0,0,0,0.06),0_14px_30px_-18px_rgba(27,23,38,0.4)]"
      // Fond teinté par la rareté plutôt que blanc : quand l'image ne charge
      // pas — connexion coupée, S3 qui throttle — la carte garde sa couleur au
      // lieu de virer au blanc.
      style={{
        ...rootStyle,
        borderRadius: outerRadius,
        background: LOADING_FILL,
      }}
      {...holoHandlers}
    >
      <img
        {...imgProps}
        alt={name}
        // Defer offscreen art so grids of hundreds of cards don't fire every
        // request at once — that burst is what makes MinIO drop/throttle some
        // and leaves them stuck on the placeholder.
        loading="lazy"
        decoding="async"
        className={`absolute inset-0 h-full w-full object-cover ${isOwned ? '' : 'grayscale'}`}
        style={{ objectPosition: artPosition ?? '50% 20%' }}
        onLoad={() => setLoaded(true)}
        onError={(e) => {
          const img = e.currentTarget
          // Plus de swap vers l'image « non trouvé » : elle se chargeait,
          // déclenchait onLoad, effaçait le placeholder teinté et laissait
          // un aplat blanc. On masque l'image, le fond de rareté reste.
          const giveUp = () => {
            img.style.visibility = 'hidden'
            setLoaded(false)
          }
          if (sources) {
            handleCardImageError(img, sources, giveUp)
          } else {
            giveUp()
          }
        }}
      />

      <ArtPlaceholder loaded={loaded} />

      {/* Variant foil overlays — full-art layers over the image */}
      {overlayLayers?.map((layer) => (
        <div
          key={layer.id}
          className="pointer-events-none absolute inset-0 z-[2] transition-opacity duration-300"
          style={{
            background: layer.bg,
            backgroundSize: layer.bgSize,
            animation: layer.animation,
            mixBlendMode: layer.blendMode as CSSProperties['mixBlendMode'],
            opacity: layer.opacity,
            ...layer.box,
          }}
        />
      ))}
      {isOwned && element && <ElementAuraOverlay element={element} />}
      {isHolo && <HoloOverlay active={holoActive} />}

      {/* Internal stylized frame — double outline + corner accents */}
      <InternalFrame compact={compact} />

      {/* Level + element — top-left column, aligned with the inner frame */}
      <BadgeColumn
        level={level}
        element={element ?? null}
        archetype={archetype}
        tone={tone}
        compact={compact}
      />

      {/* NEW badge — top-right, for freshly pulled cards */}
      {newBadge && (
        <span className="absolute top-2 right-2 z-40 rounded-full bg-emerald-500/95 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-white shadow-lg shadow-emerald-600/40">
          Nouveau
        </span>
      )}

      {/* Bottom stack: family tag + name band + description.
       *  Stats column floats just above this stack, inset from the frame. */}
      <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col">
        {!compact && stats && (
          <div
            className="absolute right-0 z-20 flex flex-col items-end gap-3"
            style={{
              bottom: 'calc(100% + 8px)',
            }}
          >
            {STAT_DEFS.map((def) => (
              <StatLine
                key={def.key}
                icon={STAT_ICONS[def.key]}
                color={def.color}
                value={stats[def.key]}
              />
            ))}
          </div>
        )}

        {showName && (
          <>
            {showSetName && (
              <FamilyHeader
                setName={setName}
                compact={compact}
                frameInset={frameInset}
              />
            )}
            <Band
              name={name}
              tone={tone}
              compact={compact}
              frameInset={frameInset}
            />
            <Description
              text={isOwned ? (description ?? null) : null}
              compact={compact}
            />
          </>
        )}
      </div>
    </div>
  )
}

// ── Sub-components ────────────────────────────────────────────────────────────

function InternalFrame({ compact }: { compact: boolean }) {
  return (
    <>
      {/* Outer thin line */}
      <div
        className={`pointer-events-none absolute z-[5] border border-white/45 ${
          compact ? 'inset-[6px] rounded-[3px]' : 'inset-[8px] rounded-[4px]'
        }`}
      />
      {/* Inner faint line — gives the double-frame effect */}
      <div
        className={`pointer-events-none absolute z-[5] border border-white/15 ${
          compact ? 'inset-[9px] rounded-[2px]' : 'inset-[12px] rounded-[3px]'
        }`}
      />
      {/* Corner accents */}
      {(['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const).map(
        (corner) => (
          <CornerAccent key={corner} corner={corner} compact={compact} />
        ),
      )}
    </>
  )
}

function CornerAccent({
  corner,
  compact,
}: {
  corner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
  compact: boolean
}) {
  const offset = compact ? '6px' : '8px'
  const size = compact ? '6px' : '8px'
  const styles: CSSProperties = { width: size, height: size }
  if (corner.includes('top')) {
    styles.top = offset
    styles.borderTop = '1.5px solid rgba(255,255,255,0.75)'
  } else {
    styles.bottom = offset
    styles.borderBottom = '1.5px solid rgba(255,255,255,0.75)'
  }
  if (corner.includes('left')) {
    styles.left = offset
    styles.borderLeft = '1.5px solid rgba(255,255,255,0.75)'
  } else {
    styles.right = offset
    styles.borderRight = '1.5px solid rgba(255,255,255,0.75)'
  }
  return <span className="pointer-events-none absolute z-[5]" style={styles} />
}

// Top-left column: level square, then the element and archetype badges.
function BadgeColumn({
  level,
  element,
  archetype,
  tone,
  compact,
}: {
  level: number | null | undefined
  element: CardElement | null
  archetype: CardArchetype | null | undefined
  tone: RarityTone
  compact: boolean
}) {
  const hasLevel = level !== null && level !== undefined
  if (!hasLevel && !element && !archetype) {
    return null
  }
  return (
    <div
      className={`absolute z-40 flex flex-col items-center ${
        // Sur une vignette compacte (52 px dans le bandeau d'équipe), un
        // retrait de 12 px mange le quart de la largeur : on serre le coin.
        compact ? 'top-1.5 left-1.5 gap-1' : 'top-3 left-3 gap-1.5'
      }`}
    >
      {hasLevel && <LevelSquare level={level} tone={tone} compact={compact} />}
      {element && <ElementBadge element={element} compact={compact} />}
      {archetype && <ArchetypeBadge archetype={archetype} compact={compact} />}
    </div>
  )
}

function LevelSquare({
  level,
  tone,
  compact,
}: {
  level: number
  tone: RarityTone
  compact: boolean
}) {
  return (
    <div
      className={`flex items-center justify-center rounded-md border-[0.5px] border-white font-display font-extrabold leading-none text-white shadow-[0_2px_6px_rgba(0,0,0,0.4)] ${
        compact ? 'h-6 w-6 text-xs' : 'h-8 w-8 text-base'
      }`}
      style={{ background: tone.hex }}
    >
      {level}
    </div>
  )
}

// Element badge — sits directly under the level square, same footprint and same
// treatment (colour fill, white icon, thin white ring) so the two read as a
// single top-left column: rarity tints the level, element tints this one.
function ElementBadge({
  element,
  compact,
}: {
  element: CardElement
  compact: boolean
}) {
  const Icon = ELEMENT_ICON[element]
  if (!Icon) {
    return null
  }
  return (
    <div
      className={`flex items-center justify-center rounded-full border-[0.5px] border-white text-white shadow-[0_2px_6px_rgba(0,0,0,0.4)] ${
        compact ? 'h-6 w-6' : 'h-8 w-8'
      }`}
      style={{ background: ELEMENT_COLOR[element] }}
      title={ELEMENT_LABELS[element]}
    >
      <Icon className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
    </div>
  )
}

function ArchetypeBadge({
  archetype,
  compact,
}: {
  archetype: CardArchetype
  compact: boolean
}) {
  const Icon = ARCHETYPE_ICONS[archetype]
  return (
    <div
      className={`flex items-center justify-center rounded-full border-[0.5px] border-white bg-[#1b1726]/92 text-primary shadow-[0_2px_6px_rgba(0,0,0,0.4)] ${
        compact ? 'h-6 w-6' : 'h-8 w-8'
      }`}
      title={archetypeName(archetype)}
    >
      <Icon className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
    </div>
  )
}

function StatLine({
  icon: Icon,
  color,
  value,
}: {
  icon: LucideIcon
  color: string
  value: number
}) {
  return (
    <div className="flex items-center">
      {/* Icon on the left */}
      <div className="relative z-10">
        <Icon
          className="h-9 w-9 -scale-x-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]"
          style={{ color }}
          strokeWidth={0.5}
          stroke="white"
          fill="currentColor"
        />
        {/* Value badge */}
        <span className="absolute -bottom-1.5 -left-1.5 flex h-6 w-6 items-center justify-center rounded-full border-[0.5px] border-white bg-[#1b1726] font-display text-[10px] font-bold leading-none tabular-nums text-white shadow-[0_2px_4px_rgba(0,0,0,0.55)]">
          {value}
        </span>
      </div>
      {/* Thick black line */}
      <div
        className="-ml-5 h-4.5 w-11 bg-[#1b1726] shadow-[0_2px_4px_rgba(0,0,0,0.3)]"
        style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 10px 100%)' }}
      />
    </div>
  )
}

function FamilyHeader({
  setName,
  compact,
  frameInset,
}: {
  setName: string
  compact: boolean
  frameInset: string
}) {
  return (
    <div
      className={`relative z-10 flex flex-col items-start mb-1`}
      style={{ paddingLeft: frameInset, paddingRight: frameInset }}
    >
      <span
        className={`relative z-0 inline-block bg-[#1b1726] text-white ${
          compact ? 'pl-1 pr-2 py-0.5' : 'pl-1.5 pr-3.5 py-[3px]'
        }`}
        style={{ clipPath: TAG_CLIP_PATH }}
      >
        <span
          className={`block font-mono font-bold uppercase leading-none tracking-[0.16em] text-white/90 ${
            compact ? 'text-[5.5px]' : 'text-[7px]'
          }`}
        >
          {setName.toUpperCase()}
        </span>
      </span>
    </div>
  )
}

function Band({
  name,
  tone,
  compact,
  frameInset,
}: {
  name: string
  tone: RarityTone
  compact: boolean
  frameInset: string
}) {
  return (
    <div
      className={`relative z-20 flex shrink-0 items-center text-left text-white ${
        compact ? 'py-1.5 pl-1.5 pr-2' : 'py-2 pl-2 pr-3'
      }`}
      style={{
        marginLeft: frameInset,
        marginRight: frameInset,
        background: `linear-gradient(90deg, ${tone.hex} 0%, transparent 100%)`,
      }}
    >
      <span
        className={`min-w-0 max-w-full truncate font-display font-extrabold leading-none -tracking-[0.01em] drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)] ${
          compact ? 'text-[12px]' : 'text-[17px]'
        }`}
      >
        {name}
      </span>
    </div>
  )
}

function Description({
  text,
  compact,
}: {
  text: string | null
  compact: boolean
}) {
  // Sans texte, la carte ne garde qu'un souffle sous son nom ; avec, la grande
  // carte réserve une hauteur constante pour que les cartes s'alignent.
  const minHeight = text ? (compact ? undefined : '78px') : '10px'
  return (
    <div
      className={`relative z-10 ${text ? (compact ? 'px-2 pt-2 pb-2' : 'px-3.25 pt-4 pb-2.75') : 'px-2 py-1'}`}
      style={minHeight ? { minHeight } : undefined}
    >
      {text && (
        <p
          className={`m-0 text-white leading-[1.42] drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)] ${
            compact ? 'text-[9px]' : 'text-[12px]'
          }`}
        >
          {text}
        </p>
      )}
    </div>
  )
}
