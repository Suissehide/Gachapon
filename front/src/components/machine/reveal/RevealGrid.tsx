import { Gift, Sparkles, Star, Ticket, Trophy, X } from 'lucide-react'
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

import type { CardRarity } from '../../../constants/card.constant'
import i18n from '../../../i18n/index.ts'
import { cn } from '../../../libs/utils.ts'
import { useSelectedCardBackImage } from '../../../queries/useCardBacks'
import type { PullBatchEntry } from '../../../queries/useGacha'
import { useGuestNudgeStore } from '../../guest/GuestSaveBanner.tsx'
import { CardDisplay } from '../../shared/tcg-card/CardDisplay'
import { getRarityTone } from '../../shared/tcg-card/config'
import { Button } from '../../ui/button'
import { RevealAmbientBackground } from './RevealAmbientBackground'
import { RevealInspectOverlay } from './RevealInspectOverlay'
import { type EffectKey, resolveEffectKey } from './rarityConfig'
import { type CardNodes, EFFECT_RANK, playReveal } from './revealChoreography'
import { BLEED, RevealFx, SPECTRUM } from './revealFx'

const BLED: CSSProperties = {
  inset: -BLEED,
  width: `calc(100% + ${BLEED * 2}px)`,
  height: `calc(100% + ${BLEED * 2}px)`,
}

const effectOf = (entry: PullBatchEntry) =>
  resolveEffectKey(entry.card.rarity as CardRarity, entry.card.variant)

type Props = {
  results: PullBatchEntry[]
  onClose: () => void
  // Pull context — omit for non-pull reveals (e.g. a claimed reward card),
  // which then show a plain "Fermer" button instead of the pull-again bar.
  tokensRemaining?: number
  // Tirage de capsule : `tokensRemaining` porte alors le stock de capsules,
  // qui gate aussi « Retirer ».
  fromCapsules?: boolean
  onPullAgain?: (count: number) => void
  // Fired the first time a given card is flipped (index into `results`). Lets
  // the caller reveal that card's achievements exactly when it's turned over.
  onCardRevealed?: (index: number) => void
  // Fired once every card has been flipped. Used to play deferred celebrations
  // (level-up) after the whole reveal is done.
  onAllRevealed?: () => void
}

export function RevealGrid({
  results,
  tokensRemaining,
  fromCapsules = false,
  onClose,
  onPullAgain,
  onCardRevealed,
  onAllRevealed,
}: Props) {
  const { t } = useTranslation(['machine', 'common'])
  const showPullAgain = onPullAgain !== undefined
  const [flipped, setFlipped] = useState<Set<number>>(() => new Set())
  const [showActions, setShowActions] = useState(false)
  const [inspecting, setInspecting] = useState<PullBatchEntry | null>(null)

  const stageRef = useRef<HTMLDivElement>(null)
  const veilRef = useRef<HTMLDivElement>(null)
  const backRef = useRef<HTMLCanvasElement>(null)
  const frontRef = useRef<HTMLCanvasElement>(null)
  const cardNodes = useRef<Array<CardNodes | null>>([])
  // Cartes encore face cachée, dans l'ordre où elles se retourneront
  const queue = useRef<number[]>([])

  // Dernières versions des callbacks : le spectacle ne redémarre pas quand le
  // parent se redessine.
  const callbacks = useRef({ onCardRevealed, onAllRevealed })
  useEffect(() => {
    callbacks.current = { onCardRevealed, onAllRevealed }
  }, [onCardRevealed, onAllRevealed])

  const isSingle = results.length === 1
  const cards = useMemo(
    () =>
      results.map((entry, idx) => ({
        entry,
        idx,
        key: `${idx}-${entry.card.id}`,
      })),
    [results],
  )

  // Tout se joue seul : distribution, puis chaque carte se retourne avec
  // l'effet de sa rareté, de la plus commune à la plus rare.
  useLayoutEffect(() => {
    const nodes = cardNodes.current.filter((c) => c !== null)
    const { current: stage } = stageRef
    const { current: veil } = veilRef
    const { current: back } = backRef
    const { current: front } = frontRef
    if (!stage || !veil || !back || !front) {
      return
    }
    queue.current = results
      .map((entry, i) => ({ i, rank: EFFECT_RANK[effectOf(entry)] }))
      .sort((a, b) => a.rank - b.rank)
      .map(({ i }) => i)

    const fx = new RevealFx(back, front)
    // Coupe l'écoute des accélérations dès la dernière carte retournée
    const listening = new AbortController()
    const show = playReveal({
      cards: nodes,
      effects: results.map(effectOf),
      queue,
      fx,
      stage,
      veil,
      onFace: (idx) => {
        setFlipped((prev) => new Set(prev).add(idx))
        callbacks.current.onCardRevealed?.(idx)
        if (results[idx].card.rarity === 'LEGENDARY') {
          // Moment fort côté invité : une occasion de plus de proposer la sauvegarde.
          useGuestNudgeStore.getState().nudge()
        }
      },
      onDone: () => {
        listening.abort()
        callbacks.current.onAllRevealed?.()
        setShowActions(true)
      },
    })

    // Un clic à côté des cartes, ou Espace / Entrée, accélère la suite.
    const onClick = (event: MouseEvent) => {
      if (!(event.target as Element).closest('button')) {
        show.hurry()
      }
    }
    const onKey = (event: KeyboardEvent) => {
      const busy = document.activeElement?.matches('a, :enabled')
      if ((event.key === ' ' || event.key === 'Enter') && !busy) {
        event.preventDefault()
        show.hurry()
      }
    }
    const { signal } = listening
    stage.addEventListener('click', onClick, { signal })
    window.addEventListener('keydown', onKey, { signal })
    return () => {
      listening.abort()
      show.cancel()
      fx.dispose()
    }
  }, [results])

  // Toucher une carte face cachée la fait passer devant les autres.
  const hurry = useCallback((idx: number) => {
    if (queue.current.includes(idx)) {
      queue.current = [idx, ...queue.current.filter((i) => i !== idx)]
    }
  }, [])

  // Meilleure clé d'effet parmi les cartes déjà retournées — pilote le fond
  // ambiant en crescendo (best-of-lot, ne redescend jamais). null avant tout flip.
  const bestRevealed = useMemo<EffectKey | null>(() => {
    const keys = [...flipped].map((idx) => effectOf(results[idx]))
    return keys.reduce<EffectKey | null>(
      (best, key) =>
        best === null || EFFECT_RANK[key] > EFFECT_RANK[best] ? key : best,
      null,
    )
  }, [flipped, results])

  return (
    <div data-reveal-modal className="fixed inset-0 z-50">
      {/* Le fond arrive après les cartes : il ne voile pas la capsule d'où
       *  elles sortent. */}
      <div className="fade-in-0 absolute inset-0 animate-in bg-black/70 fill-mode-both backdrop-blur-md delay-200 duration-500" />
      <RevealAmbientBackground effectKey={bestRevealed} />

      {/* Une seule pile de calques, du fond vers l'avant : cartes, voile et
       *  effets arrière (z-20), carte en scène (z-30), effets avant (z-40).
       *  La zone de défilement ne crée pas de contexte : sans z-index. */}
      <div ref={stageRef} className="absolute inset-0 z-10">
        <div className="absolute inset-0 overflow-y-auto overflow-x-hidden">
          <div
            className={cn(
              'flex min-h-full items-center justify-center',
              !isSingle && 'px-4 pt-24 pb-28 sm:pt-14 sm:pb-32',
            )}
          >
            <div className="flex max-w-[52rem] flex-wrap justify-center gap-x-2 gap-y-8 sm:gap-x-3 sm:gap-y-10 md:gap-x-4">
              {cards.map(({ entry, idx, key }) => (
                <RevealCard
                  key={key}
                  entry={entry}
                  flipped={flipped.has(idx)}
                  onHurry={() => hurry(idx)}
                  onInspect={() => setInspecting(entry)}
                  size={isSingle ? 'lg' : 'sm'}
                  register={(refs) => {
                    cardNodes.current[idx] = refs
                  }}
                />
              ))}
            </div>
          </div>
        </div>
        <div
          ref={veilRef}
          className="pointer-events-none absolute inset-0 z-20 bg-black/75 opacity-0"
        />
        <canvas
          ref={backRef}
          style={BLED}
          className="pointer-events-none absolute z-20"
        />
        <canvas
          ref={frontRef}
          style={BLED}
          className="pointer-events-none absolute z-40"
        />
      </div>

      {showActions && (
        <div
          className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-4 pb-4 pt-3 animate-[fadeInUp_400ms_ease-out_forwards]"
          // The full-width scrim only exists to keep the wide "pull again" bar
          // legible over the card grid. For the lone "Génial" pill it just reads
          // as a stray dark band, and the modal backdrop already darkens things.
          style={
            showPullAgain
              ? {
                  background:
                    'linear-gradient(180deg, rgba(0,0,0,0), rgba(0,0,0,0.75) 45%)',
                }
              : undefined
          }
        >
          <div className="pointer-events-auto inline-flex items-center gap-3 rounded-[20px] bg-[#1b1726] px-3 py-2.5 sm:gap-4 sm:px-5 sm:py-3 text-white shadow-[0_18px_44px_-16px_rgba(0,0,0,0.7)]">
            {showPullAgain ? (
              <>
                <div className="flex items-center gap-2">
                  {fromCapsules ? (
                    <Sparkles className="h-5 w-5 text-amber-400" />
                  ) : (
                    <Ticket className="h-5 w-5 text-amber-400" />
                  )}
                  <div>
                    <div className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-white/50 max-sm:sr-only">
                      {fromCapsules
                        ? t('machine:grid.capsulesRemaining')
                        : t('machine:grid.tokensRemaining')}
                    </div>
                    <div className="font-display text-lg font-extrabold tabular-nums text-amber-400 leading-none">
                      {tokensRemaining}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      onClick={() => onPullAgain(1)}
                      disabled={(tokensRemaining ?? 0) < 1}
                      className="gap-2 border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white"
                    >
                      <span className="max-sm:sr-only">
                        {t('machine:grid.pullAgainX1')}
                      </span>
                      <span aria-hidden className="px-1 sm:hidden">
                        ×1
                      </span>
                    </Button>
                    <Button
                      variant="gradient"
                      onClick={() => onPullAgain(10)}
                      disabled={(tokensRemaining ?? 0) < 10}
                      className="gap-2"
                    >
                      {t('machine:grid.pullAgainX10')}
                    </Button>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={onClose}
                    aria-label={t('common:a11y.close')}
                    className="border border-white/15 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
                  >
                    <X size={16} />
                  </Button>
                </div>
              </>
            ) : (
              <Button
                variant="gradient"
                onClick={onClose}
                className="gap-2 px-8 uppercase tracking-widest"
              >
                {t('machine:grid.great')}
              </Button>
            )}
          </div>
        </div>
      )}

      {inspecting && (
        <RevealInspectOverlay
          entry={inspecting}
          onClose={() => setInspecting(null)}
        />
      )}
    </div>
  )
}

// ── Carte ───────────────────────────────────────────────────────────────────

type SpecialBadge = { label: string; Icon: typeof Sparkles; cls: string }

// All applicable badges on a revealed card, stacked top-to-bottom in this
// order: Nouveau, boostGuarantee, goldenBall, freePull. A pull can hold several
// at once (e.g. a new card that also rolled a golden ball), so each is shown
// rather than collapsing to a single priority badge. "Nouveau" is orthogonal to
// how the card was obtained — it flags any freshly-owned (non-duplicate) card.
function getSpecialBadges(entry: PullBatchEntry): SpecialBadge[] {
  const badges: SpecialBadge[] = []
  if (!entry.wasDuplicate) {
    badges.push({
      label: i18n.t('machine:badges.newMasculine'),
      Icon: Star,
      cls: 'bg-emerald-500/95 shadow-emerald-600/40',
    })
  } else if (entry.newFinish) {
    // Carte déjà possédée : le tirage ajoute un exemplaire ET débloque le
    // vernis de sa variante.
    badges.push({
      label: i18n.t('machine:badges.newFinish'),
      Icon: Sparkles,
      cls: 'bg-emerald-500/95 shadow-emerald-600/40',
    })
  }
  if (entry.wasBoostGuarantee) {
    badges.push({
      label: i18n.t('machine:badges.boostGuarantee'),
      Icon: Sparkles,
      cls: 'bg-violet-600/95 shadow-violet-700/40',
    })
  }
  if (entry.wasGoldenBall) {
    badges.push({
      label: i18n.t('machine:badges.goldenBall'),
      Icon: Trophy,
      cls: 'bg-amber-500/95 shadow-amber-600/40',
    })
  }
  if (entry.wasFreePull) {
    badges.push({
      label: i18n.t('machine:badges.freePull'),
      Icon: Gift,
      cls: 'bg-sky-500/95 shadow-sky-600/40',
    })
  }
  return badges
}

// `common:cardVariant.*` : « Brillante » partout, accordé à « carte » — le
// même mot que `common:variant.*` (CardZoomOverlay).
const VARIANT_LABELS: Record<string, string> = {
  BRILLIANT: i18n.t('common:cardVariant.brilliant'),
  HOLOGRAPHIC: i18n.t('common:cardVariant.holographic'),
}

// Variant name under the card (mirrors the rarity label on top). Gold for
// brilliant, prismatic gradient text for holographic.
function VariantLabel({
  variant,
  size,
}: {
  variant: string
  size: 'lg' | 'sm'
}) {
  const label = VARIANT_LABELS[variant]
  if (!label) {
    return null
  }
  const isHolo = variant === 'HOLOGRAPHIC'
  return (
    <div
      className={`pointer-events-none absolute left-1/2 z-30 -translate-x-1/2 whitespace-nowrap font-display font-black uppercase animate-[fadeInUp_320ms_ease-out_300ms_both] ${
        size === 'lg'
          ? '-bottom-5 text-base tracking-[0.2em]'
          : '-bottom-3 text-[9px] tracking-[0.14em]'
      }`}
      style={
        isHolo
          ? {
              backgroundImage:
                'linear-gradient(90deg, #22d3ee, #a855f7, #f59e0b, #ec4899)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
              filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.6))',
            }
          : {
              color: '#fbbf24',
              textShadow: '0 0 8px #fbbf24, 0 1px 3px rgba(0,0,0,0.6)',
            }
      }
    >
      {label}
    </div>
  )
}

// Pellicule holographique : un reflet blanc pris dans deux passages du spectre,
// et de fines stries en biais. Large de trois cartes, elle glisse sous l'œil.
const FOIL: CSSProperties = {
  backgroundImage: [
    'repeating-linear-gradient(65deg, rgb(255 255 255 / 0.16) 0 1px, transparent 1px 5px)',
    `linear-gradient(115deg, ${[...SPECTRUM, 'hsl(0 0% 100%)', ...SPECTRUM]
      .map((color) => color.replace(')', ' / 0.62)'))
      .join(', ')})`,
  ].join(', '),
}

type CardProps = {
  entry: PullBatchEntry
  flipped: boolean
  // Toucher la carte face cachée : la retourner sans attendre son tour
  onHurry: () => void
  // Toucher la carte retournée : l'agrandir
  onInspect: () => void
  size: 'lg' | 'sm'
  register: (nodes: CardNodes | null) => void
}

function RevealCard({
  entry,
  flipped,
  onHurry,
  onInspect,
  size,
  register,
}: CardProps) {
  const { t } = useTranslation('machine')
  const cardBackImage = useSelectedCardBackImage()
  const rarity = entry.card.rarity as CardRarity
  const tone = getRarityTone(rarity)
  const slot = useRef<HTMLDivElement>(null)
  const mover = useRef<HTMLDivElement>(null)
  const flipper = useRef<HTMLButtonElement>(null)
  const back = useRef<HTMLImageElement>(null)
  const front = useRef<HTMLDivElement>(null)
  const heat = useRef<HTMLDivElement>(null)
  const foil = useRef<HTMLDivElement>(null)

  // Les effets de mise en page des enfants passent avant celui de la grille,
  // qui trouve donc toutes ses cartes prêtes.
  useLayoutEffect(() => {
    if (
      slot.current &&
      mover.current &&
      flipper.current &&
      back.current &&
      front.current &&
      heat.current
    ) {
      register({
        slot: slot.current,
        mover: mover.current,
        flipper: flipper.current,
        back: back.current,
        front: front.current,
        heat: heat.current,
        foil: foil.current,
      })
    }
  }, [register])

  return (
    <div
      ref={slot}
      className={cn(
        'aspect-[2/3]',
        size === 'lg' ? 'w-64' : 'w-[min(20vw,11vh)] md:w-36',
      )}
    >
      <div
        ref={mover}
        className="relative h-full w-full"
        style={{ '--rar-glow': tone.hex } as CSSProperties}
      >
        {/* Nom de la rareté au-dessus de la carte, une fois retournée. z-30 :
         *  il reste devant quand l'inclinaison au survol avance le bord haut. */}
        {flipped && (
          <div
            className={cn(
              'pointer-events-none absolute left-1/2 z-30 -translate-x-1/2 animate-[fadeInDown_320ms_ease-out_300ms_both] whitespace-nowrap font-black font-display uppercase',
              size === 'lg'
                ? '-top-8 text-base tracking-[0.2em]'
                : '-top-5 text-[9px] tracking-[0.14em]',
            )}
            style={{
              color: tone.hex,
              textShadow: `0 0 3px #000, 0 0 8px #000, 0 0 14px #000, 0 0 22px ${tone.hex}`,
            }}
          >
            {tone.label}
          </div>
        )}
        {flipped && entry.card.variant && (
          <VariantLabel variant={entry.card.variant} size={size} />
        )}

        <button
          ref={flipper}
          type="button"
          onClick={flipped ? onInspect : onHurry}
          aria-label={
            flipped
              ? t('machine:a11y.inspectCard', { name: entry.card.name })
              : t('machine:a11y.revealCard')
          }
          className={cn(
            'relative block h-full w-full rounded-2xl bg-transparent',
            flipped ? 'cursor-zoom-in' : 'cursor-pointer',
          )}
        >
          <img
            ref={back}
            src={cardBackImage}
            alt={t('machine:a11y.cardBackAlt')}
            className="absolute inset-0 h-full w-full rounded-[7%/4.7%] object-cover shadow-[0_0_10px_rgba(0,0,0,0.55)] outline outline-1 -outline-offset-1 outline-black/25"
            draggable={false}
          />
          {/* Peinte dès le départ mais imperceptible : quand la carte se
           *  retourne, l'image est déjà prête et l'animation ne saute pas. */}
          <div
            ref={front}
            className="pointer-events-none absolute inset-0 opacity-[0.001]"
          >
            <CardDisplay
              rarity={rarity}
              name={entry.card.name}
              setName={entry.card.set.name}
              imageUrl={entry.card.imageUrl}
              variant={entry.card.variant}
              element={entry.card.element}
              archetype={entry.card.archetype}
              interactive
              compact
              showAura
              // « Nouveau » est dans la pile de badges ci-dessous, avec Boule
              // d'or et Gratuit.
              newBadge={false}
            />
          </div>
          {entry.card.variant === 'HOLOGRAPHIC' && (
            <div
              ref={foil}
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-[7%/4.7%] opacity-0 mix-blend-hard-light"
            >
              <div
                className="h-full w-[300%] will-change-transform"
                style={FOIL}
              />
            </div>
          )}
          <div
            ref={heat}
            className="pointer-events-none absolute inset-0 rounded-[7%/4.7%] opacity-0"
          />
          {flipped && <SpecialBadges entry={entry} />}
        </button>
      </div>
    </div>
  )
}

/** Sous l'en-tête de la carte : plus haut, ils cachent élément et archétype. */
function SpecialBadges({ entry }: { entry: PullBatchEntry }) {
  return (
    <div className="pointer-events-none absolute top-[11%] right-1 z-50 flex flex-col items-end gap-1 sm:right-2">
      {getSpecialBadges(entry).map((badge) => (
        <span
          key={badge.label}
          className={cn(
            'flex items-center gap-1 rounded-full px-1.5 py-0.5 font-black text-[8px] text-white uppercase tracking-wide shadow-lg sm:px-2 sm:text-[10px] sm:tracking-widest',
            badge.cls,
          )}
        >
          <badge.Icon className="h-3 w-3 max-sm:hidden" strokeWidth={2.5} />
          {badge.label}
        </span>
      ))}
    </div>
  )
}
