import {
  Heart,
  type LucideIcon,
  Shield,
  Sword,
  Swords,
  Zap,
} from 'lucide-react'
import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useEffect,
  useState,
} from 'react'

import placeholderImg from '../../../assets/data/not-found.png'
import { ARCHETYPE_ICONS } from '../../../constants/archetypes.constant.ts'
import {
  type CardArchetype,
  type CardElement,
  ELEMENT_COLOR,
  ELEMENT_ICON,
} from '../../../constants/card.constant.ts'
import { currentLocale } from '../../../i18n/index.ts'
import { cn, formatNumber } from '../../../libs/utils.ts'
import {
  CARD_H,
  CARD_INK,
  CARD_W,
  CardFrame,
  isOpenFrame,
  SMALL_BOLD,
} from './CardFrame.tsx'
import {
  type CardImageSize,
  cardImage,
  handleCardImageError,
} from './cardImage.ts'
import { fitFontSize, splitCardName } from './cardName.ts'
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

export const STAT_ICONS: Record<StatKey, LucideIcon> = {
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
  /** Famille, écrite en petit au-dessus du nom. */
  setName: string
  imageUrl?: string | null
  isOwned?: boolean
  /** BRILLIANT / HOLOGRAPHIC render full-art foil overlays over the image. */
  variant?: string | null
  compact?: boolean
  /** Largeur d'affichage, pilote l'attribut `sizes` du `<img>` (défaut : déduit de `compact`). */
  imageSize?: CardImageSize
  /** Niveau, au centre du bord haut : il interrompt le fil du cadre. */
  level?: number | null
  /** Ligne de stats sous le nom. Ignorée en `compact`. */
  stats?: CardStats | null
  /** Puissance, à la place des stats sur une carte `compact`. */
  power?: number | null
  /** Icône d'élément, à gauche du niveau. */
  element?: CardElement | null
  /** Icône d'archétype, à droite du niveau. */
  archetype?: CardArchetype | null
  /** CSS `object-position` for the art image (e.g. `'50% 18%'`). */
  artPosition?: string
  /** Masque famille et nom ; stats ou puissance restent. */
  showName?: boolean
  /** Masque la seule famille, pour un sujet sans set (un boss de raid). */
  showSetName?: boolean
  /** Sur une vignette, niveau et élément en pastilles pleines dans le coin
   *  plutôt qu'en tête du cadre : lisibles sur une scène animée. */
  badges?: boolean
  /** Show a "NOUVEAU" badge in the top-right corner. Used by the pull reveal to
   *  flag first-time cards without extra external wrappers. */
  newBadge?: boolean
}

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
      <CardSvg>
        {/* Fond pâle : le fil prend la teinte pleine, la claire s'y perdrait. */}
        <CardFrame
          rarity={rarity}
          tone={{ ...tone, light: tone.hex }}
          gapTop={0}
        />
      </CardSvg>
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
  level = null,
  stats = null,
  power = null,
  element = null,
  archetype = null,
  artPosition,
  showName = true,
  showSetName = true,
  badges = false,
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

  return (
    <div
      ref={rootRef}
      className="@container absolute inset-0 isolate overflow-hidden shadow-[0_2px_4px_rgba(0,0,0,0.06),0_14px_30px_-18px_rgba(27,23,38,0.4)]"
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

      <CardChrome
        rarity={rarity}
        tone={tone}
        name={showName ? name : null}
        setName={showName && showSetName ? setName : ''}
        level={level}
        element={element}
        archetype={archetype}
        stats={compact ? null : stats}
        power={compact ? power : null}
        compact={compact}
        badges={badges}
      />
      <FinishRim variant={isOwned ? variant : null} radius={outerRadius} />

      {/* Sous le fil du haut, pour ne couvrir ni le niveau ni un coin. */}
      {newBadge && (
        <span className="absolute top-[13%] right-[7%] z-40 rounded-full bg-emerald-500/95 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-white shadow-lg shadow-emerald-600/40">
          Nouveau
        </span>
      )}
    </div>
  )
}

// ── Habillage ─────────────────────────────────────────────────────────────────

const FADE_BOTTOM =
  'linear-gradient(180deg, transparent 0%, color-mix(in srgb, var(--card-ink) 68%, transparent) 60%, color-mix(in srgb, var(--card-ink) 90%, transparent) 100%)'
const FADE_TOP =
  'linear-gradient(180deg, color-mix(in srgb, var(--card-ink) 72%, transparent) 0%, transparent 100%)'

// Cadre ajouré : une ombre douce sous les textes, l'image reste nue au bord.
const SHADE_BOTTOM =
  'radial-gradient(60% 62% at 50% 64%, color-mix(in srgb, var(--card-ink) 82%, transparent) 0%, color-mix(in srgb, var(--card-ink) 62%, transparent) 45%, transparent 100%)'
const SHADE_TOP =
  'radial-gradient(34% 62% at 50% 22%, color-mix(in srgb, var(--card-ink) 80%, transparent) 0%, color-mix(in srgb, var(--card-ink) 55%, transparent) 50%, transparent 100%)'

type ChromeProps = {
  rarity: string
  tone: RarityTone
  /** `null` = nom masqué. */
  name: string | null
  setName: string
  level: number | null
  element: CardElement | null
  archetype: CardArchetype | null
  stats: CardStats | null
  power: number | null
  compact: boolean
  badges: boolean
}

/**
 * Tout ce qui se pose sur l'illustration : fondus, cadre, niveau, nom, stats.
 * Un seul SVG de 240 × 360 mis à l'échelle de la carte, donc la même
 * composition de la fiche à la grille. Sous 95 px de large (bandeau d'équipe),
 * le détail devient illisible : un second dessin, plus gros, prend le relais.
 */
function CardChrome(props: ChromeProps) {
  const { rarity, compact, name, stats, power, badges } = props
  const open = isOpenFrame(rarity)
  const hasBottomText = name !== null || stats !== null || power !== null
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-10"
      style={{ '--card-ink': CARD_INK } as CSSProperties}
    >
      <div
        className="absolute inset-x-0 top-0 h-[18%]"
        style={{ background: open ? SHADE_TOP : FADE_TOP }}
      />
      {(hasBottomText || !open) && (
        <div
          className="absolute inset-x-0 bottom-0"
          style={{
            height: hasBottomText ? '39%' : '18%',
            background: open ? SHADE_BOTTOM : FADE_BOTTOM,
          }}
        />
      )}
      {!badges && (
        <CardSvg className={compact ? '@max-[95px]:hidden' : ''}>
          <FullLayout {...props} />
        </CardSvg>
      )}
      {(compact || badges) && (
        <CardSvg className={badges ? '' : 'hidden @max-[95px]:block'}>
          <TinyLayout {...props} />
        </CardSvg>
      )}
    </div>
  )
}

/** Repère de dessin de la carte. Décoratif : le nom est l'`alt` de l'image. */
function CardSvg({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <svg
      viewBox={`0 0 ${CARD_W} ${CARD_H}`}
      className={cn(
        'absolute inset-0 h-full w-full select-none font-display',
        className,
      )}
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

function ChromeText({
  x = CARD_W / 2,
  y,
  size,
  fill = '#fff',
  weight = 800,
  stretch = 75,
  anchor = 'middle',
  children,
}: {
  x?: number
  y: number
  size: number
  fill?: string
  weight?: number
  stretch?: number
  anchor?: 'start' | 'middle'
  children: ReactNode
}) {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      fill={fill}
      textAnchor={anchor}
      style={{ fontWeight: weight, fontStretch: `${stretch}%` }}
    >
      {children}
    </text>
  )
}

/** Élément, niveau et archétype sur une ligne centrée. */
function headerLayout(
  { level, element, archetype }: ChromeProps,
  levelSize: number,
  iconSize: number,
) {
  const levelWidth =
    level === null ? 0 : String(level).length * levelSize * 0.47
  const gap = iconSize * 0.45
  const parts = [
    element && iconSize,
    level !== null && levelWidth,
    archetype && iconSize,
  ].filter((w): w is number => typeof w === 'number')
  // Le niveau reste au milieu même si une seule icône l'accompagne.
  const iconOffset =
    level === null
      ? element && archetype
        ? iconSize * 0.72
        : 0
      : levelWidth / 2 + gap + iconSize / 2
  const halfWidth =
    parts.length === 0
      ? 0
      : level !== null && !(element || archetype)
        ? levelWidth / 2
        : iconOffset + iconSize / 2
  return { iconOffset, halfWidth }
}

function HeaderIcons({
  props: { element, archetype },
  offset,
  y,
  size,
}: {
  props: ChromeProps
  offset: number
  y: number
  size: number
}) {
  const ElementIcon = element ? ELEMENT_ICON[element] : null
  const ArchetypeIcon = archetype ? ARCHETYPE_ICONS[archetype] : null
  const left = CARD_W / 2 - size / 2
  return (
    <>
      {element && ElementIcon && (
        <ElementIcon
          x={left - offset}
          y={y - size / 2}
          width={size}
          height={size}
          color="#fff"
          fill={ELEMENT_COLOR[element]}
          strokeWidth={1.6}
        />
      )}
      {ArchetypeIcon && (
        <ArchetypeIcon
          x={left + offset}
          y={y - size / 2}
          width={size}
          height={size}
          color="#fff"
          strokeWidth={2}
        />
      )}
    </>
  )
}

function FullLayout(props: ChromeProps) {
  const { rarity, tone, level, stats, power, compact } = props
  // Une carte de grille fait la moitié d'une fiche : ses textes sont dessinés
  // plus gros pour rester lisibles.
  // Au niveau 100, trois chiffres et deux icônes doivent tenir au cartouche.
  const digits = String(level ?? '').length
  const levelSize = (compact ? 32 : 28) * (digits > 2 ? 0.8 : 1)
  const iconSize = compact ? 18 : 14
  const { iconOffset, halfWidth } = headerLayout(props, levelSize, iconSize)
  return (
    <>
      <CardFrame
        rarity={rarity}
        tone={tone}
        gapTop={halfWidth && halfWidth + 7}
      />
      {level !== null && (
        <ChromeText y={compact ? 26 : 24} size={levelSize}>
          {level}
        </ChromeText>
      )}
      <HeaderIcons
        props={props}
        offset={iconOffset}
        y={compact ? 15 : 14}
        size={iconSize}
      />
      <NameBlock {...props} />
      {stats && <StatsRow stats={stats} color={tone.light} />}
      {power !== null && <PowerRow power={power} color={tone.light} />}
    </>
  )
}

/** Famille, nom et titre, juste au-dessus des stats ou de la puissance. */
function NameBlock({
  tone,
  name,
  setName,
  stats,
  power,
  compact,
}: ChromeProps) {
  if (!name) {
    return null
  }
  const { short, title } = splitCardName(name)
  const titleSize = fitFontSize(title, 190, compact ? 16 : 13.5, 0.44)
  const nameSize = fitFontSize(short, 196, compact ? 34 : 31, 0.47)
  const baseline = power !== null ? 313 : stats ? 317 : 333
  const nameY = baseline - (title ? titleSize : 0)
  return (
    <>
      {setName && (
        <ChromeText
          y={nameY - nameSize * 0.86}
          size={compact ? 13 : 10.5}
          fill={tone.light}
          weight={600}
          stretch={100}
        >
          {setName}
        </ChromeText>
      )}
      <ChromeText y={nameY} size={nameSize}>
        {short}
      </ChromeText>
      {title && (
        <ChromeText
          y={baseline + 1}
          size={titleSize}
          fill={tone.light}
          weight={600}
          stretch={85}
        >
          {title}
        </ChromeText>
      )}
    </>
  )
}

/** Vignette : niveau, icônes et losanges en grand, sans texte. */
function TinyLayout(props: ChromeProps) {
  const { rarity, tone, level, badges } = props
  // Trois chiffres : le niveau rétrécit, sinon l'icône touche le cadre.
  const levelSize = String(level ?? '').length > 2 ? 52 : 66
  const iconSize = levelSize * 0.7
  const { iconOffset } = headerLayout(props, levelSize, iconSize)
  return (
    <>
      <CardFrame rarity={rarity} tone={tone} gapTop={0} bold={SMALL_BOLD} />
      {badges ? (
        <CornerBadges {...props} />
      ) : (
        <>
          {level !== null && (
            <ChromeText y={47 + levelSize * 0.35} size={levelSize}>
              {level}
            </ChromeText>
          )}
          <HeaderIcons
            props={props}
            offset={iconOffset}
            y={47}
            size={iconSize}
          />
        </>
      )}
    </>
  )
}

const BADGE = 84
const BADGE_X = 16

/** Pastilles du coin haut gauche : le niveau, puis l'élément dessous. */
function CornerBadges({ level, element, tone }: ChromeProps) {
  const ElementIcon = element ? ELEMENT_ICON[element] : null
  const center = BADGE_X + BADGE / 2
  const elementY = level === null ? center : center + BADGE + 10
  return (
    <>
      {level !== null && (
        <>
          <rect
            x={BADGE_X}
            y={BADGE_X}
            width={BADGE}
            height={BADGE}
            rx={20}
            fill={tone.hex}
            stroke="#fff"
            strokeWidth={4}
          />
          <ChromeText
            x={center}
            y={center + 19}
            size={String(level).length > 2 ? 46 : 54}
          >
            {level}
          </ChromeText>
        </>
      )}
      {element && ElementIcon && (
        <>
          <circle
            cx={center}
            cy={elementY}
            r={BADGE / 2}
            fill={ELEMENT_COLOR[element]}
            stroke="#fff"
            strokeWidth={4}
          />
          <ElementIcon
            x={center - 25}
            y={elementY - 25}
            width={50}
            height={50}
            color="#fff"
          />
        </>
      )}
    </>
  )
}

function StatsRow({ stats, color }: { stats: CardStats; color: string }) {
  const iconSize = 10
  const gap = 10
  const items = STAT_DEFS.map(({ key }) => ({
    key,
    value: stats[key],
    width: iconSize + 3 + String(stats[key]).length * 6.6,
  }))
  const total =
    items.reduce((sum, item) => sum + item.width, 0) + gap * (items.length - 1)
  // Des stats de fin de partie à cinq chiffres : la ligne rétrécit en bloc.
  const scale = Math.min(1, 164 / total)
  let x = 0
  return (
    <g
      transform={`translate(${(CARD_W - total * scale) / 2} 336) scale(${scale})`}
    >
      {items.map(({ key, value, width }) => {
        const Icon = STAT_ICONS[key]
        const left = x
        x += width + gap
        return (
          <g key={key}>
            <Icon
              x={left}
              y={-9.5}
              width={iconSize}
              height={iconSize}
              color={color}
              fill={color}
              strokeWidth={1.5}
            />
            <ChromeText
              x={left + iconSize + 3}
              y={0}
              size={12.5}
              weight={700}
              stretch={85}
              anchor="start"
            >
              {value}
            </ChromeText>
          </g>
        )
      })}
    </g>
  )
}

function PowerRow({ power, color }: { power: number; color: string }) {
  const label = formatNumber(power, currentLocale())
  const width = 16 + 4 + label.length * 8.6
  const left = (CARD_W - width) / 2
  return (
    <>
      <Swords
        x={left}
        y={322}
        width={16}
        height={16}
        color={color}
        strokeWidth={2.4}
      />
      <ChromeText
        x={left + 20}
        y={336}
        size={16.5}
        weight={700}
        stretch={85}
        anchor="start"
      >
        {label}
      </ChromeText>
    </>
  )
}

/** Tranche de la carte : or pour la brillante, irisée pour l'holographique. */
const FINISH_RIM: Record<string, string> = {
  BRILLIANT:
    'linear-gradient(135deg, #fff3c4 0%, #f2b13c 22%, #9a5f12 45%, #ffe08a 62%, #c98420 82%, #fff3c4 100%)',
  HOLOGRAPHIC:
    'conic-gradient(from 40deg, #7cf5ff, #a78bfa, #ff8ad8, #ffd36e, #8dffb0, #7cf5ff)',
}

function FinishRim({
  variant,
  radius,
}: {
  variant: string | null | undefined
  radius: string
}) {
  const background = variant ? FINISH_RIM[variant] : undefined
  if (!background) {
    return null
  }
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-10 p-[1.25%]"
      style={{
        background,
        borderRadius: radius,
        // Deux masques soustraits : il ne reste que la bordure (le padding).
        maskImage: 'linear-gradient(#000 0 0), linear-gradient(#000 0 0)',
        maskClip: 'content-box, border-box',
        maskComposite: 'exclude',
      }}
    />
  )
}
