import { createFileRoute } from '@tanstack/react-router'
import { Volume2, VolumeX } from 'lucide-react'
import {
  lazy,
  type ReactNode,
  Suspense,
  useEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'

import { Cauldron } from '../../components/alchemy/Cauldron.tsx'
import { DuplicatesPanel } from '../../components/alchemy/DuplicatesPanel.tsx'
import type { TransmuteRun } from '../../components/alchemy/TransmuteFx.tsx'
import { TRANSMUTE_TO } from '../../components/alchemy/transmute/acts.ts'
import { capsuleAudio } from '../../components/machine/capsule/capsuleAudio.ts'
import { PullRecap } from '../../components/machine/reveal/PullRecap.tsx'
import { PageHeader } from '../../components/shared/PageHeader.tsx'
import { PageShell } from '../../components/shared/PageShell.tsx'
import { FeatureLocked } from '../../components/skill-tree/FeatureLocked.tsx'
import { Button } from '../../components/ui/button.tsx'
import { SegmentedControl } from '../../components/ui/segmentedControl.tsx'
import {
  ALCHEMY_FROM_RARITIES,
  ALCHEMY_MAX_COUNT,
  ALCHEMY_RARITY_BG,
  ALCHEMY_REVEAL_LIMIT,
  type AlchemyFromRarity,
  type AlchemyPick,
  type AlchemyTier,
  suggestPicks,
} from '../../constants/alchemy.constant.ts'
import type { PullBatchEntry } from '../../constants/gacha.constant.ts'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion.ts'
import { useStoredState } from '../../hooks/useStoredState.ts'
import { cn } from '../../libs/utils.ts'
import {
  transmuteResultToRevealEntry,
  useAlchemy,
  useTransmute,
} from '../../queries/useAlchemy.ts'
import { useRewardRevealStore } from '../../stores/rewardReveal.store.ts'

// three.js hors du chunk de la page : chargé au premier « Transmuter ».
const TransmuteFx = lazy(() =>
  import('../../components/alchemy/TransmuteFx.tsx').then((m) => ({
    default: m.TransmuteFx,
  })),
)

export const Route = createFileRoute('/_authenticated/alchemy')({
  component: AlchemyPage,
})

function AlchemyPage() {
  const { t } = useTranslation(['alchemy', 'common', 'gacha'])
  const { data } = useAlchemy()
  // Même préférence que la page de tirage : off par défaut, persistante.
  const [soundOn, setSoundOn] = useStoredState<'true' | 'false'>(
    'play.soundOn',
    'false',
    ['true', 'false'],
  )
  useEffect(() => {
    capsuleAudio.setMuted(soundOn !== 'true')
  }, [soundOn])
  const soundLabel =
    soundOn === 'true' ? t('gacha:page.soundOff') : t('gacha:page.soundOnShort')
  // Cran choisi, mémorisé ; « auto » tant que le joueur n'en a pas choisi.
  const [storedTier, setStoredTier] = useStoredState<
    AlchemyFromRarity | 'auto'
  >('alchemy.tier', 'auto', ['auto', ...ALCHEMY_FROM_RARITIES])
  const selected = storedTier === 'auto' ? null : storedTier
  // Lot ×N : un récap plutôt que le reveal carte par carte.
  const [recap, setRecap] = useState<PullBatchEntry[] | null>(null)
  // Vit ici, pas dans Workbench : celui-ci est remonté dès que le refetch
  // post-transmutation change les candidats, en pleine animation.
  const transmute = useTransmute()
  const reveal = useRewardRevealStore((s) => s.reveal)
  const reduced = usePrefersReducedMotion()
  const [fx, setFx] = useState<TransmuteRun | null>(null)
  // Le reveal attend l'animation ET la réponse : le premier arrivé attend l'autre.
  const entry = useRef<PullBatchEntry[] | null>(null)
  const fxDone = useRef(true)
  const tryReveal = () => {
    if (fxDone.current && entry.current) {
      if (entry.current.length > ALCHEMY_REVEAL_LIMIT) {
        setRecap(entry.current)
      } else {
        reveal(entry.current)
      }
      entry.current = null
    }
  }
  const startTransmute = (
    tier: AlchemyTier,
    picks: AlchemyPick[],
    count: number,
  ) => {
    entry.current = null
    fxDone.current = reduced
    // Geste utilisateur → déverrouille le contexte WebAudio
    capsuleAudio.unlock()
    if (!reduced) {
      setFx({
        rarity: TRANSMUTE_TO[tier.fromRarity],
        ingredients: ingredientsOf(tier, picks),
        count,
      })
    }
    transmute.mutate(
      { fromRarity: tier.fromRarity, picks, count },
      {
        onSuccess: (result) => {
          entry.current = result.results.map(transmuteResultToRevealEntry)
          tryReveal()
        },
        // Le toast d'erreur vient de useTransmute ; on coupe juste l'animation.
        onError: () => {
          setFx(null)
          fxDone.current = true
        },
      },
    )
  }

  const tiers = data?.tiers ?? []
  const defaultTier =
    tiers.find((tier) => tier.maxTransmutations > 0) ?? tiers[0]
  // Cran figé dès la première réponse : sinon, épuiser le cran choisi par
  // défaut ferait sauter la sélection vers un autre au refetch suivant.
  if (selected === null && defaultTier) {
    setStoredTier(defaultTier.fromRarity)
  }
  const activeFromRarity = selected ?? defaultTier?.fromRarity
  const activeTier =
    tiers.find((tier) => tier.fromRarity === activeFromRarity) ?? defaultTier

  return (
    <PageShell>
      <PageHeader
        eyebrow={t('alchemy:page.eyebrow')}
        title={t('alchemy:page.title')}
        subtitle={t('alchemy:page.subtitle')}
        right={
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={soundLabel}
            title={soundLabel}
            aria-pressed={soundOn === 'true'}
            onClick={() => setSoundOn(soundOn === 'true' ? 'false' : 'true')}
          >
            {soundOn === 'true' ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </Button>
        }
      />

      {data?.locked && <FeatureLocked feature="alchemy" />}

      {activeTier && (
        <>
          <SegmentedControl
            wrap
            className="w-fit max-w-full gap-1.5 rounded-2xl bg-card/70 p-[5px]"
            optionClassName="group h-[42px] gap-1.5 rounded-xl px-3 text-[15px] font-bold aria-pressed:border-transparent aria-pressed:bg-card aria-pressed:shadow-[0_1px_0_rgba(27,23,38,0.05),0_6px_16px_-8px_rgba(27,23,38,0.2)]"
            options={tiers.map((tier) => ({
              value: tier.fromRarity,
              label: (
                <>
                  <i
                    aria-hidden
                    className={cn(
                      'h-2.5 w-2.5 rounded-[3px]',
                      ALCHEMY_RARITY_BG[tier.fromRarity],
                    )}
                  />
                  {t(`common:rarity.${tier.fromRarity.toLowerCase()}`)}
                  <span className="font-medium opacity-50">→</span>
                  {t(`common:rarity.${tier.toRarity.toLowerCase()}`)}
                  <span className="h-[22px] min-w-[22px] rounded-full bg-foreground/7 px-1.5 text-center font-mono text-xs leading-[22px] group-aria-pressed:bg-primary/10 group-aria-pressed:text-primary-darker">
                    {tier.maxTransmutations}
                  </span>
                </>
              ),
            }))}
            value={activeTier.fromRarity}
            onChange={setStoredTier}
          />

          <Workbench
            tier={activeTier}
            pending={transmute.isPending || fx !== null}
            reduced={reduced}
            onTransmute={(picks, count) =>
              startTransmute(activeTier, picks, count)
            }
            fx={
              fx && (
                <Suspense fallback={null}>
                  <TransmuteFx
                    run={fx}
                    resolved={transmute.isSuccess}
                    onDone={() => {
                      fxDone.current = true
                      tryReveal()
                    }}
                    onGone={() => setFx(null)}
                  />
                </Suspense>
              )
            }
          />
        </>
      )}

      {/* Portail : le conteneur de page piégerait le plein écran sous la
       *  barre du haut */}
      {recap &&
        createPortal(
          <div className="fixed inset-0 z-[100] overflow-hidden bg-black animate-in fade-in-0 duration-500">
            <div className="reveal-aurora pointer-events-none absolute inset-0" />
            <PullRecap
              pulls={recap}
              title={t('alchemy:recap.title', { count: recap.length })}
              onClose={() => setRecap(null)}
            />
          </div>,
          document.body,
        )}
    </PageShell>
  )
}

const fill = (tier: AlchemyTier, count: number): Record<string, number> =>
  Object.fromEntries(
    (suggestPicks(tier.candidates, tier.cost * count) ?? []).map((p) => [
      p.userCardId,
      p.amount,
    ]),
  )

/** Cartes à voir plonger : d'abord une par pile, puis les exemplaires en plus. */
function ingredientsOf(tier: AlchemyTier, picks: AlchemyPick[]) {
  const piles = [...picks].sort((a, b) => b.amount - a.amount)
  const most = piles[0]?.amount ?? 0
  const cards: TransmuteRun['ingredients'] = []
  for (let copy = 0; copy < most && cards.length < 10; copy++) {
    for (const p of piles) {
      const card = tier.candidates.find((c) => c.userCardId === p.userCardId)
      if (card && p.amount > copy) {
        cards.push({
          id: `${p.userCardId}-${copy}`,
          imageUrl: card.imageUrl,
          rarity: card.rarity,
        })
      }
    }
  }
  return cards
}

/** Sélection partagée entre la liste des doublons et le chaudron : remplie
 *  automatiquement pour `count` transmutations, retouchable carte par carte. */
function Workbench({
  tier,
  pending,
  reduced,
  onTransmute,
  fx,
}: {
  tier: AlchemyTier
  pending: boolean
  reduced: boolean
  onTransmute: (picks: AlchemyPick[], count: number) => void
  fx: ReactNode
}) {
  const maxCount = Math.min(tier.maxTransmutations, ALCHEMY_MAX_COUNT)
  const [count, setCount] = useState(1)
  const [amounts, setAmounts] = useState(() => fill(tier, 1))

  // Change de cran ou de stock (transmutation réussie, carte sortie des
  // candidats) → reset : `amounts` ne doit jamais garder des quantités qui
  // dépassent le nouveau disponible. Pas de `key` : remonter le composant
  // détruirait la scène 3D du chaudron à chaque transmutation.
  const stock = `${tier.fromRarity}:${tier.candidates
    .map((c) => `${c.userCardId}:${c.available}`)
    .join(',')}`
  const [seenStock, setSeenStock] = useState(stock)
  if (seenStock !== stock) {
    setSeenStock(stock)
    setCount(1)
    setAmounts(fill(tier, 1))
  }

  // Seules les piles encore candidates comptent : une carte sortie du cran
  // (duel, plus de doublon) ne doit ni gonfler le total ni partir au serveur.
  const picks: AlchemyPick[] = tier.candidates
    .map((c) => ({
      userCardId: c.userCardId,
      amount: amounts[c.userCardId] ?? 0,
    }))
    .filter((p) => p.amount > 0)
  const picked = picks.reduce((s, p) => s + p.amount, 0)
  const chosen = tier.candidates
    .filter((c) => (amounts[c.userCardId] ?? 0) > 0)
    .sort((a, b) => (amounts[b.userCardId] ?? 0) - (amounts[a.userCardId] ?? 0))

  // Ajouter au-delà de la recette en cours passe à la transmutation suivante.
  const bump = (userCardId: string, delta: number) => {
    const next = Math.max(0, picked + delta)
    if (next > tier.cost * count) {
      setCount(Math.ceil(next / tier.cost))
    }
    setAmounts((prev) => ({
      ...prev,
      [userCardId]: Math.max(0, (prev[userCardId] ?? 0) + delta),
    }))
  }
  const changeCount = (n: number) => {
    setCount(n)
    setAmounts(fill(tier, n))
  }

  return (
    <div className="grid items-start gap-6 min-[960px]:grid-cols-[minmax(0,1fr)_340px]">
      <DuplicatesPanel
        tier={tier}
        amounts={amounts}
        limit={tier.cost * maxCount}
        picked={picked}
        onBump={bump}
      />
      <div className="order-first min-[960px]:sticky min-[960px]:top-[calc(var(--topbar-h)+24px)] min-[960px]:order-none">
        <Cauldron
          tier={tier}
          chosen={chosen}
          amounts={amounts}
          picked={picked}
          count={count}
          maxCount={maxCount}
          pending={pending}
          reduced={reduced}
          onCountChange={changeCount}
          onClear={() => setAmounts({})}
          onTransmute={() => onTransmute(picks, count)}
          fx={fx}
        />
      </div>
    </div>
  )
}
