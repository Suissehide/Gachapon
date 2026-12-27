import { ChevronDown, Sparkles, Star, TriangleAlert } from 'lucide-react'
import { type CSSProperties, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { RARITY_OPTIONS } from '../../../constants/card.constant'
import { cn } from '../../../libs/utils'
import type { PullBatchEntry } from '../../../queries/useGacha'
import { CardDisplay } from '../../shared/tcg-card/CardDisplay'
import { Button } from '../../ui/button'
import { capsuleAudio } from '../capsule/capsuleAudio'
import { pullTier, QUICK_MODE_SHOW_TIER } from '../capsule/capsuleConfig'
import { RevealInspectOverlay } from './RevealInspectOverlay'

// Cartes de l'éventail : 7 sur grand écran, les 5 du centre sur mobile.
const FAN_MAX = 7
const FAN_MOBILE_REACH = 2

const RARITY_RANK = Object.fromEntries(
  RARITY_OPTIONS.map((r, i) => [r.value, i]),
) as Record<string, number>

type RarityKey = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'

const rarityKey = (rarity: string) => rarity.toLowerCase() as RarityKey

// Taille de la pastille par rareté : les raretés sortent de la masse.
const PIP_SIZE: Record<RarityKey, number> = {
  common: 7,
  uncommon: 7,
  rare: 9,
  epic: 12,
  legendary: 14,
}

// Un tirage qui change la collection : carte nouvelle, vernis débloqué, ou
// épique et plus.
const isHighlight = (p: PullBatchEntry) =>
  !p.wasDuplicate || !!p.newFinish || pullTier(p) >= QUICK_MODE_SHOW_TIER

// Rang k du tri → place dans l'éventail : 0 au centre, puis -1, +1, -2…
const fanOffset = (k: number) => (k % 2 === 1 ? -(k + 1) / 2 : k / 2)

type CardGroup = {
  id: string
  name: string
  rarity: string
  count: number
  entry: PullBatchEntry
  // Nouvelle carte ou vernis débloqué dans ce lot
  fresh: boolean
}

// Récap d'un tirage en masse : les temps forts en éventail, une pastille par
// tirage dans l'ordre, puis toutes les cartes dans un volet replié.
export function PullRecap({
  pulls,
  title,
  interrupted = false,
  onShown,
  onClose,
}: {
  pulls: PullBatchEntry[]
  // Titre du bilan ; par défaut « N tirages »
  title?: string
  interrupted?: boolean
  onShown?: () => void
  onClose: () => void
}) {
  const { t } = useTranslation(['machine', 'common'])
  const [inspecting, setInspecting] = useState<PullBatchEntry | null>(null)

  // Succès et montée de niveau du lot : joués à l'affichage du récap.
  useEffect(() => {
    onShown?.()
  }, [onShown])

  const best = Math.max(0, ...pulls.map(pullTier))
  useEffect(() => {
    const timer = setTimeout(() => capsuleAudio.play('recap', best), 100)
    return () => clearTimeout(timer)
  }, [best])

  const recap = useMemo(() => {
    const highlights = pulls
      .filter(isHighlight)
      .sort(
        (a, b) =>
          pullTier(b) - pullTier(a) ||
          Number(a.wasDuplicate) - Number(b.wasDuplicate),
      )
    const fan = highlights
      .slice(0, FAN_MAX)
      .map((p, k) => ({ p, offset: fanOffset(k) }))
      .sort((a, b) => a.offset - b.offset)
    const groups = new Map<string, CardGroup>()
    for (const p of pulls) {
      const g = groups.get(p.card.id) ?? {
        id: p.card.id,
        name: p.card.name,
        rarity: p.card.rarity,
        count: 0,
        entry: p,
        fresh: false,
      }
      g.count++
      g.fresh ||= !p.wasDuplicate || !!p.newFinish
      groups.set(p.card.id, g)
    }
    return {
      // Un tirage n'a pas d'id : sa position dans le lot en tient lieu.
      pips: pulls.map((p, i) => ({ p, id: `pip-${i}` })),
      hero: highlights[0],
      fan,
      hidden: Math.max(0, highlights.length - FAN_MAX),
      byRarity: RARITY_OPTIONS.map((r) => ({
        ...r,
        count: pulls.filter((p) => p.card.rarity === r.value).length,
      })).filter((r) => r.count > 0),
      byRarityGroups: RARITY_OPTIONS.map((r) => {
        const list = [...groups.values()]
          .filter((g) => g.rarity === r.value)
          .sort(
            (a, b) => Number(b.fresh) - Number(a.fresh) || b.count - a.count,
          )
        return {
          rarity: r.value,
          label: r.label,
          groups: list,
          pulls: list.reduce((n, g) => n + g.count, 0),
        }
      })
        .filter((r) => r.groups.length > 0)
        .reverse(),
      facts: [
        {
          key: 'newCards',
          count: pulls.filter((p) => !p.wasDuplicate).length,
        },
        {
          key: 'newFinishes',
          count: pulls.filter((p) => p.wasDuplicate && p.newFinish).length,
        },
        {
          key: 'duplicates',
          count: pulls.filter((p) => p.wasDuplicate && !p.newFinish).length,
        },
      ],
    }
  }, [pulls])

  return (
    <div className="fade-in-0 absolute inset-0 z-10 animate-in overflow-y-auto overflow-x-hidden fill-mode-both delay-150 duration-300">
      <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col items-center justify-center px-5 py-16 text-white">
        {/* Éventail des temps forts, la meilleure carte au centre */}
        {recap.hero ? (
          <>
            <div className="flex items-end justify-center pt-6">
              {recap.fan.map(({ p, offset }) => {
                const reach = Math.abs(offset)
                return (
                  <div
                    key={`${offset}-${p.card.id}`}
                    className={cn(
                      'relative -mx-2.5 sm:-mx-3.5',
                      reach > FAN_MOBILE_REACH && 'max-sm:hidden',
                      offset === 0 ? 'w-32 sm:w-40' : 'w-20 sm:w-28',
                    )}
                    style={{
                      zIndex: 10 - reach,
                      transform: `rotate(${offset * 6}deg) translateY(${reach * reach * 5}px)`,
                    }}
                  >
                    <div
                      className="motion-safe:animate-[recapDeal_560ms_cubic-bezier(.2,.8,.2,1)_both]"
                      style={{ animationDelay: `${reach * 80}ms` }}
                    >
                      <Button
                        variant="none"
                        size="bare"
                        onClick={() => setInspecting(p)}
                        aria-label={p.card.name}
                        className="block h-auto w-full cursor-zoom-in transition-transform duration-200 hover:-translate-y-3 hover:bg-transparent"
                      >
                        <CardDisplay
                          rarity={p.card.rarity}
                          name={p.card.name}
                          setName={p.card.set.name}
                          imageUrl={p.card.imageUrl}
                          variant={p.card.variant}
                          element={p.card.element}
                          archetype={p.card.archetype}
                          compact
                          showAura={offset === 0}
                          newBadge={false}
                        />
                        {(!p.wasDuplicate || p.newFinish) && (
                          <span className="absolute -top-4 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-md">
                            {p.wasDuplicate ? (
                              <Sparkles className="h-2.5 w-2.5" />
                            ) : (
                              <Star className="h-2.5 w-2.5" />
                            )}
                            {p.wasDuplicate
                              ? t('machine:badges.newFinish')
                              : t('machine:badges.newMasculine')}
                          </span>
                        )}
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
            <p className="mt-9 text-center font-display text-lg font-bold">
              {recap.hero.card.name}
            </p>
            <p
              className="text-sm"
              style={{
                color: `var(--rarity-${rarityKey(recap.hero.card.rarity)}-light)`,
              }}
            >
              {t(`common:rarity.${rarityKey(recap.hero.card.rarity)}`)}
            </p>
            {recap.hidden > 0 && (
              <p className="mt-1 text-xs text-white/50">
                {t('machine:recap.moreHighlights', { count: recap.hidden })}
              </p>
            )}
          </>
        ) : (
          <p className="text-white/60">{t('machine:recap.noHighlights')}</p>
        )}

        {/* Bilan en une phrase */}
        <h2 className="mt-10 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
          {title ?? t('machine:recap.title', { count: pulls.length })}
        </h2>
        <p className="mt-2 flex flex-wrap justify-center gap-x-5 gap-y-1 text-[15px] text-white/65">
          {recap.facts.map((f) => (
            <span key={f.key}>
              <span className="font-display font-extrabold tabular-nums text-white">
                {f.count}
              </span>{' '}
              {t(`machine:recap.${f.key}`, { count: f.count })}
            </span>
          ))}
        </p>
        {interrupted && (
          <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-amber-300">
            <TriangleAlert className="h-4 w-4" />
            {t('machine:recap.interrupted')}
          </p>
        )}

        {/* Une pastille par tirage, dans l'ordre : les raretés sortent de la
         *  masse et s'ouvrent au clic */}
        <div className="mt-8 w-full">
          <div className="flex flex-wrap items-center justify-center gap-[3px]">
            {recap.pips.map(({ p, id }, i) => {
              const key = rarityKey(p.card.rarity)
              const size = PIP_SIZE[key] ?? 7
              const style: CSSProperties = {
                width: size,
                height: size,
                background: `var(--rarity-${key})`,
                animationDelay: `${300 + i * 3}ms`,
                boxShadow:
                  RARITY_RANK[p.card.rarity] >= 3
                    ? `0 0 10px var(--rarity-${key})`
                    : undefined,
              }
              const pipClass = cn(
                'shrink-0 rounded-full motion-safe:animate-[recapPip_260ms_ease-out_both]',
                p.newFinish &&
                  'ring-2 ring-white/80 ring-offset-1 ring-offset-black',
              )
              return RARITY_RANK[p.card.rarity] >= 2 ? (
                <Button
                  key={id}
                  variant="none"
                  size="bare"
                  onClick={() => setInspecting(p)}
                  aria-label={p.card.name}
                  title={p.card.name}
                  className={cn(pipClass, 'cursor-zoom-in hover:scale-150')}
                  style={style}
                />
              ) : (
                <span key={id} aria-hidden className={pipClass} style={style} />
              )
            })}
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-white/55">
            {recap.byRarity.map((r) => (
              <span key={r.value} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: `var(--rarity-${rarityKey(r.value)})` }}
                />
                {r.label}
                <span className="tabular-nums text-white/80">{r.count}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Toutes les cartes, rangées par rareté : les communes, la masse
         *  qu'on ne regarde pas, restent repliées */}
        <div className="mt-10 flex w-full flex-col gap-3">
          {recap.byRarityGroups.map(({ rarity, label, groups, pulls: n }) => (
            <details
              key={rarity}
              open={rarity !== 'COMMON'}
              className="group rounded-2xl border border-white/10 bg-white/[0.03]"
            >
              <summary className="flex cursor-pointer list-none items-center gap-2.5 px-4 py-3 text-sm">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: `var(--rarity-${rarityKey(rarity)})` }}
                />
                <span
                  className="font-display font-bold"
                  style={{ color: `var(--rarity-${rarityKey(rarity)}-light)` }}
                >
                  {label}
                </span>
                <span className="text-white/50">
                  {t('machine:recap.groupCount', {
                    count: groups.length,
                    pulls: n,
                  })}
                </span>
                <ChevronDown className="ml-auto h-4 w-4 text-white/50 transition-transform group-open:rotate-180" />
              </summary>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-x-2.5 gap-y-3.5 px-4 pt-1 pb-4">
                {groups.map((g) => (
                  <Button
                    key={g.id}
                    variant="none"
                    size="bare"
                    onClick={() => setInspecting(g.entry)}
                    aria-label={g.name}
                    className="relative block h-auto w-full cursor-zoom-in transition-transform duration-200 hover:-translate-y-1 hover:bg-transparent"
                  >
                    <CardDisplay
                      rarity={g.rarity}
                      name={g.name}
                      setName={g.entry.card.set.name}
                      imageUrl={g.entry.card.imageUrl}
                      variant={g.entry.card.variant}
                      element={g.entry.card.element}
                      archetype={g.entry.card.archetype}
                      compact
                      newBadge={false}
                    />
                    {g.count > 1 && (
                      <span className="absolute -top-1.5 -right-1.5 z-10 rounded-full bg-white px-1.5 text-[11px] font-extrabold tabular-nums text-[#1b1726] shadow-md">
                        ×{g.count}
                      </span>
                    )}
                    {g.fresh && (
                      <span className="absolute -top-1.5 -left-1.5 z-10 grid h-4.5 w-4.5 place-items-center rounded-full bg-emerald-500 text-white shadow-md">
                        <Sparkles className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </Button>
                ))}
              </div>
            </details>
          ))}
        </div>

        <Button
          variant="gradient"
          onClick={onClose}
          className="mt-8 gap-2 px-10 uppercase tracking-widest"
        >
          {t('machine:grid.great')}
        </Button>
      </div>
      {inspecting && (
        <RevealInspectOverlay
          entry={inspecting}
          onClose={() => setInspecting(null)}
        />
      )}
    </div>
  )
}
