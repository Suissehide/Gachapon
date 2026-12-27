import { Link, useRouterState } from '@tanstack/react-router'
import {
  Layers,
  type LucideIcon,
  Store,
  Swords,
  Ticket,
  Users,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { cn } from '../../libs/utils.ts'
import { NotificationBadge } from '../notifications/NotificationBadge.tsx'
import { MobileNavTile, type MobileTile } from './MobileMenu.tsx'
import {
  groupBadge,
  isUnder,
  type NavGroupDef,
  type NavItem,
} from './NavGroup.tsx'

/** Identifiant du panneau, commun aux onglets et à la pastille du compte. */
export const MOBILE_PANEL_ID = 'mobile-nav-panel'

const GROUP_ICONS: Record<string, LucideIcon> = {
  collection: Layers,
  combat: Swords,
  commerce: Store,
  social: Users,
}

const tabClass =
  'relative flex h-full min-w-0 cursor-pointer flex-col items-center justify-center gap-1 text-[11.5px] font-semibold text-text-light outline-none focus-visible:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset'

const activeTabClass =
  "font-bold text-primary-darker before:absolute before:top-[-1px] before:h-[3px] before:w-9 before:rounded-b-[3px] before:bg-primary before:content-['']"

/**
 * Barre d'onglets du téléphone et de la tablette : les quatre familles de
 * pages, et Jouer au centre, toujours sous le pouce. Une famille ouvre ses
 * pages juste au-dessus (`MobileNavPanel`).
 *
 * Sa hauteur vit dans `--tabbar-h` (styles/_globals.css), que lisent les
 * pages plein écran et les barres collées en bas. Elle s'efface pendant un
 * combat (`data-immersive`).
 */
export function MobileTabBar({
  groups,
  playItem,
  openSection,
  onToggle,
  onNavigate,
}: {
  groups: NavGroupDef[]
  playItem: NavItem
  /** Section dont le panneau est ouvert, `null` s'il est fermé. */
  openSection: string | null
  onToggle: (section: string) => void
  onNavigate: () => void
}) {
  const { t } = useTranslation('layout')
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  const tab = (group: NavGroupDef) => {
    const Icon = GROUP_ICONS[group.id] ?? Layers
    const badge = groupBadge(group.items)
    const open = openSection === group.id
    // Panneau ouvert : c'est sa famille qui est repérée, pas la page derrière.
    const active = openSection
      ? open
      : group.items.some((item) => isUnder(pathname, item.to))
    return (
      <button
        key={group.id}
        type="button"
        aria-expanded={open}
        aria-controls={MOBILE_PANEL_ID}
        aria-label={
          badge
            ? t('appNav.groupBadgeAriaLabel', { section: group.label })
            : undefined
        }
        onClick={() => onToggle(group.id)}
        className={cn(tabClass, active && activeTabClass)}
      >
        <span className="relative">
          <Icon aria-hidden className="h-[22px] w-[22px]" />
          {badge && (
            <NotificationBadge
              shape={badge.count > 0 ? 'anchored' : 'dot'}
              tone={badge.tone}
              count={badge.count}
              className={cn(
                'ring-card',
                badge.count > 0
                  ? '-top-2 -right-3'
                  : 'absolute -top-1 -right-1.5',
              )}
            />
          )}
        </span>
        <span className="max-w-full truncate px-0.5">{group.label}</span>
      </button>
    )
  }

  const half = Math.ceil(groups.length / 2)
  const onPlay = !openSection && isUnder(pathname, playItem.to)

  return (
    <nav
      id="mobile-tabbar"
      aria-label={t('appNav.tabBarAriaLabel')}
      className="fixed inset-x-0 bottom-0 z-[41] h-[var(--tabbar-h)] border-t border-border bg-card shadow-[0_-8px_24px_-14px_rgba(27,23,38,0.35)] lg:hidden"
    >
      <div className="mx-auto grid h-full max-w-xl grid-cols-5">
        {groups.slice(0, half).map(tab)}
        <Link
          to={playItem.to}
          onClick={onNavigate}
          aria-current={onPlay ? 'page' : undefined}
          className="group relative flex h-full flex-col items-center justify-end pb-[9px] text-[11.5px] font-extrabold text-text outline-none"
        >
          <span className="absolute -top-5 grid h-[58px] w-[58px] place-items-center rounded-full bg-linear-135 from-primary to-secondary text-white shadow-[0_10px_20px_-8px_rgba(236,72,153,0.7)] ring-[5px] ring-card transition-transform group-focus-visible:ring-ring group-active:scale-95 motion-reduce:transition-none">
            <Ticket aria-hidden className="h-[26px] w-[26px]" />
          </span>
          {playItem.label}
        </Link>
        {groups.slice(half).map(tab)}
      </div>
    </nav>
  )
}

/** Panneau posé sur la barre d'onglets : les pages d'une famille, ou celles
    du compte. Le contenu reste monté pendant qu'il se replie. */
export function MobileNavPanel({
  open,
  title,
  tiles,
  footer,
  onClose,
}: {
  open: boolean
  title: string
  tiles: MobileTile[]
  footer?: ReactNode
  onClose: () => void
}) {
  return (
    <>
      <div
        aria-hidden="true"
        className={cn(
          'fixed inset-0 z-40 bg-black/45 transition-opacity duration-200 lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={onClose}
      />
      <section
        id={MOBILE_PANEL_ID}
        aria-label={title}
        // Replié, il reste monté : `inert` le sort du clavier et des lecteurs
        // d'écran.
        inert={!open}
        className={cn(
          'fixed inset-x-0 bottom-[var(--tabbar-h)] z-40 max-h-[calc(100dvh-var(--topbar-h)-var(--tabbar-h))] overflow-y-auto overscroll-contain rounded-t-3xl bg-background px-4 pt-[18px] pb-9 shadow-[0_-18px_40px_-18px_rgba(27,23,38,0.5)] transition-[transform,visibility] duration-300 ease-spring-soft motion-reduce:transition-none lg:hidden',
          open ? 'visible translate-y-0' : 'invisible translate-y-full',
        )}
      >
        <div className="mx-auto max-w-xl">
          <h2 className="mb-3 font-display text-[19px] font-extrabold text-text">
            {title}
          </h2>
          <div
            className={cn(
              'grid gap-2',
              tiles.length === 4 ? 'grid-cols-4' : 'grid-cols-3',
            )}
          >
            {tiles.map((tile) => (
              <MobileNavTile key={tile.to} tile={tile} onClick={onClose} />
            ))}
          </div>
          {footer}
        </div>
      </section>
    </>
  )
}
