import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import {
  FastForward,
  Gem,
  HelpCircle,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react'
import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

import { CapsuleStage } from '../../components/machine/capsule/CapsuleStage'
import { capsuleAudio } from '../../components/machine/capsule/capsuleAudio'
import {
  CAPSULE_KINDS,
  type CapsuleKind,
  capsuleTypeOf,
  computeTeaseTier,
  hasSkyArrival,
  ownPityTypeOf,
  QUICK_MODE_SHOW_TIER,
  type TeaseTier,
  tierConfig,
} from '../../components/machine/capsule/capsuleConfig'
import type { MachineStageHandle } from '../../components/machine/MachineStage'
import { MachineStage } from '../../components/machine/MachineStage'
import { PullRecap } from '../../components/machine/reveal/PullRecap'
import { RevealGrid } from '../../components/machine/reveal/RevealGrid'
import { AchievementsCard } from '../../components/play/AchievementsCard.tsx'
import { activeBoostsOf, BoostCard } from '../../components/play/BoostCard.tsx'
import { LevelCard } from '../../components/play/LevelCard.tsx'
import { PityCard } from '../../components/play/PityCard.tsx'
import { PlayTutorialPopup } from '../../components/play/PlayTutorialPopup.tsx'
import {
  capsuleStock,
  PullActions,
} from '../../components/play/PullActions.tsx'
import { PullHud } from '../../components/play/PullHud.tsx'
import { QuestsCard } from '../../components/play/QuestsCard.tsx'
import { RatesModal } from '../../components/play/RatesModal.tsx'
import { RecentsPanel } from '../../components/play/RecentsPanel.tsx'
import { StreakCard } from '../../components/play/StreakCard.tsx'
import { TokenCard } from '../../components/play/TokenCard.tsx'
import { WagerBanner } from '../../components/play/WagerBanner.tsx'
import { AuroraGrid } from '../../components/shared/decorations/AuroraGrid'
import { InfoButton } from '../../components/shared/InfoButton.tsx'
import { PageHeader } from '../../components/shared/PageHeader.tsx'
import { Button } from '../../components/ui/button.tsx'
import { SegmentedControl } from '../../components/ui/segmentedControl.tsx'
import type {
  Capsule,
  CapsulePullResult,
  TokenBalance,
} from '../../constants/gacha.constant.ts'
import type { ShopItem } from '../../constants/shop.constant.ts'
import { TOAST_SEVERITY } from '../../constants/ui.constant.ts'
import { useStoredState } from '../../hooks/useStoredState.ts'
import { useToast } from '../../hooks/useToast'
import i18n from '../../i18n/index.ts'
import { preloadImages } from '../../libs/preloadImages.ts'
import { cn } from '../../libs/utils.ts'
import {
  DEFAULT_ECONOMY,
  useEconomyConfig,
} from '../../queries/useEconomyConfig.ts'
import type { BulkPullResult, PullBatchResult } from '../../queries/useGacha'
import {
  useCapsules,
  usePullBatch,
  usePullBulk,
  usePullCapsule,
  useTokenBalance,
} from '../../queries/useGacha'
import { useAchievementUnlockStore } from '../../stores/achievementUnlock.store.ts'
import { useAuthStore } from '../../stores/auth.store'
import { useLevelUpStore } from '../../stores/levelUp.store.ts'
import { computeLevel } from '../../utils/level.ts'
import { type LevelUpReward, levelUpReward } from '../../utils/levelRewards.ts'

export const Route = createFileRoute('/_authenticated/play')({
  component: Play,
})

type Phase =
  | 'idle'
  | 'machine-anim'
  | 'capsule'
  | 'ball-flash'
  | 'pulling'
  | 'reveal-grid'
  | 'recap'

// Persistent ambient dust that drifts across the reveal-grid backdrop so it
// doesn't feel static once cards are revealed.
const AMBIENT_PARTICLES = [
  { id: 'a0', top: '12%', left: '8%', delay: '0s', duration: '6s', size: 3 },
  { id: 'a1', top: '22%', left: '78%', delay: '1.2s', duration: '5s', size: 2 },
  { id: 'a2', top: '55%', left: '5%', delay: '0.4s', duration: '7s', size: 3 },
  { id: 'a3', top: '68%', left: '92%', delay: '2s', duration: '5.5s', size: 2 },
  { id: 'a4', top: '35%', left: '3%', delay: '1.5s', duration: '8s', size: 2 },
  { id: 'a5', top: '48%', left: '96%', delay: '0.9s', duration: '6s', size: 3 },
  { id: 'a6', top: '82%', left: '18%', delay: '2.3s', duration: '5s', size: 2 },
  { id: 'a7', top: '18%', left: '68%', delay: '1.8s', duration: '7s', size: 2 },
  { id: 'a8', top: '75%', left: '85%', delay: '3s', duration: '6.5s', size: 3 },
  { id: 'a9', top: '42%', left: '38%', delay: '0.6s', duration: '9s', size: 2 },
  {
    id: 'a10',
    top: '88%',
    left: '62%',
    delay: '2.7s',
    duration: '5.5s',
    size: 2,
  },
  {
    id: 'a11',
    top: '8%',
    left: '48%',
    delay: '1.1s',
    duration: '7.5s',
    size: 2,
  },
]

const SKIP_KEY = 'play.skipAnimations'
// Stock (en tirages) à partir duquel le tirage en masse est proposé : en
// dessous, le ×10 reste le seul geste.
const BULK_PULL_THRESHOLD = 50
// Plafond par clic : 30 requêtes de 10, sous le rate limit global par IP.
const BULK_PULL_MAX = 300
// Un tirage de capsule renvoie en plus le stock de capsules restant
type PullResult = PullBatchResult | CapsulePullResult | BulkPullResult

// Garantie + boosts tels que le joueur les voyait au lancement du tirage.
type PullSnapshot = { pity: number; threshold: number; boosts: ShopItem[] }

// Avance l'instantané après `revealed` cartes vues : le compteur du dernier
// tirage vu, et un tirage de moins par carte sur chaque boost actif
// (consumeBoosts côté serveur).
function advanceSnapshot(
  snap: PullSnapshot,
  result: PullBatchResult | null,
  revealed: number,
): PullSnapshot {
  const last = revealed > 0 ? result?.pulls[revealed - 1] : undefined
  return {
    pity: last?.pityCurrent ?? snap.pity,
    threshold: snap.threshold,
    boosts: snap.boosts
      .map((b) => ({
        ...b,
        activeBoost: {
          pullsRemaining: (b.activeBoost?.pullsRemaining ?? 0) - revealed,
        },
      }))
      .filter((b) => b.activeBoost.pullsRemaining > 0),
  }
}

// Ralentis proposés en dev pour régler l'animation de la capsule à l'œil.
const DEV_TIME_SCALES = ['0.1', '0.25', '0.5', '1'] as const
type DevTimeScale = (typeof DEV_TIME_SCALES)[number]

// Boutons son, revoir le tutoriel, sauter les animations (et le ralenti, en
// dev seulement) : en haut de la machine sur mobile pour ne pas couvrir les
// boutons de tirage, flottants en bas à droite sur grand écran
function PlayFloatingControls({
  soundOn,
  onToggleSound,
  skipAnimations,
  onToggleSkip,
  onOpenTutorial,
  timeScale,
  onTimeScaleChange,
}: {
  soundOn: boolean
  onToggleSound: () => void
  skipAnimations: boolean
  onToggleSkip: () => void
  onOpenTutorial: () => void
  timeScale: DevTimeScale
  onTimeScaleChange: (scale: DevTimeScale) => void
}) {
  const { t } = useTranslation('gacha')
  return (
    <div className="absolute right-0 top-0 z-5 flex flex-wrap items-center justify-end gap-2 lg:fixed lg:top-auto lg:right-5 lg:bottom-5">
      {import.meta.env.DEV && (
        <SegmentedControl<DevTimeScale>
          options={DEV_TIME_SCALES.map((s) => ({ value: s, label: `×${s}` }))}
          value={timeScale}
          onChange={onTimeScaleChange}
          className="shadow-md"
        />
      )}
      <button
        type="button"
        aria-label={
          soundOn ? t('gacha:page.soundOff') : t('gacha:page.soundOn')
        }
        title={soundOn ? t('gacha:page.soundOff') : t('gacha:page.soundOn')}
        className={cn(
          'inline-flex cursor-pointer items-center rounded-full border bg-card p-2.5 shadow-md transition-colors',
          soundOn
            ? 'border-amber-soft bg-primary/5 text-primary-dark'
            : 'border-border-dark text-text-light hover:text-text',
        )}
        onClick={onToggleSound}
      >
        {soundOn ? (
          <Volume2 className="h-3.5 w-3.5" />
        ) : (
          <VolumeX className="h-3.5 w-3.5" />
        )}
      </button>
      <button
        type="button"
        aria-label={t('gacha:page.replayTutorial')}
        title={t('gacha:page.replayTutorial')}
        className="inline-flex cursor-pointer items-center rounded-full border border-border-dark bg-card p-2.5 text-text-light shadow-md transition-colors hover:text-text"
        onClick={onOpenTutorial}
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title={t('gacha:page.skipAnimations')}
        className={cn(
          'inline-flex cursor-pointer items-center gap-2 rounded-full border bg-card px-3.5 py-2.5 text-[12.5px] font-semibold shadow-md transition-colors',
          skipAnimations
            ? 'border-amber-soft bg-primary/5 text-primary-dark'
            : 'border-border-dark text-text-light hover:text-text',
        )}
        onClick={onToggleSkip}
      >
        <SkipForward className="h-3.5 w-3.5" />
        <span className="hidden min-[721px]:inline">
          {t('gacha:page.skipAnimations')}
        </span>
      </button>
    </div>
  )
}

/* ── Fullscreen pull-cycle overlay ─────────────────────────────────
 *  Covers the entire viewport (including the topbar) so ball → flash
 *  → reveal → replay all happen against continuous black — no HUD
 *  flashes between phases. Mounted from ball-shake onwards, unmounted
 *  when the user closes the reveal or the pull errors back to idle. */
function PullCycleOverlay({
  phase,
  capsuleKind,
  teaseTier,
  timeScale,
  result,
  bulkActive,
  skipStack,
  soundOn,
  onToggleSound,
  onCapsuleBurst,
  onClose,
  onPullAgain,
  onCardRevealed,
  onAllRevealed,
  onRecapShown,
  hud,
}: {
  phase: Phase
  capsuleKind: CapsuleKind
  teaseTier: TeaseTier | null
  timeScale: number
  result: PullResult | null
  bulkActive: boolean
  skipStack: boolean
  soundOn: boolean
  onToggleSound: () => void
  onCapsuleBurst: () => void
  onClose: () => void
  onPullAgain: (count: number) => void
  onCardRevealed: (index: number) => void
  onAllRevealed: () => void
  onRecapShown: () => void
  hud: ReactNode
}) {
  const { t } = useTranslation('gacha')
  // Flash au burst de la capsule — teinté à la couleur du palier teasé.
  // Il reste monté pendant reveal-grid : c'est le MÊME élément DOM, donc
  // l'animation CSS ne redémarre pas et le fondu se termine par-dessus la
  // carte de dos — sans ça le flash est démonté en pleine opacité au
  // changement de phase et la transition se coupe net.
  const showFlash = phase === 'ball-flash' || phase === 'reveal-grid'
  const flashColor = tierConfig(teaseTier).flash
  return (
    <div className="fixed inset-0 z-[100] overflow-hidden bg-black animate-in fade-in-0 duration-500">
      {/* Permanent soft aurora glow behind the reveal so the backdrop
       *  never reads as flat black once the capsule has opened. */}
      {(phase === 'reveal-grid' || phase === 'recap') && (
        <div className="reveal-aurora pointer-events-none absolute inset-0 animate-in fade-in-0 duration-1000" />
      )}
      {/* Persistent ambient particles — subtle drift once the reveal is open */}
      {(phase === 'reveal-grid' || phase === 'recap') && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {AMBIENT_PARTICLES.map((p) => (
            <div
              key={p.id}
              className="particle absolute rounded-full bg-white/25"
              style={
                {
                  top: p.top,
                  left: p.left,
                  width: p.size,
                  height: p.size,
                  '--delay': p.delay,
                  '--duration': p.duration,
                } as CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Capsule scene — chorégraphie gsap + bloom, rarity-aware */}
      {/* Pour une capsule céleste, la scène reste montée pendant le flash :
       *  la pluie d'étoiles du burst s'y déploie au lieu d'être coupée net. */}
      {(phase === 'capsule' ||
        (hasSkyArrival(capsuleKind) && phase === 'ball-flash')) && (
        <div className="absolute inset-0">
          <CapsuleStage
            teaseTier={teaseTier}
            onBurst={onCapsuleBurst}
            capsuleKind={capsuleKind}
            timeScale={timeScale}
            holdUntilTier={bulkActive}
          />
        </div>
      )}

      {/* Flash between burst and reveal — teinté rareté, fondu qui se
       *  prolonge par-dessus l'arrivée de la carte */}
      {showFlash && (
        <div
          className="pointer-events-none absolute inset-0 z-40 animate-[ballFlash_900ms_ease-out_forwards]"
          style={{
            mixBlendMode: 'screen',
            background: `radial-gradient(circle at 50% 50%, #ffffff 0%, #ffffff 28%, ${flashColor} 62%, ${flashColor} 100%)`,
          }}
        />
      )}

      {hud}

      {/* Mute — visible pendant tout le cycle de tirage */}
      <button
        type="button"
        aria-label={
          soundOn ? t('gacha:page.soundOff') : t('gacha:page.soundOnShort')
        }
        title={
          soundOn ? t('gacha:page.soundOff') : t('gacha:page.soundOnShort')
        }
        className="absolute bottom-4 left-4 z-50 inline-flex cursor-pointer items-center rounded-full border border-white/20 bg-white/10 p-2.5 text-white/80 backdrop-blur transition-colors hover:text-white"
        onClick={onToggleSound}
      >
        {soundOn ? (
          <Volume2 className="h-4 w-4" />
        ) : (
          <VolumeX className="h-4 w-4" />
        )}
      </button>

      {/* Pulling spinner (skip-anim path) */}
      {phase === 'pulling' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <p className="text-sm text-white/70">
            {t('gacha:page.pullingTitle')}
          </p>
        </div>
      )}

      {/* Reveal grid */}
      {phase === 'reveal-grid' && result && (
        <RevealGrid
          results={result.pulls}
          {...('capsulesRemaining' in result
            ? { tokensRemaining: result.capsulesRemaining, fromCapsules: true }
            : { tokensRemaining: result.tokensRemaining })}
          onClose={onClose}
          onPullAgain={onPullAgain}
          onCardRevealed={onCardRevealed}
          onAllRevealed={onAllRevealed}
          startAsGrid={skipStack}
        />
      )}

      {phase === 'recap' && result && (
        <PullRecap
          pulls={result.pulls}
          interrupted={'interrupted' in result && result.interrupted}
          onShown={onRecapShown}
          onClose={onClose}
        />
      )}
    </div>
  )
}

function Play() {
  const { t } = useTranslation('gacha')
  const [phase, setPhase] = useState<Phase>('idle')
  const [result, setResult] = useState<PullResult | null>(null)
  // Palier de rareté teasé par la capsule (meilleure rareté du lot) — null
  // tant que le réseau n'a pas répondu : capsule neutre, qui « bloom » à sa
  // couleur dès que le résultat tombe.
  const [teaseTier, setTeaseTier] = useState<TeaseTier | null>(null)
  const pendingResult = useRef<PullResult | null>(null)
  // Tirage en masse en cours : finit sur le récap au lieu de la grille.
  const bulkRef = useRef(false)
  const [bulkActive, setBulkActive] = useState(false)
  // Level-up detected at pull time but celebrated only once every card is
  // flipped (see receivePullResult / handleAllRevealed).
  const pendingLevelUp = useRef<{
    level: number
    reward: LevelUpReward
  } | null>(null)
  const machineRef = useRef<MachineStageHandle>(null)
  const [skipAnimations, setSkipAnimations] = useState<boolean>(() => {
    if (typeof window === 'undefined') {
      return false
    }
    return localStorage.getItem(SKIP_KEY) === 'true'
  })

  // Tutoriel de première visite : le flag « vu » vit en localStorage, la
  // popup est ouverte tant qu'il n'est pas posé. Le bouton « ? » rouvre la
  // popup sans toucher au flag.
  const [tutorialSeen, setTutorialSeen] = useStoredState<'false' | 'true'>(
    'play.hasSeenTutorial',
    'false',
    ['false', 'true'],
  )
  const [tutorialOpen, setTutorialOpen] = useState(tutorialSeen === 'false')

  // Son du tirage : off par défaut, persistant. Le moteur audio est un
  // singleton — on synchronise juste son état muet.
  const [devTimeScale, setDevTimeScale] = useStoredState<DevTimeScale>(
    'play.devTimeScale',
    '1',
    DEV_TIME_SCALES,
  )
  const [soundOn, setSoundOn] = useStoredState<'true' | 'false'>(
    'play.soundOn',
    'false',
    ['true', 'false'],
  )
  useEffect(() => {
    capsuleAudio.setMuted(soundOn !== 'true')
  }, [soundOn])

  // Refs that mirror reactive state so async callbacks / timers never see stale closures
  const phaseRef = useRef<Phase>('idle')
  const skipAnimationsRef = useRef(skipAnimations)
  const pullAbortedRef = useRef(false)

  useEffect(() => {
    phaseRef.current = phase
  }, [phase])
  useEffect(() => {
    skipAnimationsRef.current = skipAnimations
  }, [skipAnimations])

  const { data: balance } = useTokenBalance()
  const { mutate: pullBatchMutation, isPending: batchPending } = usePullBatch()
  const { mutate: pullCapsuleMutation, isPending: capsulePending } =
    usePullCapsule()
  const { mutate: pullBulkMutation, isPending: bulkPending } = usePullBulk()
  const pullPending = batchPending || capsulePending || bulkPending
  const { data: capsules } = useCapsules()

  // Capsule choisie, mémorisée. Hors tirage, une capsule sans stock retombe
  // sur la classique (au chargement comme après avoir vidé le stock) ; pendant
  // un tirage on n'y touche pas, la scène en cours en dépend.
  const [capsuleKind, setCapsuleKind] = useStoredState<CapsuleKind>(
    'play.capsuleKind',
    'classic',
    CAPSULE_KINDS,
  )
  const capsuleStockLeft = capsuleStock(capsules?.capsules, capsuleKind)
  useEffect(() => {
    if (
      capsuleKind !== 'classic' &&
      capsules !== undefined &&
      capsuleStockLeft === 0 &&
      phase === 'idle'
    ) {
      setCapsuleKind('classic')
    }
  }, [capsuleKind, capsules, capsuleStockLeft, phase, setCapsuleKind])
  const capsuleType =
    capsuleKind === 'classic' ? undefined : capsuleTypeOf(capsuleKind)

  // Étoile filante astrale, coupée en reduced motion
  const username = useAuthStore((s) => s.user?.username ?? '')
  const { toast } = useToast()
  const qc = useQueryClient()
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()
  const triggerLevelUp = useLevelUpStore((s) => s.triggerLevelUp)
  const enqueueAchievementUnlock = useAchievementUnlockStore((s) => s.enqueue)

  const tokens = balance?.tokens ?? 0

  // La réponse du tirage rafraîchit balance/shop tout de suite, donc la jauge
  // de garantie et les boosts sauteraient à l'état final avant que la moindre
  // carte soit vue. On fige un instantané au lancement et on l'avance au
  // rythme des cartes retournées (préfixe contigu : tirage n° k = pulls[k-1]).
  const [snapshot, setSnapshot] = useState<PullSnapshot | null>(null)
  const revealedRef = useRef(new Set<number>())
  const [revealedCount, setRevealedCount] = useState(0)
  // Chaque capsule a sa garantie propre ; le gacha classique suit celle des
  // jetons. Aucune capsule n'applique ni ne consomme de boost.
  const takeSnapshot = useCallback(
    (kind: CapsuleKind) => {
      revealedRef.current = new Set()
      setRevealedCount(0)
      const ownPity = ownPityTypeOf(kind)
      if (ownPity) {
        const capsule = qc
          .getQueryData<{ capsules: Capsule[] }>(['capsules'])
          ?.capsules.find((c) => c.type === ownPity)
        setSnapshot({
          pity: capsule?.pityCurrent ?? 0,
          threshold: capsule?.pityThreshold ?? 0,
          boosts: [],
        })
        return
      }
      const bal = qc.getQueryData<TokenBalance>(['tokens', 'balance'])
      const shop = qc.getQueryData<{ items: ShopItem[] }>(['shop'])
      setSnapshot({
        pity: bal?.pityCurrent ?? 0,
        threshold: bal?.pityThreshold ?? 0,
        boosts: kind === 'classic' ? activeBoostsOf(shop?.items) : [],
      })
    },
    [qc],
  )

  const pullCost = economy.gacha.pullTokenCost
  // Tirages payables dans la capsule choisie (jetons ÷ coût, ou stock)
  const affordable = capsuleType
    ? capsuleStockLeft
    : Math.floor(tokens / pullCost)

  // Mirrored in refs so startPull can guard without being recreated on every balance tick
  const affordableRef = useRef(affordable)
  const capsuleKindRef = useRef(capsuleKind)
  const pullPendingRef = useRef(pullPending)
  useEffect(() => {
    affordableRef.current = affordable
    capsuleKindRef.current = capsuleKind
    pullPendingRef.current = pullPending
  }, [affordable, capsuleKind, pullPending])

  // Stable handlers — useCallback because they're passed to children with effect deps.
  // La capsule vient d'exploser (burst gsap dans CapsuleScene). Fire the flash
  // while we wait for the network, then swap to the reveal grid mid-flash.
  const handleCapsuleBurst = useCallback(() => {
    setPhase('ball-flash')
    phaseRef.current = 'ball-flash'
    let attempts = 0
    const tryReveal = () => {
      if (pullAbortedRef.current) {
        setPhase('idle')
        phaseRef.current = 'idle'
        return
      }
      if (pendingResult.current) {
        setResult(pendingResult.current)
        // Small delay so the flash peaks before cards land
        setTimeout(() => {
          const next = bulkRef.current ? 'recap' : 'reveal-grid'
          setPhase(next)
          phaseRef.current = next
        }, 220)
        return
      }
      attempts++
      if (attempts > 200) {
        toast({
          title: i18n.t('gacha:page.pullingTitle'),
          message: i18n.t('gacha:page.serverNotResponding'),
          severity: TOAST_SEVERITY.ERROR,
        })
        setPhase('idle')
        phaseRef.current = 'idle'
        return
      }
      setTimeout(tryReveal, 50)
    }
    tryReveal()
  }, [toast])

  const handleClose = useCallback(() => {
    setResult(null)
    setTeaseTier(null)
    pendingResult.current = null
    pendingLevelUp.current = null
    bulkRef.current = false
    setBulkActive(false)
    setPhase('idle')
    phaseRef.current = 'idle'
  }, [])

  // Called from all pull entry points the moment the network responds. Stashes
  // the result, preloads the card art (so the flip paints instantly), and
  // detects a level-up NOW — before the profile refetch lands — but holds the
  // celebration back until every card is revealed (handleAllRevealed).
  const receivePullResult = useCallback(
    (r: PullResult) => {
      pendingResult.current = r
      // Foreshadowing : la capsule s'illumine à la couleur de la meilleure
      // rareté du lot — jamais la carte précise.
      setTeaseTier(computeTeaseTier(r))
      // Le récap d'un tirage en masse n'affiche que quelques cartes : inutile
      // de précharger des centaines d'illustrations.
      if (!bulkRef.current) {
        preloadImages(r.pulls.map((p) => p.card.imageUrl))
      }
      const cached = qc.getQueryData<{ xp?: number }>(['profile', username])
      const oldXp = cached?.xp ?? 0
      const oldLevel = computeLevel(oldXp, economy.xp)
      const newLevel = computeLevel(oldXp + r.xpGained, economy.xp)
      pendingLevelUp.current =
        newLevel > oldLevel
          ? {
              level: newLevel,
              reward: levelUpReward(oldLevel, newLevel, economy.xp),
            }
          : null
    },
    [qc, username, economy],
  )

  // A card was turned over → reveal the achievements THAT card unlocked, so a
  // spoiler-y "Tirer une légendaire" only pops when its card is flipped.
  const handleCardRevealed = useCallback(
    (index: number) => {
      revealedRef.current.add(index)
      let n = 0
      while (revealedRef.current.has(n)) {
        n++
      }
      setRevealedCount(n)
      const unlocks = pendingResult.current?.pulls[index]?.unlockedAchievements
      if (unlocks?.length) {
        enqueueAchievementUnlock(unlocks)
      }
    },
    [enqueueAchievementUnlock],
  )

  // Whole reveal done → play the deferred level-up celebration and surface the
  // batch-level achievements (token-spend / level-up milestones) not tied to a
  // specific card.
  const handleAllRevealed = useCallback(() => {
    const lvl = pendingLevelUp.current
    if (lvl) {
      triggerLevelUp(lvl.level, lvl.reward)
      pendingLevelUp.current = null
    }
    const batchUnlocks = pendingResult.current?.unlockedAchievements
    if (batchUnlocks?.length) {
      enqueueAchievementUnlock(batchUnlocks)
    }
  }, [triggerLevelUp, enqueueAchievementUnlock])

  // Récap affiché : tout le lot compte comme vu (jauge, boosts), puis
  // les succès de chaque carte et ceux du lot.
  const handleRecapShown = useCallback(() => {
    const pulls = pendingResult.current?.pulls ?? []
    setRevealedCount(pulls.length)
    const unlocks = pulls.flatMap((p) => p.unlockedAchievements ?? [])
    if (unlocks.length) {
      enqueueAchievementUnlock(unlocks)
    }
    handleAllRevealed()
  }, [enqueueAchievementUnlock, handleAllRevealed])

  useEffect(() => {
    localStorage.setItem(SKIP_KEY, String(skipAnimations))
  }, [skipAnimations])

  // Recopie le solde dans le user du store. Lu via getState() : ce n'est pas
  // une dépendance réactive — s'abonner à `user` ferait repartir l'effet à
  // chaque setUser, qui modifie justement `user`.
  const balanceTokens = balance?.tokens
  useEffect(() => {
    if (balanceTokens === undefined) {
      return
    }
    const { user, setUser } = useAuthStore.getState()
    if (user && user.tokens !== balanceTokens) {
      setUser({ ...user, tokens: balanceTokens })
    }
  }, [balanceTokens])

  // Séquence capsule : toute la chorégraphie (pop → shake → charge → inhale
  // → burst) est orchestrée par la timeline gsap de CapsuleScene — plus de
  // chaîne de setTimeout ici. La fin arrive via onBurst → handleCapsuleBurst.
  const runCapsuleSequence = useCallback(() => {
    setPhase('capsule')
    phaseRef.current = 'capsule'
  }, [])

  // Mode rapide : un lot sans épique (ni vernis) saute capsule et flash et
  // tombe direct sur la grille ; les beaux lots gardent toute la séquence.
  const quickReveal = useCallback(
    (r: PullResult) => {
      if (computeTeaseTier(r) >= QUICK_MODE_SHOW_TIER) {
        runCapsuleSequence()
        return
      }
      setResult(r)
      setPhase('reveal-grid')
      phaseRef.current = 'reveal-grid'
    },
    [runCapsuleSequence],
  )

  // Lance la requête dans la capsule choisie ; une erreur ramène à idle.
  // En phase « pulling » (mode rapide), la réponse décide de la suite.
  const firePull = useCallback(
    (count: number) => {
      const options = {
        onSuccess: (r: PullResult) => {
          receivePullResult(r)
          if (phaseRef.current === 'pulling') {
            quickReveal(r)
          }
        },
        onError: () => {
          pullAbortedRef.current = true
          setPhase('idle')
          phaseRef.current = 'idle'
        },
      }
      const kind = capsuleKindRef.current
      if (kind !== 'classic') {
        pullCapsuleMutation({ type: capsuleTypeOf(kind), count }, options)
      } else {
        pullBatchMutation(count, options)
      }
    },
    [pullCapsuleMutation, pullBatchMutation, receivePullResult, quickReveal],
  )

  // startPull reads all guards from refs so it is safe to call via queueMicrotask / setTimeout
  // after a synchronous state update.
  const startPull = useCallback(
    async (count: number) => {
      if (
        affordableRef.current < count ||
        phaseRef.current !== 'idle' ||
        pullPendingRef.current
      ) {
        return
      }
      pullAbortedRef.current = false
      takeSnapshot(capsuleKindRef.current)

      // Geste utilisateur → déverrouille le contexte WebAudio
      capsuleAudio.unlock()

      // Kick off network in parallel with visuals
      pendingResult.current = null
      setTeaseTier(null)

      // Mode rapide : pas de machine, et la capsule seulement pour un épique
      // ou mieux (quickReveal, à la réponse).
      if (skipAnimationsRef.current) {
        setPhase('pulling')
        phaseRef.current = 'pulling'
        firePull(count)
        return
      }

      // Full animation path
      setPhase('machine-anim')
      phaseRef.current = 'machine-anim'
      firePull(count)

      await machineRef.current?.startAnimation()
      if (pullAbortedRef.current) {
        return
      }
      await new Promise((res) => setTimeout(res, 600))
      if (pullAbortedRef.current) {
        return
      }
      runCapsuleSequence()
    },
    [firePull, runCapsuleSequence, takeSnapshot],
  )

  // From the reveal grid's bottom-bar "Nouveau tirage x1/x10": skip machine anim,
  // keep the black backdrop up, and go straight to the ball animation.
  const handlePullAgain = useCallback(
    (count: number) => {
      // Guard: only callable from the reveal-grid phase; phaseRef is set synchronously
      // before any async work so a second click sees a non-reveal-grid phase and exits.
      if (phaseRef.current !== 'reveal-grid' || affordableRef.current < count) {
        return
      }
      // Lock synchronously — second click is now a no-op
      phaseRef.current = 'pulling'
      pullAbortedRef.current = false
      pendingResult.current = null
      capsuleAudio.unlock()
      setTeaseTier(null)
      // Même capsule que le tirage qu'on vient de voir
      takeSnapshot(capsuleKindRef.current)

      // Déjà sur le fond noir : pas de machine. Hors mode rapide, toujours
      // la séquence capsule → flash → grille ; en mode rapide, quickReveal
      // tranche à la réponse (phase « pulling » posée plus haut).
      setResult(null)
      if (skipAnimationsRef.current) {
        setPhase('pulling')
      } else {
        runCapsuleSequence()
      }
      firePull(count)
    },
    [firePull, runCapsuleSequence, takeSnapshot],
  )

  // Tirage en masse : tout le stock de la capsule choisie, lots enchaînés
  // derrière un compteur, puis une seule séquence capsule (au palier de la
  // meilleure carte) qui débouche sur le récap.
  const startBulkPull = useCallback(() => {
    const total = Math.min(affordableRef.current, BULK_PULL_MAX)
    if (
      total < BULK_PULL_THRESHOLD ||
      phaseRef.current !== 'idle' ||
      pullPendingRef.current
    ) {
      return
    }
    bulkRef.current = true
    pullAbortedRef.current = false
    pendingResult.current = null
    takeSnapshot(capsuleKindRef.current)
    capsuleAudio.unlock()
    setTeaseTier(null)
    setBulkActive(true)
    // La capsule démarre tout de suite et reste en charge jusqu'à la fin
    // des lots (holdUntilTier).
    runCapsuleSequence()
    const kind = capsuleKindRef.current
    pullBulkMutation(
      {
        type: kind === 'classic' ? undefined : capsuleTypeOf(kind),
        total,
      },
      {
        onSuccess: receivePullResult,
        onError: () => {
          pullAbortedRef.current = true
          bulkRef.current = false
          setBulkActive(false)
          setPhase('idle')
          phaseRef.current = 'idle'
        },
      },
    )
  }, [pullBulkMutation, receivePullResult, runCapsuleSequence, takeSnapshot])

  const showCapsule = phase === 'capsule'
  const showMachine = phase === 'idle' || phase === 'machine-anim'
  // Fullscreen overlay stays mounted for the whole pull cycle so the topbar
  // and HUD never flash back in between capsule / flash / reveal / replay.
  const inPullCycleFullscreen =
    showCapsule ||
    phase === 'ball-flash' ||
    phase === 'reveal-grid' ||
    phase === 'recap' ||
    phase === 'pulling'
  const showActions = phase === 'idle'

  // Hors tirage (idle, y compris après une erreur) : données serveur en direct.
  const live = phase !== 'idle' ? snapshot : null
  const shown = live && advanceSnapshot(live, result, revealedCount)

  const [ratesOpen, setRatesOpen] = useState(false)
  const toggleSound = () => setSoundOn(soundOn === 'true' ? 'false' : 'true')

  return (
    <div
      className="relative flex min-h-[calc(100vh-var(--topbar-h))] flex-col overflow-x-clip pb-8 pt-8"
      style={{ background: '#fbf8f3', color: '#1b1726' }}
    >
      <AuroraGrid />

      {/* En-tête */}
      <header className="relative z-1 mx-auto w-full max-w-5xl px-4">
        <PageHeader
          breadcrumbs={[
            { label: 'Gachapon' },
            { label: t('gacha:page.breadcrumbPull') },
          ]}
          title={t('gacha:page.title')}
          subtitle={t('gacha:page.subtitle')}
          right={
            <InfoButton
              icon={Gem}
              onClick={() => setRatesOpen(true)}
              title={t('gacha:page.ratesButtonTitle')}
            >
              {t('gacha:page.ratesButton')}
            </InfoButton>
          }
        />
      </header>

      <WagerBanner />

      {/* Scène : stats / machine / récents */}
      <div className="relative z-1 mx-auto mt-6 flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 lg:grid lg:grid-cols-[260px_1fr_260px] lg:gap-6">
        {/* Cartes de stats */}
        <div className="order-2 grid grid-cols-2 gap-2.5 md:grid-cols-4 lg:order-1 lg:flex lg:flex-col lg:gap-3.5">
          <TokenCard />
          <PityCard
            current={shown?.pity}
            ownPity={ownPityTypeOf(capsuleKind)}
          />
          <StreakCard />
          <LevelCard />
          <QuestsCard />
          <AchievementsCard />
          <BoostCard boosts={shown?.boosts} />
        </div>

        {/* Machine + actions */}
        <div className="order-1 flex flex-col items-center lg:order-2 lg:self-center">
          <div className="relative flex min-h-[280px] w-full flex-col items-center justify-end lg:min-h-[400px]">
            <PlayFloatingControls
              soundOn={soundOn === 'true'}
              onToggleSound={toggleSound}
              skipAnimations={skipAnimations}
              onToggleSkip={() => setSkipAnimations((s) => !s)}
              onOpenTutorial={() => setTutorialOpen(true)}
              timeScale={devTimeScale}
              onTimeScaleChange={setDevTimeScale}
            />
            {/* Spot lumineux */}
            <div
              className="pointer-events-none absolute -inset-x-[14%] -inset-y-[6%]"
              style={{
                background:
                  'radial-gradient(48% 44% at 50% 46%, color-mix(in oklab, var(--primary) 20%, transparent), color-mix(in oklab, var(--secondary) 8%, transparent) 55%, transparent 75%)',
              }}
            />
            {/* Emplacement machine 3D — balle / flash / reveal vivent dans l'overlay plein écran.
                Zoom CSS plutôt que dolly caméra : le canvas carré couperait la machine, ici elle déborde du cadre. */}
            <div className="relative aspect-square w-full max-w-[320px] lg:max-w-[440px]">
              {showMachine && (
                <div
                  className={cn(
                    'absolute inset-0 origin-[45%_65%] transition-transform delay-[600ms] duration-[1300ms] ease-in-out',
                    phase === 'machine-anim' && 'motion-safe:scale-[1.3]',
                  )}
                >
                  <MachineStage ref={machineRef} capsuleKind={capsuleKind} />
                </div>
              )}
            </div>
            {/* Ombre au sol */}
            <div
              className="-mt-2.5 h-6 w-[70%] max-w-[300px] rounded-[50%]"
              style={{
                background:
                  'radial-gradient(50% 50% at 50% 50%, color-mix(in oklab, var(--text) 18%, transparent), transparent 72%)',
              }}
            />
          </div>

          {/* Actions */}
          <div
            className={cn(
              'mt-4 flex w-full flex-col items-center gap-1.5',
              !showActions && 'invisible pointer-events-none',
            )}
          >
            <PullActions
              kind={capsuleKind}
              onKindChange={setCapsuleKind}
              tokens={tokens}
              capsules={capsules?.capsules}
              pullCost={pullCost}
              disabled={phase !== 'idle' || pullPending}
              onPull={startPull}
            />
            {affordable >= BULK_PULL_THRESHOLD && (
              <Button
                variant="link"
                size="sm"
                disabled={phase !== 'idle' || pullPending}
                onClick={startBulkPull}
                className="gap-1.5 text-text-light"
              >
                <FastForward className="h-3.5 w-3.5" />
                {t('gacha:page.bulkPull', {
                  count: Math.min(affordable, BULK_PULL_MAX),
                })}
              </Button>
            )}
          </div>
        </div>

        {/* Tirages récents */}
        <div className="order-3 flex min-h-0 flex-col self-stretch">
          {/* Freeze the feed while a pull is in flight so the just-pulled card
           *  doesn't surface in "récents" before its reveal animation. */}
          <RecentsPanel frozen={phase !== 'idle'} />
        </div>
      </div>

      {/* ── Fullscreen pull-cycle overlay ─────────────────────────────────
       *  Covers the entire viewport (including the topbar) so ball → flash
       *  → reveal → replay all happen against continuous black — no HUD
       *  flashes between phases. Mounted from ball-shake onwards, unmounted
       *  when the user closes the reveal or the pull errors back to idle. */}
      {inPullCycleFullscreen && (
        <PullCycleOverlay
          phase={phase}
          capsuleKind={capsuleKind}
          teaseTier={teaseTier}
          timeScale={import.meta.env.DEV ? Number(devTimeScale) : 1}
          result={result}
          bulkActive={bulkActive}
          skipStack={skipAnimations}
          soundOn={soundOn === 'true'}
          onToggleSound={toggleSound}
          onCapsuleBurst={handleCapsuleBurst}
          onClose={handleClose}
          onPullAgain={handlePullAgain}
          onCardRevealed={handleCardRevealed}
          onAllRevealed={handleAllRevealed}
          onRecapShown={handleRecapShown}
          hud={
            shown && (
              <PullHud
                pity={shown.pity}
                threshold={shown.threshold}
                boosts={shown.boosts}
                ownPity={ownPityTypeOf(capsuleKind)}
              />
            )
          }
        />
      )}

      <RatesModal open={ratesOpen} onClose={() => setRatesOpen(false)} />
      <PlayTutorialPopup
        open={tutorialOpen}
        onClose={() => {
          setTutorialOpen(false)
          setTutorialSeen('true')
        }}
      />
    </div>
  )
}
