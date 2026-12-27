import { useNavigate } from '@tanstack/react-router'
import { ChevronRight, Zap } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { ShopItem } from '../../constants/shop.constant.ts'
import { TOAST_SEVERITY } from '../../constants/ui.constant.ts'
import { useToast } from '../../hooks/useToast.ts'
import { useBuyItem, useShopItems } from '../../queries/useShop.ts'
import { useAuthStore } from '../../stores/auth.store.ts'
import { PriceButton } from '../ui/priceButton.tsx'

export function activeBoostsOf(items: ShopItem[] | undefined) {
  return (items ?? []).filter(
    (item) =>
      item.type === 'BOOST' &&
      item.activeBoost != null &&
      item.activeBoost.pullsRemaining > 0,
  )
}

// `boosts` remplace la liste serveur pendant un tirage (décompte au rythme
// des cartes retournées). Sans boost actif, la carte propose les boosts de la
// boutique, achetables sur place : c'est au moment de tirer qu'on y pense.
export function BoostCard({ boosts }: { boosts?: ShopItem[] }) {
  const { t } = useTranslation(['gacha', 'shop'])
  const navigate = useNavigate()
  const { data } = useShopItems()
  const { mutate: buy, isPending, variables: buyingId } = useBuyItem()
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const { toast } = useToast()

  const activeBoosts = boosts ?? activeBoostsOf(data?.items)
  // Pendant un tirage (`boosts` fourni), pas d'offre : la liste suit l'animation.
  const offers =
    boosts === undefined && activeBoosts.length === 0
      ? (data?.items ?? [])
          .filter((item) => item.type === 'BOOST')
          .sort((a, b) => a.cost - b.cost)
      : []

  if (activeBoosts.length === 0 && offers.length === 0) {
    return null
  }

  const onBuy = (item: ShopItem) =>
    buy(item.id, {
      onSuccess: (result) => {
        if (user) {
          setUser({
            ...user,
            dust: result.newDustTotal,
            gold: result.newGoldTotal,
            tokens: result.newTokenTotal,
          })
        }
        toast({
          title: item.name,
          message: t('shop:toasts.boughtMessage', {
            amount: result.amountSpent,
            currency:
              result.currency === 'GOLD'
                ? t('shop:toasts.currencyGold')
                : t('shop:toasts.currencyDust'),
          }),
          severity: TOAST_SEVERITY.SUCCESS,
        })
      },
    })

  return (
    <div className="w-full max-md:col-span-2 rounded-2xl border border-border bg-card px-4 py-3.5 text-left shadow-sm">
      <button
        type="button"
        className="group flex w-full cursor-pointer items-baseline justify-between gap-2"
        onClick={() => navigate({ to: '/shop' })}
      >
        <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-text-light">
          <Zap className="h-3.5 w-3.5 text-amber-400" />
          {t('gacha:cards.boost')}
        </span>
        <ChevronRight className="h-3 w-3 text-text-light/40 transition-colors group-hover:text-text-light" />
      </button>
      {activeBoosts.length > 0 ? (
        <div className="mt-2 flex flex-col gap-1">
          {activeBoosts.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-1.5 text-[12px] leading-tight"
            >
              <span className="flex-1 truncate text-text-light">
                {item.name}
              </span>
              <span className="flex-shrink-0 font-mono text-[11px] tabular-nums text-text-light/60">
                {t('gacha:cards.boostPulls', {
                  count: item.activeBoost?.pullsRemaining ?? 0,
                })}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-2 flex flex-col gap-2">
          <p className="text-[12px] leading-snug text-text-light">
            {t('gacha:cards.boostOfferHint')}
          </p>
          {offers.map((item) => {
            const balance =
              item.currency === 'GOLD' ? (user?.gold ?? 0) : (user?.dust ?? 0)
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 text-[12px] leading-tight"
              >
                <span className="flex-1 truncate font-semibold text-text">
                  {item.name}
                </span>
                <PriceButton
                  currency={item.currency}
                  amount={item.cost}
                  buying={isPending && buyingId === item.id}
                  disabled={isPending || balance < item.cost}
                  onClick={() => onBuy(item)}
                />
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
