import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import {
  ArrowRight,
  Award,
  Castle,
  CircleUser,
  ClipboardList,
  Coins,
  FlaskConical,
  GalleryVerticalEnd,
  Layers,
  LogOut,
  type LucideIcon,
  Map as MapIcon,
  Network,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  Target,
  Ticket,
  Trophy,
  Users,
  Zap,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { TeamsApi } from '../../api/teams.api.ts'
import { apiUrl } from '../../constants/config.constant.ts'
import { useCardBackUnlocks } from '../../hooks/useCardBackUnlocks.ts'
import { useDailyShopIsNew } from '../../hooks/useDailyShopIsNew.ts'
import { currentLocale, type Locale } from '../../i18n/index.ts'
import { wsClient } from '../../lib/ws.ts'
import { cn, formatNumber } from '../../libs/utils.ts'
import { useWanderer } from '../../queries/useCampaign.ts'
import { useCombatPoints } from '../../queries/useCombatPoints.ts'
import { useTokenBalance } from '../../queries/useGacha.ts'
import { useOrders } from '../../queries/useOrders.ts'
import { useRewardsLive } from '../../queries/useRewards.ts'
import type { AuthUser } from '../../stores/auth.store'
import { useAuthStore, useIsGuest } from '../../stores/auth.store'
import { ChangelogButton } from '../changelog/ChangelogButton.tsx'
import { NotificationsBadge } from '../notifications/NotificationsBadge.tsx'
import { RewardsBadge } from '../rewards/RewardsBadge.tsx'
import { LocaleSwitcher } from '../shared/LocaleSwitcher.tsx'
import { TeamEmblem } from '../shared/TeamEmblem.tsx'
import { ConfirmPopup } from '../team/ConfirmPopup.tsx'
import { Button } from '../ui/button.tsx'
import {
  CapsuleIcon,
  MobileMenuShell,
  MobileNavSection,
  type MobileTile,
  useMobileMenu,
} from './MobileMenu.tsx'
import {
  isUnder,
  NavGroup,
  type NavGroupDef,
  type NavItem,
} from './NavGroup.tsx'

/** Pastille de la boutique dans la nav. Dans la boutique, c'est celle de
    l'onglet Cartes qui prend le relais. */
function useNavShopIsNew(enabled: boolean) {
  const onShop = useRouterState({
    select: (state) => isUnder(state.location.pathname, '/shop'),
  })
  return useDailyShopIsNew(enabled) && !onShop
}

// `flex items-center` : un <button> (trigger de dropdown) centre son contenu
// différemment d'un <a> en flux bloc normal côté Chrome — sans ça, les
// onglets simples et les groupes déroulants ne partagent pas la même ligne de base.
const tabClass =
  'relative flex cursor-pointer items-center whitespace-nowrap px-[18px] pt-[15px] pb-[14px] text-[15.5px] font-semibold text-text-light/70 transition-colors hover:text-text [&.active]:text-primary-dark [&.active>span:last-child]:bg-linear-to-r [&.active>span:last-child]:from-primary [&.active>span:last-child]:to-secondary'

/** Équipes du sous-menu Social. `useQuery` direct plutôt que `useMyTeams` :
    même cache, sans le loader global qu'allumerait une requête désactivée. */
function useNavTeams() {
  const isGuest = useIsGuest()
  const signedIn = useAuthStore((s) => Boolean(s.user))
  return useQuery({
    queryKey: ['teams'],
    queryFn: () => TeamsApi.getMyTeams(),
    enabled: signedIn && !isGuest,
  }).data?.teams
}

export function Navbar() {
  const { t } = useTranslation(['layout', 'combat', 'home', 'guest'])

  const isGuest = useIsGuest()
  const user = useAuthStore((s) => s.user)
  const { data: orders } = useOrders({ enabled: Boolean(user) })
  // La socket vit tant qu'un joueur est connecté, sur toutes les pages :
  // ouverte seulement sur /play, les lots de raid versés par un coéquipier
  // n'allumaient la pastille qu'en revenant sur la page d'équipe.
  const userId = user?.id
  useEffect(() => {
    if (!userId) {
      return
    }
    wsClient.connect(apiUrl)
    return () => wsClient.disconnect()
  }, [userId])
  useRewardsLive()
  // Le cap journalier ne se voit pas dans `deliverable` (le serveur l'ignore
  // volontairement) : la pastille doit donc le recroiser elle-même, sinon
  // elle reste allumée une fois le quota du jour atteint.
  const deliverableOrders =
    orders && orders.deliveriesLeft > 0
      ? orders.slots.filter((s) => s.order?.deliverable).length
      : 0
  const shopIsNew = useNavShopIsNew(Boolean(user))
  const hasWanderer = useWanderer().data.wanderer !== null
  const myTeams = useNavTeams()
  const newCardBacks = useCardBackUnlocks(Boolean(user))

  // Source unique de la navigation : barre desktop (déroulants) et menu
  // mobile (sections) lisent tous deux ce tableau. Le menu mobile y ajoute
  // les pages du compte, que l'ordinateur atteint par l'avatar.
  const playItem: NavItem = { to: '/play', label: t('layout:appNav.play') }
  const navGroups: NavGroupDef[] = [
    {
      id: 'collection',
      label: t('layout:appNav.groups.collection'),
      items: [
        { to: '/collection', label: t('layout:appNav.cards') },
        {
          to: '/card-backs',
          label: t('layout:appNav.cardBacks'),
          badge: newCardBacks,
          badgeTone: 'gain',
        },
        { to: '/equipment', label: t('layout:appNav.equipment') },
        {
          to: '/skills',
          label: t('layout:admin.nav.skills'),
          badge: user?.skillPoints ?? 0,
          badgeTone: 'gain',
        },
        { to: '/alchemy', label: t('layout:appNav.alchemy') },
      ],
    },
    {
      id: 'combat',
      label: t('layout:appNav.groups.combat'),
      items: [
        {
          to: '/campaign',
          label: t('combat:teamLabel.campaign'),
          badge: hasWanderer ? 1 : 0,
          badgeTone: 'gain',
          badgeDot: true,
        },
        { to: '/tower', label: t('layout:appNav.tower') },
        { to: '/dummy', label: t('layout:appNav.dummy') },
      ],
    },
    {
      id: 'commerce',
      label: t('layout:appNav.groups.commerce'),
      items: [
        {
          to: '/shop',
          label: t('layout:admin.nav.shop'),
          badge: shopIsNew ? 1 : 0,
          badgeTone: 'gain',
          badgeDot: true,
        },
        {
          to: '/orders',
          label: t('layout:appNav.orders'),
          badge: deliverableOrders,
          badgeTone: 'alert',
        },
      ],
    },
    {
      id: 'social',
      label: t('layout:appNav.groups.social'),
      items: [
        {
          to: '/team',
          label: t('home:community.teams.title'),
          locked: isGuest,
          teams: myTeams,
        },
        { to: '/leaderboard', label: t('layout:appNav.leaderboard') },
      ],
    },
  ]

  const accountTiles: MobileTile[] = user
    ? [
        {
          to: `/profile/${user.username}`,
          label: t('layout:appNav.profile'),
          icon: <CircleUser />,
        },
        {
          to: '/quests',
          label: t('layout:appNav.quests'),
          icon: <Target />,
        },
        {
          to: '/achievements',
          label: t('layout:appNav.achievements'),
          icon: <Award />,
        },
        {
          to: '/settings',
          label: t('layout:appNav.settings'),
          icon: <Settings />,
        },
      ]
    : []
  const mobileSections = [
    ...navGroups.map((g) => ({
      id: g.id,
      label: g.label,
      tiles: g.items.flatMap(mobileTilesOf),
    })),
    {
      id: 'account',
      label: t('layout:appNav.groups.account'),
      tiles: accountTiles,
    },
  ].filter((section) => section.tiles.length > 0)

  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const { menuOpen, setMenuOpen, closeMenu } = useMobileMenu()
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false)

  const doLogout = async () => {
    await logout()
    await navigate({ to: '/' })
  }

  // Un invité qui se déconnecte perd sa progression pour de bon (pas d'email
  // ni de compte lié) : on demande confirmation au lieu de déconnecter direct.
  const handleLogout = () => {
    if (isGuest) {
      setConfirmLogoutOpen(true)
      return
    }
    void doLogout()
  }

  return (
    <>
      <nav className="fixed top-0 z-50 w-full border-b border-border bg-background">
        {/* Mobile / tablet — resources row (jetons · poussière · or · énergie) */}
        {user && (
          <div className="flex h-12 items-center gap-1 overflow-x-auto px-3 lg:hidden">
            <TokensPill />
            <Wallet user={user} />
            <Energy />
          </div>
        )}

        {/* Mobile / tablet bar — single compact row */}
        <div className="flex h-12 items-center justify-between gap-3 px-4 pb-1.5 lg:hidden">
          <BrandLink onClick={closeMenu} compact />
          <div className="flex items-center gap-2">
            {user && (
              <>
                <ChangelogButton />
                <NotificationsBadge />
                <RewardsBadge
                  pendingRewardsCount={user.pendingRewardsCount ?? 0}
                />
              </>
            )}
            <button
              type="button"
              aria-label={
                menuOpen
                  ? t('layout:appNav.closeMenuAriaLabel')
                  : t('layout:appNav.openMenuAriaLabel')
              }
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-muted"
              onClick={() => setMenuOpen((o) => !o)}
            >
              <CapsuleIcon open={menuOpen} />
            </button>
          </div>
        </div>

        {/* Desktop — two-row design */}
        <div className="hidden lg:flex lg:flex-col">
          {/* Row 1 — brand · resources · divider · account */}
          <div className="flex h-[60px] items-center gap-[22px] px-[26px]">
            <BrandLink />
            <div className="flex-1" />
            {user && (
              <>
                <div className="flex items-center gap-2">
                  <TokensPill />
                  <Wallet user={user} />
                  <Energy />
                </div>
                <span aria-hidden className="h-[30px] w-px bg-text/[0.12]" />
                <div className="flex items-center gap-2">
                  <ChangelogButton />
                  <NotificationsBadge />
                  <RewardsBadge
                    pendingRewardsCount={user.pendingRewardsCount ?? 0}
                  />
                </div>
              </>
            )}
          </div>

          {/* Row 2 — navigation tabs + logout */}
          <div className="flex items-stretch justify-between border-t border-text/[0.07] px-[26px]">
            <nav className="flex items-stretch gap-[2px]">
              <Link to={playItem.to} className={tabClass}>
                <span className="relative inline-flex items-center gap-1.5">
                  {playItem.label}
                </span>
                <span
                  aria-hidden
                  className="pointer-events-none absolute right-3 bottom-0 left-3 h-[3px] rounded-t-[3px] bg-transparent"
                />
              </Link>
              {navGroups.map((group) => (
                <NavGroup key={group.id} group={group} tabClass={tabClass} />
              ))}
            </nav>
            <div className="flex items-center gap-3 self-center">
              <LocaleSwitcher />
              {user && (
                <>
                  <Link
                    to="/profile/$username"
                    params={{ username: user.username }}
                    title={t('layout:appNav.myProfileTitle')}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-linear-to-br from-primary to-secondary text-xs font-bold text-white ring-2 ring-primary/20 transition-all hover:ring-primary/50"
                  >
                    {user.username[0]?.toUpperCase()}
                  </Link>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleLogout}
                    aria-label={t('layout:appNav.logoutAriaLabel')}
                    title={t('layout:appNav.logoutAriaLabel')}
                    className="my-2 h-10 w-10 rounded-[11px] text-text-light/40 hover:bg-text/[0.06] hover:text-destructive"
                  >
                    <LogOut className="h-[19px] w-[19px]" />
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      <MobileMenuShell
        id="mobile-menu"
        open={menuOpen}
        onClose={closeMenu}
        topOffset="var(--topbar-h)"
      >
        <Button
          asChild
          variant="gradient"
          className={cn(
            'h-11 rounded-xl text-base transition-[opacity,transform] duration-300 ease-spring-pop',
            menuOpen ? 'translate-y-0 opacity-100' : '-translate-y-3 opacity-0',
          )}
        >
          <Link to={playItem.to} onClick={closeMenu}>
            <Ticket className="h-5 w-5" />
            {playItem.label}
          </Link>
        </Button>
        {mobileSections.map((section, i) => (
          <MobileNavSection
            key={section.id}
            label={section.label}
            tiles={section.tiles}
            index={i}
            open={menuOpen}
            onNavigate={closeMenu}
          />
        ))}

        <div className="mt-2 flex items-center justify-between border-t border-border/60 px-1 pt-1">
          <LocaleSwitcher className="h-10" />
          {user && (
            <Button
              variant="ghost"
              onClick={() => {
                handleLogout()
                closeMenu()
              }}
              className="h-10 gap-2 px-2 text-text-light hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="h-4 w-4" />
              {t('layout:appNav.logoutAriaLabel')}
            </Button>
          )}
        </div>
      </MobileMenuShell>

      <ConfirmPopup
        open={confirmLogoutOpen}
        onOpenChange={setConfirmLogoutOpen}
        title={t('guest:warnings.logoutTitle')}
        description={t('guest:warnings.logoutDescription')}
        confirmLabel={t('guest:warnings.logoutConfirm')}
        onConfirm={() => void doLogout()}
      />
    </>
  )
}

const NAV_ICONS: Record<NavItem['to'], LucideIcon> = {
  '/play': Ticket,
  '/collection': Layers,
  '/card-backs': GalleryVerticalEnd,
  '/equipment': Shield,
  '/skills': Network,
  '/alchemy': FlaskConical,
  '/campaign': MapIcon,
  '/tower': Castle,
  '/dummy': Swords,
  '/shop': ShoppingBag,
  '/orders': ClipboardList,
  '/team': Users,
  '/leaderboard': Trophy,
}

/** Une page, suivie des équipes du joueur s'il s'agit de « Équipes ». */
function mobileTilesOf(item: NavItem): MobileTile[] {
  const Icon = NAV_ICONS[item.to]
  return [
    { ...item, icon: <Icon /> },
    ...(item.teams ?? []).map((team) => ({
      to: `/team/${team.id}`,
      label: team.name,
      icon: (
        <TeamEmblem
          hue={team.hue}
          letter={team.name[0]?.toUpperCase() ?? '?'}
          size={22}
        />
      ),
    })),
  ]
}

function BrandLink({
  onClick,
  compact = false,
}: {
  onClick?: () => void
  compact?: boolean
}) {
  return (
    <Link
      to="/"
      onClick={onClick}
      className={`flex shrink-0 items-center font-display font-extrabold tracking-[-0.02em] whitespace-nowrap ${
        compact ? 'text-xl' : 'text-[24px]'
      }`}
    >
      <span className="text-primary">Gach</span>
      <span className="bg-linear-to-r from-primary to-secondary bg-clip-text text-transparent">
        apon
      </span>
    </Link>
  )
}

/** Sur téléphone, les quatre ressources tiennent côte à côte : au-delà de
    100 000, le montant passe en « 128 k » ou « 1,2 M ». */
function shortAmount(n: number, locale: Locale): string {
  if (n < 100_000) {
    return formatNumber(n, locale)
  }
  // Arrondi vers le bas : ne jamais afficher plus que ce que le joueur a.
  const step = n < 1_000_000 ? 1000 : 100_000
  return formatNumber(Math.floor(n / step) * step, locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  })
}

function Wallet({ user }: { user: AuthUser }) {
  const { t } = useTranslation('layout')
  const locale = currentLocale()
  const fmt = (n: number) => formatNumber(n, locale)
  const short = (n: number) => shortAmount(n, locale)
  return (
    <div className="contents lg:flex lg:items-center lg:gap-2">
      <CoinPill
        title={t('appNav.dustTitle', { amount: fmt(user.dust) })}
        icon={<Sparkles size={15} strokeWidth={1.8} />}
        value={fmt(user.dust)}
        shortValue={short(user.dust)}
        bgClassName="bg-[#e0f2fe]"
        borderClassName="border-[#7dd3fc]"
        iconColorClassName="text-[#0284c7]"
        textColorClassName="text-[#075985]"
        shadowClassName="shadow-[0_2px_6px_rgba(2,132,199,0.1)]"
      />
      <CoinPill
        title={t('appNav.goldTitle', { amount: fmt(user.gold) })}
        icon={<Coins size={15} strokeWidth={1.8} />}
        value={fmt(user.gold)}
        shortValue={short(user.gold)}
        bgClassName="bg-[#fef9c3]"
        borderClassName="border-[#fde047]"
        iconColorClassName="text-[#ca8a04]"
        textColorClassName="text-[#854d0e]"
        shadowClassName="shadow-[0_2px_6px_rgba(202,138,4,0.1)]"
      />
    </div>
  )
}

// Formate un décompte en secondes : "m:ss" en dessous d'une heure, "h:mm:ss" au-delà
function formatCountdown(secondsLeft: number): string {
  const h = Math.floor(secondsLeft / 3600)
  const m = Math.floor((secondsLeft % 3600) / 60)
  const s = secondsLeft % 60
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }
  return `${m}:${s.toString().padStart(2, '0')}`
}

function TokensPill() {
  const { t } = useTranslation('layout')
  const balance = useTokenBalance()
  // 1s tick for live regen countdown
  const [, setNow] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setNow((t) => t + 1), 1000)
    return () => window.clearInterval(id)
  }, [])

  const data = balance.data
  if (!data) {
    return null
  }

  const isFull = data.tokens >= data.maxStock
  const next = data.nextTokenAt ? new Date(data.nextTokenAt) : null
  const secondsLeft = next
    ? Math.max(0, Math.round((next.getTime() - Date.now()) / 1000))
    : 0
  const timer = !isFull && secondsLeft > 0 ? formatCountdown(secondsLeft) : null

  return (
    <Link
      to="/play"
      title={
        t('appNav.tokensTitle', { current: data.tokens, max: data.maxStock }) +
        (timer ? t('appNav.nextInSuffix', { timer }) : '')
      }
      className="relative inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-[13px] border border-[#fdba74] bg-[#ffedd5] px-1.5 py-2 shadow-[0_2px_6px_rgba(234,88,12,0.1)] lg:flex-none lg:justify-start lg:gap-2 lg:pr-3 lg:pl-[11px]"
    >
      <span className="flex text-[#ea580c]">
        <Ticket size={15} strokeWidth={1.8} />
      </span>
      <span className="font-display text-[13px] font-extrabold tabular-nums text-[#9a3412] lg:text-[15px]">
        {data.tokens}
        <span className="text-[11px] font-bold text-[#9a3412]/50 lg:text-[12px]">
          /{data.maxStock}
        </span>
      </span>
      {timer && (
        <span className="font-mono text-[10px] tracking-[0.04em] text-[#9a3412]/60 lg:text-[11px]">
          {timer}
        </span>
      )}
    </Link>
  )
}

function CoinPill({
  icon,
  value,
  shortValue,
  title,
  bgClassName,
  borderClassName,
  iconColorClassName,
  textColorClassName,
  shadowClassName,
}: {
  icon: React.ReactNode
  value: string
  /** Version courte, affichée sous `lg`. */
  shortValue: string
  title: string
  bgClassName: string
  borderClassName: string
  iconColorClassName: string
  textColorClassName: string
  shadowClassName: string
}) {
  return (
    <Link
      to="/shop"
      title={title}
      className={`inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-[13px] border px-1.5 py-2 lg:flex-none lg:justify-start lg:gap-2 lg:px-3 ${bgClassName} ${borderClassName} ${shadowClassName}`}
    >
      <span className={`flex ${iconColorClassName}`}>{icon}</span>
      <b
        className={`font-display text-[13px] font-extrabold tabular-nums lg:text-[15px] ${textColorClassName}`}
      >
        <span className="lg:hidden">{shortValue}</span>
        <span className="max-lg:hidden">{value}</span>
      </b>
    </Link>
  )
}

function Energy() {
  const { t } = useTranslation('layout')
  const points = useCombatPoints()
  // 1s tick to keep the regen countdown live
  const [, setNow] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setNow((t) => t + 1), 1000)
    return () => window.clearInterval(id)
  }, [])

  const data = points.data
  if (!data) {
    return null
  }

  const isFull = data.combatPoints >= data.maxStock
  const next = data.nextCombatPointAt ? new Date(data.nextCombatPointAt) : null
  const secondsLeft = next
    ? Math.max(0, Math.round((next.getTime() - Date.now()) / 1000))
    : 0
  const timer = !isFull && secondsLeft > 0 ? formatCountdown(secondsLeft) : null

  return (
    <Link
      to="/campaign"
      title={
        t('appNav.energyTitle', {
          current: data.combatPoints,
          max: data.maxStock,
        }) + (timer ? t('appNav.nextInSuffix', { timer }) : '')
      }
      className="relative inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-[13px] border border-[#ddd0ff] bg-[#f3efff] px-1.5 py-2 shadow-[0_2px_6px_rgba(139,92,246,0.1)] lg:flex-none lg:justify-start lg:gap-2 lg:pr-3 lg:pl-[11px]"
    >
      <span className="flex text-[#7c3aed]">
        <Zap size={15} strokeWidth={1.8} />
      </span>
      <span className="font-display text-[13px] font-extrabold tabular-nums text-[#5b21b6] lg:text-[15px]">
        {data.combatPoints}
        <span className="text-[11px] font-bold text-[#5b21b6]/50 lg:text-[12px]">
          /{data.maxStock}
        </span>
      </span>
      {timer && (
        <span className="font-mono text-[10px] tracking-[0.04em] text-[#5b21b6]/60 max-[379px]:hidden lg:text-[11px]">
          {timer}
        </span>
      )}
      <span
        aria-hidden
        className="ml-[2px] hidden h-5 w-5 items-center justify-center rounded-[7px] bg-linear-to-br from-accent to-[#7c3aed] text-white lg:flex"
      >
        <ArrowRight size={14} strokeWidth={2.5} />
      </span>
    </Link>
  )
}
