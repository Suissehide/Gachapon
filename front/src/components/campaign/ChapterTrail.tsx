import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Lock,
  Swords,
} from 'lucide-react'
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

import type {
  CampaignChapter,
  CampaignStage,
  WandererView,
} from '../../api/campaign.api.ts'
import { useElementSize } from '../../hooks/useElementSize.ts'
import { cn } from '../../libs/utils.ts'
import { MiniBoard } from '../battle/MiniBoard.tsx'
import { Button } from '../ui/button.tsx'
import { BiomeImage } from './BiomeImage.tsx'
import {
  chapterGradient,
  chapterMeta,
  clearedCount,
  isChapterLocked,
} from './chapters.ts'
import { type TrailLayout, trailLayout } from './trailLayout.ts'

const TrailScene = lazy(() => import('./TrailScene.tsx'))

/** Le sentier d'un chapitre : son décor de combat, et ses dix niveaux. */
export function ChapterTrail({
  chapter,
  chapterCount,
  wanderer,
  onBack,
  onGo,
  onOpenStage,
  onOpenWanderer,
}: {
  chapter: CampaignChapter
  chapterCount: number
  wanderer: WandererView | null
  onBack: () => void
  onGo: (chapter: number) => void
  onOpenStage: (stage: CampaignStage) => void
  onOpenWanderer: () => void
}) {
  const { t } = useTranslation('combat')
  const { ref, size } = useElementSize()
  const scroller = useRef<HTMLDivElement | null>(null)
  const attach = useCallback(
    (el: HTMLDivElement | null) => {
      scroller.current = el
      ref(el)
    },
    [ref],
  )
  const layout = useMemo(
    () => size && trailLayout(size.width, size.height),
    [size],
  )
  // Bâtir un décor bloque la page un instant : l'image du biome s'affiche
  // d'abord, et la scène ne change de chapitre qu'à l'image suivante.
  const [staged, setStaged] = useState<CampaignChapter | null>(null)
  const [drawn, setDrawn] = useState<number | null>(null)
  const number = chapter.chapter
  useEffect(() => {
    const id = setTimeout(() => setStaged(chapter), 60)
    return () => clearTimeout(id)
  }, [chapter])
  const onReady = useCallback(() => setDrawn(number), [number])
  const ready = drawn === number && staged?.chapter === number

  // Sur téléphone le sentier dépasse l'écran : on arrive sur le niveau à jouer.
  const next = Math.max(
    0,
    chapter.stages.findIndex((s) => s.status === 'current'),
  )
  useLayoutEffect(() => {
    const el = scroller.current
    if (el && layout) {
      el.scrollTop = layout.spots[next].y - el.clientHeight * 0.55
    }
  }, [layout, next])

  const { title, hue } = chapterMeta(number)
  const locked = isChapterLocked(chapter)
  const here = wanderer?.chapter === number ? wanderer : null
  return (
    <section
      aria-label={title}
      className="absolute inset-0 animate-[trailArrive_450ms_ease-out] overflow-hidden bg-surface-3 motion-reduce:animate-none"
    >
      <div
        ref={attach}
        className="absolute inset-0 overflow-x-hidden overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {layout && (
          <div className="relative" style={{ height: layout.height }}>
            {staged !== null && (
              <Suspense fallback={null}>
                <TrailScene
                  // Tant que le chapitre attend son tour, la scène garde le
                  // précédent : elle est cachée par l'image du biome.
                  chapter={staged.chapter}
                  theme={staged.theme}
                  stages={staged.stages}
                  wandererStage={here?.stageId ?? null}
                  layout={layout}
                  onReady={onReady}
                />
              </Suspense>
            )}
            <div
              className={cn(
                'pointer-events-none absolute inset-0 overflow-hidden transition-[opacity,visibility] duration-500 motion-reduce:transition-none',
                // Invisible aussi : un flou plein écran coûterait à chaque image.
                ready && 'invisible opacity-0',
              )}
            >
              <BiomeImage theme={chapter.theme} className="scale-110 blur-md" />
            </div>
            <ol key={number} className="absolute inset-0 isolate">
              {chapter.stages.map((stage, i) => (
                <LevelPin
                  key={stage.id}
                  stage={stage}
                  spot={layout.spots[i]}
                  wanderer={here?.stageId === stage.id ? here : null}
                  onOpen={() =>
                    here?.stageId === stage.id
                      ? onOpenWanderer()
                      : onOpenStage(stage)
                  }
                />
              ))}
            </ol>
          </div>
        )}
      </div>

      <div className="absolute top-3 left-3 z-20 flex items-center gap-2 sm:top-5 sm:left-5">
        <Button
          variant="outline"
          onClick={onBack}
          aria-label={t('combat:campaign.map.back')}
          className="h-14 gap-2 rounded-2xl bg-card px-3.5 shadow-lg"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden sm:inline">
            {t('combat:campaign.map.back')}
          </span>
        </Button>
        <div className="flex h-14 items-center gap-3 rounded-2xl bg-card py-2 pr-4 pl-2 shadow-lg">
          <span
            className={cn(
              'grid h-10 w-10 place-items-center rounded-xl font-display text-lg font-extrabold text-white',
              locked && 'bg-board-rock-top',
            )}
            style={{ background: locked ? undefined : chapterGradient(hue) }}
          >
            {number}
          </span>
          <div>
            <h1 className="font-display text-lg leading-tight font-extrabold text-text">
              {title}
            </h1>
            <p className="font-mono text-[11px] font-bold text-text-light">
              {locked
                ? t('combat:campaign.locked')
                : t('combat:campaign.map.levels', {
                    done: clearedCount(chapter),
                    total: chapter.stages.length,
                  })}
            </p>
          </div>
        </div>
      </div>
      <ChapterArrow
        side="left"
        disabled={number <= 1}
        onClick={() => onGo(number - 1)}
        portrait={layout?.portrait}
      />
      <ChapterArrow
        side="right"
        disabled={number >= chapterCount}
        onClick={() => onGo(number + 1)}
        portrait={layout?.portrait}
      />
    </section>
  )
}

function ChapterArrow({
  side,
  disabled,
  onClick,
  portrait,
}: {
  side: 'left' | 'right'
  disabled: boolean
  onClick: () => void
  portrait: boolean | undefined
}) {
  const { t } = useTranslation('combat')
  const Icon = side === 'left' ? ChevronLeft : ChevronRight
  return (
    <Button
      variant="outline"
      size="icon"
      disabled={disabled}
      onClick={onClick}
      aria-label={
        side === 'left'
          ? t('combat:campaign.map.previous')
          : t('combat:campaign.map.next')
      }
      className={cn(
        'absolute z-20 rounded-full bg-card shadow-lg disabled:opacity-40',
        // Sur téléphone, au pouce, au-dessus de la barre d'équipe.
        portrait ? 'bottom-24 h-11 w-11' : 'top-[58%] h-12 w-12',
        side === 'left' ? 'left-3 sm:left-5' : 'right-3 sm:right-5',
      )}
    >
      <Icon className="h-5 w-5" />
    </Button>
  )
}

type PinState = CampaignStage['status'] | 'wanderer'

const PIN: Record<PinState, { card: string; arrow: string; board: string }> = {
  cleared: { card: 'bg-card text-text', arrow: 'bg-card', board: '' },
  current: {
    card: 'bg-primary text-white',
    arrow: 'bg-primary',
    board: 'bg-card',
  },
  wanderer: {
    card: 'bg-currency-energy text-white',
    arrow: 'bg-currency-energy',
    board: 'bg-card',
  },
  locked: {
    card: 'bg-card/80 text-text-light',
    arrow: 'bg-card/80',
    board: 'opacity-60 grayscale',
  },
}
const PIN_ICON = {
  cleared: Check,
  current: Swords,
  wanderer: Swords,
  locked: Lock,
} as const

function PinLabel({ stage, state }: { stage: CampaignStage; state: PinState }) {
  const boss = stage.isBoss && state !== 'wanderer'
  const Icon = boss ? Crown : PIN_ICON[state]
  return (
    <span className="flex items-center justify-center gap-1 font-display text-[13px] leading-none font-extrabold sm:text-sm">
      {stage.label}
      <Icon
        className={cn(
          'h-3.5 w-3.5',
          state === 'cleared' && (boss ? 'text-warning' : 'text-success'),
        )}
        strokeWidth={2.75}
      />
    </span>
  )
}

function usePinName(stage: CampaignStage, state: PinState, boardId: string) {
  const { t, i18n } = useTranslation(['combat', 'wanderer'])
  const boardKey = `combat:grid.board.${boardId}.name`
  return [
    state === 'wanderer'
      ? t('wanderer:levelCard.ariaLabel', { stage: stage.label })
      : t('combat:campaign.stageLabel', { label: stage.label }),
    stage.isBoss && t('combat:campaign.bossLabel'),
    i18n.exists(boardKey) && t(boardKey),
    state === 'locked' && t('combat:campaign.locked'),
  ]
    .filter(Boolean)
    .join(', ')
}

/** L'étiquette d'un niveau, plantée sur sa case : sa grille et son numéro. */
function LevelPin({
  stage,
  spot,
  wanderer,
  onOpen,
}: {
  stage: CampaignStage
  spot: TrailLayout['spots'][number]
  wanderer: WandererView | null
  onOpen: () => void
}) {
  const state: PinState = wanderer ? 'wanderer' : stage.status
  const boardId = wanderer?.boardId ?? stage.boardId
  const name = usePinName(stage, state, boardId)
  const locked = state === 'locked'
  const look = PIN[state]
  return (
    <li
      className="absolute -translate-x-1/2 -translate-y-full"
      // Un niveau plus bas à l'écran est devant.
      style={{ left: spot.x, top: spot.y, zIndex: Math.round(spot.y) }}
    >
      <button
        type="button"
        onClick={onOpen}
        disabled={locked}
        aria-label={name}
        aria-current={state === 'current' ? 'step' : undefined}
        className={cn(
          'group flex flex-col items-center transition-transform outline-none motion-reduce:transition-none',
          locked
            ? 'cursor-not-allowed'
            : 'cursor-pointer hover:-translate-y-1.5 focus-visible:-translate-y-1.5',
        )}
      >
        <span
          className={cn(
            'relative flex flex-col gap-1 rounded-2xl px-2 pt-1.5 pb-2 shadow-[0_5px_9px_rgba(27,23,38,0.32)] group-focus-visible:ring-3 group-focus-visible:ring-info',
            look.card,
          )}
        >
          {(state === 'current' || state === 'wanderer') && (
            <span
              className={cn(
                'absolute inset-0 -z-10 animate-ping rounded-2xl opacity-50 [animation-duration:2.2s] motion-reduce:animate-none',
                look.arrow,
              )}
            />
          )}
          <span
            className={cn(
              'grid h-9 w-15 place-items-center overflow-hidden rounded-[10px] sm:h-12 sm:w-20',
              look.board,
            )}
          >
            {wanderer?.imageUrl ? (
              <img
                src={wanderer.imageUrl}
                alt=""
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <MiniBoard boardId={boardId} className="h-full w-full" />
            )}
          </span>
          <PinLabel stage={stage} state={state} />
        </span>
        <span
          className={cn(
            '-mt-px h-2 w-3.5 [clip-path:polygon(0_0,100%_0,50%_100%)]',
            look.arrow,
          )}
        />
      </button>
    </li>
  )
}
