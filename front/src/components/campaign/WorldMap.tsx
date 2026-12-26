import { LocateFixed, Lock, Minus, Plus } from 'lucide-react'
import {
  type CSSProperties,
  type PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

import type { CampaignChapter } from '../../api/campaign.api.ts'
import cloud1 from '../../assets/images/world/cloud-1.webp'
import cloud2 from '../../assets/images/world/cloud-2.webp'
import cloud3 from '../../assets/images/world/cloud-3.webp'
import cloud4 from '../../assets/images/world/cloud-4.webp'
import sea from '../../assets/images/world/sea.webp'
import world from '../../assets/images/world/world.webp'
import worldSmall from '../../assets/images/world/world-small.webp'
import { useElementSize } from '../../hooks/useElementSize.ts'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion.ts'
import { cn } from '../../libs/utils.ts'
import { Button } from '../ui/button.tsx'
import {
  chapterGradient,
  chapterMeta,
  clearedCount,
  isChapterLocked,
} from './chapters.ts'
import { mapLayout, ZOOMS } from './mapLayout.ts'
import { mapRim } from './mapRim.ts'
import {
  CHAPTER_FEET,
  CHAPTER_LABELS,
  CLOUDS,
  LEVEL_SPOTS,
  type MapPoint,
  SEA_TILE,
} from './worldMap.data.ts'

const CLOUD_IMAGES = [cloud1, cloud2, cloud3, cloud4]
/** Largeur d'un nuage, en fraction de la carte. */
const CLOUD_WIDTH = 0.066
/** Durée du plongeon vers un chapitre. */
const DIVE_MS = 420
/** Au-delà, un appui de souris déplace la carte et ne clique plus. */
const DRAG_PX = 5

const place = ([x, y]: MapPoint): CSSProperties => ({
  left: `${x * 100}%`,
  top: `${y * 100}%`,
})

/** Le continent de la campagne : un chapitre par région, à cliquer. */
export function WorldMap({
  chapters,
  currentChapter,
  focusChapter,
  wandererChapter,
  onPick,
}: {
  chapters: CampaignChapter[]
  currentChapter: number
  /** Chapitre au centre à l'ouverture. */
  focusChapter: number
  wandererChapter: number | null
  onPick: (chapter: number) => void
}) {
  const { t } = useTranslation('combat')
  const calm = usePrefersReducedMotion()
  const { ref, size } = useElementSize()
  const scroller = useRef<HTMLDivElement | null>(null)
  const [step, setStep] = useState(0)
  const [diving, setDiving] = useState<number | null>(null)
  const layout = useMemo(
    () => size && mapLayout(size.width, size.height, ZOOMS[step]),
    [size, step],
  )
  const attach = useCallback(
    (el: HTMLDivElement | null) => {
      scroller.current = el
      ref(el)
    },
    [ref],
  )

  /** Point de la carte au centre de l'écran : un zoom ou une rotation le garde. */
  const center = useRef<MapPoint>(
    CHAPTER_FEET[focusChapter - 1] ?? CHAPTER_FEET[0],
  )
  const applied = useRef(false)
  useLayoutEffect(() => {
    const el = scroller.current
    if (!(el && layout)) {
      return
    }
    applied.current = true
    const { image } = layout
    el.scrollLeft =
      image.left + center.current[0] * image.width - el.clientWidth / 2
    el.scrollTop =
      image.top + center.current[1] * image.height - el.clientHeight / 2
  }, [layout])
  const onScroll = () => {
    const el = scroller.current
    if (!(el && layout) || applied.current) {
      applied.current = false
      return
    }
    const { image } = layout
    center.current = [
      (el.scrollLeft + el.clientWidth / 2 - image.left) / image.width,
      (el.scrollTop + el.clientHeight / 2 - image.top) / image.height,
    ]
  }
  const recenter = () => {
    const el = scroller.current
    const at = CHAPTER_FEET[currentChapter - 1]
    if (el && layout && at) {
      el.scrollTo({
        left:
          layout.image.left + at[0] * layout.image.width - el.clientWidth / 2,
        top:
          layout.image.top + at[1] * layout.image.height - el.clientHeight / 2,
        behavior: calm ? 'auto' : 'smooth',
      })
    }
  }

  const drag = useDragToScroll(scroller)

  useEffect(() => {
    if (diving === null) {
      return
    }
    const id = setTimeout(() => onPick(diving), calm ? 0 : DIVE_MS)
    return () => clearTimeout(id)
  }, [diving, calm, onPick])

  const open = useMemo(
    () =>
      new Set(
        chapters.filter((c) => !isChapterLocked(c)).map((c) => c.chapter),
      ),
    [chapters],
  )
  const foot = diving === null ? null : CHAPTER_FEET[diving - 1]
  return (
    <div className="absolute inset-0 bg-map-sea">
      <div
        ref={attach}
        onScroll={onScroll}
        {...drag}
        className="absolute inset-0 cursor-grab touch-pan-x touch-pan-y overflow-auto overscroll-contain [scrollbar-width:none] active:cursor-grabbing [&::-webkit-scrollbar]:hidden"
      >
        {layout && (
          <div
            className="relative overflow-hidden"
            style={{ width: layout.width, height: layout.height }}
          >
            <Sea width={layout.image.width} />
            <Haze />
            <div
              className={cn(
                'absolute transition-[transform,opacity] ease-in motion-reduce:transition-none',
                foot && 'scale-[2.6] opacity-0',
              )}
              style={{
                ...layout.image,
                transitionDuration: `${DIVE_MS}ms`,
                transformOrigin: foot
                  ? `${foot[0] * 100}% ${foot[1] * 100}%`
                  : undefined,
              }}
            >
              <img
                src={world}
                srcSet={`${worldSmall} 2100w, ${world} 4200w`}
                sizes={`${Math.round(layout.image.width)}px`}
                alt=""
                draggable={false}
                className="absolute inset-0 h-full w-full select-none"
              />
              <LevelDots chapters={chapters} />
              <Clouds open={open} />
              {chapters.map((c) => (
                <ChapterMark
                  key={c.chapter}
                  chapter={c}
                  current={c.chapter === currentChapter}
                  wanderer={c.chapter === wandererChapter}
                  onPick={() => setDiving(c.chapter)}
                />
              ))}
            </div>
            <Rim width={layout.width} height={layout.height} />
          </div>
        )}
      </div>
      <div className="absolute right-4 bottom-28 z-10 hidden flex-col gap-2 sm:flex">
        <Button
          variant="outline"
          size="icon"
          className="bg-card shadow-lg disabled:opacity-60"
          aria-label={t('combat:campaign.map.zoomIn')}
          disabled={step === ZOOMS.length - 1}
          onClick={() => setStep((s) => s + 1)}
        >
          <Plus className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="bg-card shadow-lg disabled:opacity-60"
          aria-label={t('combat:campaign.map.zoomOut')}
          disabled={step === 0}
          onClick={() => setStep((s) => s - 1)}
        >
          <Minus className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="bg-card shadow-lg disabled:opacity-60"
          aria-label={t('combat:campaign.map.recenter')}
          onClick={recenter}
        >
          <LocateFixed className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}

/** La mer, jusqu'aux bords de l'écran : un carreau répété, au lent courant. */
function Sea({ width }: { width: number }) {
  const [w, h] = SEA_TILE.map((v) => v * width)
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute animate-[seaDrift_260s_linear_infinite] motion-reduce:animate-none"
      style={
        {
          inset: `-${h}px 0 0 -${w}px`,
          backgroundImage: `url(${sea})`,
          backgroundSize: `${w}px ${h}px`,
          '--sea-w': `${w}px`,
          '--sea-h': `${h}px`,
        } as CSSProperties
      }
    />
  )
}

/** La mer pâlit vers les quatre bords, comme prise dans la brume. */
function Haze() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 shadow-[inset_0_0_110px_45px_var(--map-haze)]"
    />
  )
}

/** Un banc de nuages tout autour : la carte s'y perd au lieu d'être coupée. */
function Rim({ width, height }: { width: number; height: number }) {
  const clouds = useMemo(() => mapRim(width, height), [width, height])
  return CLOUD_IMAGES.map((src, layer) => (
    <div
      key={src}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 animate-[cloudDrift_9s_ease-in-out_infinite_alternate] motion-reduce:animate-none"
      style={{ animationDelay: `${layer * -3}s` }}
    >
      {clouds
        .filter((c) => c.kind === layer)
        .map((c) => (
          <img
            key={`${c.x}-${c.y}`}
            src={src}
            alt=""
            draggable={false}
            className="absolute max-w-none -translate-1/2"
            style={{ left: c.x, top: c.y, width: c.width }}
          />
        ))}
    </div>
  ))
}

/** À la souris, tirer la carte la déplace ; au doigt, le navigateur le fait. */
function useDragToScroll(scroller: { current: HTMLDivElement | null }) {
  const from = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  return {
    onPointerDown: (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button === 0) {
        from.current = { x: e.clientX, y: e.clientY, moved: false }
      }
    },
    onPointerMove: (e: PointerEvent) => {
      const start = from.current
      const el = scroller.current
      if (!(start && el)) {
        return
      }
      if (e.buttons === 0) {
        from.current = null
        return
      }
      const [dx, dy] = [e.clientX - start.x, e.clientY - start.y]
      if (start.moved || Math.hypot(dx, dy) > DRAG_PX) {
        el.scrollBy(-dx, -dy)
        from.current = { x: e.clientX, y: e.clientY, moved: true }
      }
    },
    // En capture : le clic qui finit un déplacement n'ouvre pas de chapitre.
    onClickCapture: (e: { stopPropagation: () => void }) => {
      if (from.current?.moved) {
        e.stopPropagation()
      }
      from.current = null
    },
  }
}

/** Les niveaux le long du chemin, dans les chapitres ouverts. */
function LevelDots({ chapters }: { chapters: CampaignChapter[] }) {
  return chapters
    .filter((c) => !isChapterLocked(c))
    .flatMap((c) =>
      c.stages.map((stage) => {
        const at = LEVEL_SPOTS[(c.chapter - 1) * 10 + stage.index - 1]
        if (!at) {
          return null
        }
        const current = stage.status === 'current'
        return (
          <span
            key={stage.id}
            aria-hidden="true"
            style={{
              ...place(at),
              borderColor:
                stage.status === 'cleared'
                  ? `hsl(${chapterMeta(c.chapter).hue} 65% 45%)`
                  : undefined,
            }}
            className={cn(
              'pointer-events-none absolute -translate-1/2 rounded-full border-[1.5px] shadow-sm',
              stage.isBoss ? 'h-3 w-3' : 'h-2 w-2',
              stage.status === 'cleared' && 'bg-card',
              stage.status === 'locked' && 'border-board-edge bg-surface-3/80',
              current && 'z-10 h-4 w-4 border-2 border-card bg-primary',
            )}
          >
            {current && (
              <span className="absolute -inset-1 animate-ping rounded-full bg-primary/60 motion-reduce:animate-none" />
            )}
          </span>
        )
      }),
    )
}

/** Quatre nappes qui dérivent : assez pour vivre, sans animer chaque nuage. */
function Clouds({ open }: { open: Set<number> }) {
  const shown = CLOUDS.filter(
    (c) => !open.has(c.chapter) && c.hides.every((n) => !open.has(n)),
  )
  return CLOUD_IMAGES.map((src, layer) => (
    <div
      key={src}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 animate-[cloudDrift_9s_ease-in-out_infinite_alternate] motion-reduce:animate-none"
      style={{ animationDelay: `${layer * -4}s` }}
    >
      {shown
        .filter((_, i) => i % CLOUD_IMAGES.length === layer)
        .map((c) => (
          <img
            key={`${c.x}-${c.y}`}
            src={src}
            alt=""
            draggable={false}
            className="absolute -translate-1/2"
            style={{
              ...place([c.x, c.y]),
              width: `${c.size * CLOUD_WIDTH * 100}%`,
            }}
          />
        ))}
    </div>
  ))
}

/** Le nom d'un chapitre et la région sous lui, en un seul bouton. */
function ChapterMark({
  chapter,
  current,
  wanderer,
  onPick,
}: {
  chapter: CampaignChapter
  current: boolean
  wanderer: boolean
  onPick: () => void
}) {
  const { t } = useTranslation(['combat', 'wanderer'])
  const label = CHAPTER_LABELS[chapter.chapter - 1]
  const foot = CHAPTER_FEET[chapter.chapter - 1]
  if (!(label && foot)) {
    return null
  }
  const { title, hue } = chapterMeta(chapter.chapter)
  const locked = isChapterLocked(chapter)
  const progress = locked
    ? t('combat:campaign.locked')
    : `${clearedCount(chapter)}/${chapter.stages.length}`
  return (
    <button
      type="button"
      onClick={onPick}
      aria-label={t('combat:campaign.map.openChapter', {
        n: chapter.chapter,
        title,
        progress,
      })}
      aria-current={current ? 'step' : undefined}
      className="group absolute flex w-[8%] -translate-x-1/2 cursor-pointer flex-col items-center outline-none"
      style={{
        ...place(label),
        height: `${(foot[1] - label[1] + 0.03) * 100}%`,
      }}
    >
      <span
        className={cn(
          '-translate-y-1/2 flex items-center gap-1.5 rounded-full py-[3px] pr-2.5 pl-[3px] font-display text-[12.5px] font-extrabold whitespace-nowrap shadow-[0_4px_14px_rgba(27,23,38,0.28)] transition-transform group-hover:scale-110 group-focus-visible:scale-110 group-focus-visible:ring-3 group-focus-visible:ring-info motion-reduce:transition-none',
          locked ? 'bg-card/90 text-text-light' : 'bg-card text-text',
          current && 'ring-3 ring-primary',
        )}
      >
        <span
          className={cn(
            'grid h-[22px] min-w-[22px] place-items-center rounded-full text-[11px] text-white',
            locked && 'bg-board-rock-top',
          )}
          style={{ background: locked ? undefined : chapterGradient(hue) }}
        >
          {locked ? <Lock className="h-3 w-3" /> : chapter.chapter}
        </span>
        {title}
        {!locked && (
          <span className="font-mono text-[10px] font-bold text-text-light">
            {progress}
          </span>
        )}
        {wanderer && (
          <span
            role="img"
            aria-label={t('wanderer:levelCard.eyebrow')}
            className="h-2.5 w-2.5 animate-pulse rounded-full bg-currency-energy ring-3 ring-currency-energy/25"
          />
        )}
      </span>
    </button>
  )
}
