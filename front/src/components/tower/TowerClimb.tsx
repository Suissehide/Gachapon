import { Link } from '@tanstack/react-router'
import { ArrowDown, ArrowLeft, ArrowUp, Swords } from 'lucide-react'
import {
  lazy,
  type ReactNode,
  type RefObject,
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
  TowerFloorView,
  TowerSummary,
  TowerView,
} from '../../api/tower.api.ts'
import {
  ELEMENT_COLOR,
  ELEMENT_ICON,
  ELEMENT_LABELS,
} from '../../constants/card.constant.ts'
import { useElementSize } from '../../hooks/useElementSize.ts'
import { cn } from '../../libs/utils.ts'
import { MapPin } from '../battle/MapPin.tsx'
import { BiomeImage } from '../campaign/BiomeImage.tsx'
import { SLOT_ICONS, SLOT_LABELS } from '../collection/EquipmentSlotsPanel.tsx'
import { Button } from '../ui/button.tsx'
import { type ClimbLayout, climbLayout, scrollTo } from './climbLayout.ts'
import { climbSky } from './climbSky.ts'

const ClimbScene = lazy(() => import('./ClimbScene.tsx'))

/** D'où l'on arrive : quelques étages plus bas, pour monter jusqu'au sien. */
const RUN_UP = 3

/** L'étage à jouer ; le dernier quand la tour est vaincue. */
const nextFloor = (tower: TowerView) =>
  Math.min(tower.highestFloor, tower.floors.length - 1)

/** L'ascension d'une tour : ses étages, de bas en haut. */
export function TowerClimb({
  tower,
  towers,
  onOpenFloor,
  onOpenElements,
}: {
  tower: TowerView
  towers: TowerSummary[]
  onOpenFloor: (floor: TowerFloorView) => void
  onOpenElements: () => void
}) {
  const { ref, size } = useElementSize()
  const scroller = useRef<HTMLDivElement | null>(null)
  const attach = useCallback(
    (el: HTMLDivElement | null) => {
      scroller.current = el
      ref(el)
    },
    [ref],
  )
  const count = tower.floors.length
  const layout = useMemo(
    () => size && climbLayout(size.width, size.height, count),
    [size, count],
  )
  // Bâtir une tour bloque la page un instant : l'image du biome s'affiche
  // d'abord, et la scène ne change de tour qu'à l'image suivante.
  const [staged, setStaged] = useState<TowerView | null>(null)
  const [drawn, setDrawn] = useState<string | null>(null)
  useEffect(() => {
    const id = setTimeout(() => setStaged(tower), 60)
    return () => clearTimeout(id)
  }, [tower])
  const statuses = useMemo(
    () => staged?.floors.map((f) => f.status) ?? [],
    [staged],
  )
  const { theme } = tower
  const onReady = useCallback(() => setDrawn(theme), [theme])
  const ready = drawn === theme && staged?.theme === theme

  const mine = nextFloor(tower)
  const { away, follow, layers, goTo } = useClimb(scroller, layout, mine, ready)

  return (
    <section
      aria-label={tower.name}
      className="absolute inset-0 overflow-hidden bg-surface-3"
    >
      <div
        ref={attach}
        className="absolute inset-0 overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {layout && size && (
          <div style={{ height: layout.height }}>
            <div
              className="sticky top-0 isolate overflow-clip"
              style={{ height: size.height }}
            >
              <div
                ref={layers.sky}
                className="absolute inset-x-0 top-0"
                style={{
                  height: layout.height,
                  background: climbSky(theme, layout),
                }}
              />
              {staged && (
                <Suspense fallback={null}>
                  <ClimbScene
                    key={staged.theme}
                    theme={staged.theme}
                    floors={statuses}
                    layout={layout}
                    scroller={scroller}
                    onMove={follow}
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
                <BiomeImage theme={theme} className="scale-110 blur-md" />
              </div>
              <ol
                ref={layers.pins}
                className="absolute inset-x-0 top-0 isolate"
                style={{ height: layout.height }}
              >
                {tower.floors.map((floor, i) => (
                  <FloorPin
                    key={`${theme}-${floor.index}`}
                    floor={floor}
                    spot={layout.spots[i]}
                    onOpen={() => onOpenFloor(floor)}
                  />
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>

      <TowerHud tower={tower} towers={towers} onOpenElements={onOpenElements} />
      <FloorRail floors={tower.floors} mine={mine} goTo={goTo} />
      <BackToMine floor={mine} away={away} onClick={() => goTo(mine)} />
    </section>
  )
}

/**
 * Le défilement de l'ascension. Le ciel et les étiquettes suivent la caméra :
 * `follow` les déplace dans la même image qu'elle, sans passer par React.
 */
function useClimb(
  scroller: RefObject<HTMLDivElement | null>,
  layout: ClimbLayout | null,
  mine: number,
  ready: boolean,
) {
  const sky = useRef<HTMLDivElement>(null)
  const pins = useRef<HTMLOListElement>(null)
  // Où est passé l'étage à jouer : au-dessus de la vue, en dessous, ou visible.
  const [away, setAway] = useState<'up' | 'down' | null>(null)

  const follow = useCallback(() => {
    const top = scroller.current?.scrollTop ?? 0
    for (const layer of [sky.current, pins.current]) {
      if (layer) {
        layer.style.transform = `translate3d(0, ${-top}px, 0)`
      }
    }
  }, [scroller])

  const goTo = useCallback(
    (floor: number, behavior: ScrollBehavior = 'smooth') => {
      const el = scroller.current
      if (el && layout) {
        const still = matchMedia('(prefers-reduced-motion: reduce)').matches
        el.scrollTo({
          top: scrollTo(layout, floor, el.clientHeight),
          behavior: still ? 'instant' : behavior,
        })
      }
    },
    [scroller, layout],
  )

  useLayoutEffect(() => {
    const el = scroller.current
    if (!(el && layout)) {
      return
    }
    const onScroll = () => {
      follow()
      const y = layout.spots[mine].y - el.scrollTop
      setAway(y < 60 ? 'up' : y > el.clientHeight ? 'down' : null)
    }
    onScroll()
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [scroller, layout, mine, follow])

  // On arrive plus bas, puis on grimpe jusqu'à son étage une fois la tour
  // dessinée. Un simple changement de taille n'y fait que se recaler.
  const settled = useRef(false)
  useLayoutEffect(() => {
    if (!ready) {
      settled.current = false
    }
    goTo(settled.current ? mine : Math.max(0, mine - RUN_UP), 'instant')
    if (ready) {
      settled.current = true
      goTo(mine)
    }
  }, [ready, mine, goTo])

  return { away, follow, goTo, layers: { sky, pins } }
}

/** L'étiquette d'un étage, plantée sur son palier. */
function FloorPin({
  floor,
  spot,
  onOpen,
}: {
  floor: TowerFloorView
  spot: ClimbLayout['spots'][number]
  onOpen: () => void
}) {
  const { t, i18n } = useTranslation('combat')
  const boardKey = `combat:grid.board.${floor.boardId}.name`
  const name = [
    t('combat:towerFloors.climb.floor', { floor: floor.index }),
    floor.isBoss && t('combat:campaign.bossLabel'),
    i18n.exists(boardKey) && t(boardKey),
    floor.status === 'locked' && t('combat:campaign.locked'),
  ]
    .filter(Boolean)
    .join(', ')
  return (
    <MapPin
      state={floor.status}
      spot={spot}
      label={floor.index}
      isBoss={floor.isBoss}
      boardId={floor.boardId}
      name={name}
      onOpen={onOpen}
    />
  )
}

/** Le retour, la tour en cours, et le passage aux trois autres. */
function TowerHud({
  tower,
  towers,
  onOpenElements,
}: {
  tower: TowerView
  towers: TowerSummary[]
  onOpenElements: () => void
}) {
  const { t } = useTranslation('combat')
  const Icon = ELEMENT_ICON[tower.element]
  const slot = towers.find((tw) => tw.element === tower.element)?.slot
  const SlotIcon = slot && SLOT_ICONS[slot]
  return (
    <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-start justify-between gap-2 sm:inset-x-5 sm:top-5">
      <div className="pointer-events-auto flex items-center gap-2">
        <Button
          asChild
          variant="outline"
          className="h-14 gap-2 rounded-2xl bg-card px-3.5 shadow-lg"
        >
          <Link
            to="/tower"
            aria-label={t('combat:towerFloors.backToTowers')}
            title={t('combat:towerFloors.backToTowers')}
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">
              {t('combat:towerList.breadcrumb')}
            </span>
          </Link>
        </Button>
        <div className="flex h-14 items-center gap-3 rounded-2xl bg-card py-2 pr-4 pl-2 shadow-lg">
          <span
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white"
            style={{ background: ELEMENT_COLOR[tower.element] }}
          >
            <Icon className="h-5 w-5" />
          </span>
          <div>
            <h1 className="font-display text-lg leading-tight font-extrabold text-text">
              {tower.name}
            </h1>
            <p className="flex items-center gap-1.5 font-mono text-[11px] font-bold whitespace-nowrap text-text-light">
              {t('combat:towerFloors.climb.floors', {
                current: tower.highestFloor,
                total: tower.floors.length,
              })}
              {SlotIcon && (
                <span className="flex items-center gap-1">
                  <span aria-hidden>·</span>
                  <SlotIcon className="h-3 w-3" />
                  {t('combat:towerFloors.climb.slot', {
                    slot: SLOT_LABELS[slot],
                  })}
                </span>
              )}
            </p>
          </div>
        </div>
      </div>
      <div className="pointer-events-auto flex items-center gap-2">
        <nav
          aria-label={t('combat:towerFloors.climb.towers')}
          className="flex h-11 items-center gap-1 rounded-2xl bg-card px-1.5 shadow-lg"
        >
          {towers.map(({ element, name }) => (
            <TowerTab
              key={element}
              element={element}
              name={name}
              active={element === tower.element}
            />
          ))}
        </nav>
        <Button
          variant="outline"
          onClick={onOpenElements}
          title={t('combat:campaign.understandElements')}
          aria-label={t('combat:campaign.understandElements')}
          className="h-11 gap-2 rounded-2xl bg-card px-3.5 shadow-lg"
        >
          <Swords className="h-4 w-4 text-primary-dark" />
          <span className="hidden sm:inline">
            {t('combat:elementGuide.title')}
          </span>
        </Button>
      </div>
    </div>
  )
}

function TowerTab({
  element,
  name,
  active,
}: {
  element: TowerSummary['element']
  name: string
  active: boolean
}) {
  const Icon = ELEMENT_ICON[element]
  return (
    <Link
      to="/tower/$element"
      params={{ element: element.toLowerCase() }}
      // Passer d'une tour à l'autre n'empile pas l'historique.
      replace
      aria-label={name}
      aria-current={active ? 'page' : undefined}
      title={`${name} (${ELEMENT_LABELS[element]})`}
      className={cn(
        'grid h-8 w-8 place-items-center rounded-xl transition-colors outline-none focus-visible:ring-3 focus-visible:ring-info',
        active ? 'text-white' : 'hover:bg-muted',
      )}
      style={
        active
          ? { background: ELEMENT_COLOR[element] }
          : { color: ELEMENT_COLOR[element] }
      }
    >
      <Icon className="h-4 w-4" />
    </Link>
  )
}

/** L'échelle des étages : où l'on en est, et de quoi sauter à un autre. */
function FloorRail({
  floors,
  mine,
  goTo,
}: {
  floors: TowerFloorView[]
  mine: number
  goTo: (floor: number) => void
}) {
  const { t } = useTranslation('combat')
  const last = floors.length - 1
  const marks = floors
    .map((_, i) => i)
    .filter((i) => i === 0 || (i + 1) % 5 === 0)
  return (
    <nav
      aria-label={t('combat:towerFloors.climb.rail')}
      className="absolute top-1/2 right-5 z-20 hidden h-64 w-11 -translate-y-[60%] rounded-full bg-card shadow-lg sm:block"
    >
      <div className="absolute inset-x-0 inset-y-6">
        <span className="absolute inset-y-0 left-1/2 w-1.5 -translate-x-1/2 overflow-hidden rounded-full bg-muted">
          <span
            className="absolute inset-x-0 bottom-0 rounded-full bg-primary"
            style={{ height: `${(mine / last) * 100}%` }}
          />
        </span>
        {marks.map((i) => (
          <button
            key={i}
            type="button"
            onClick={() => goTo(i)}
            aria-label={t('combat:towerFloors.climb.goTo', { floor: i + 1 })}
            className={cn(
              'absolute left-1/2 grid h-8 w-8 -translate-x-1/2 translate-y-1/2 cursor-pointer place-items-center rounded-full border-2 bg-card font-mono text-[11px] font-extrabold transition-transform outline-none hover:scale-110 focus-visible:ring-3 focus-visible:ring-info motion-reduce:transition-none',
              i <= mine
                ? 'border-primary text-primary-dark'
                : 'border-border text-text-light',
            )}
            style={{ bottom: `${(i / last) * 100}%` }}
          >
            {i + 1}
          </button>
        ))}
      </div>
    </nav>
  )
}

/** Ramène à l'étage à jouer quand il est sorti de la vue. */
function BackToMine({
  floor,
  away,
  onClick,
}: {
  floor: number
  away: 'up' | 'down' | null
  onClick: () => void
}): ReactNode {
  const { t } = useTranslation('combat')
  if (!away) {
    return null
  }
  const Icon = away === 'up' ? ArrowUp : ArrowDown
  return (
    <Button
      onClick={onClick}
      className="absolute bottom-24 left-1/2 z-20 h-11 -translate-x-1/2 gap-2 rounded-full px-5 shadow-lg"
    >
      <Icon className="h-4 w-4" />
      {t('combat:towerFloors.climb.mine', { floor: floor + 1 })}
    </Button>
  )
}
