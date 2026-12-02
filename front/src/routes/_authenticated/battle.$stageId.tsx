import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Coins,
  Eye,
  Hourglass,
  RotateCcw,
  Skull,
  Sparkles,
  Swords,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod/v4'

import type { BattleResult, WandererView } from '../../api/campaign.api.ts'
import { BattlePrep } from '../../components/battle/grid/BattlePrep.tsx'
import { GridBattle } from '../../components/battle/grid/GridBattle.tsx'
import {
  CardDropReward,
  DropRail,
  DustLootTile,
  EnergyLootTile,
  LootGrid,
  RESULT_BADGE_LOSS,
  RESULT_BADGE_TIMEOUT,
  RESULT_BADGE_WIN,
  ResultBadge,
  ResultPanel,
  RewardTile,
} from '../../components/battle/resultKit.tsx'
import { WandererResult } from '../../components/campaign/WandererResult.tsx'
import { WeeklyChallengeResult } from '../../components/campaign/WeeklyChallenge.tsx'
import { EquipmentDropReward } from '../../components/equipment/EquipmentDropCard.tsx'
import { ArcadeCard } from '../../components/shared/ArcadeCard.tsx'
import { PageShell } from '../../components/shared/PageShell.tsx'
import { Button } from '../../components/ui/button.tsx'
import { Popup, PopupContent } from '../../components/ui/popup.tsx'
import { CAMPAIGN_TEAM_KEY } from '../../constants/combatTeam.constant.ts'
import { useLevelUpCelebration } from '../../hooks/useLevelUpCelebration.ts'
import i18n, { currentLocale } from '../../i18n/index.ts'
import { isApiError } from '../../libs/httpErrorHandler.ts'
import { formatNumber } from '../../libs/utils.ts'
import {
  clearWandererReplay,
  useAttackStage,
  useCampaign,
  useFightWanderer,
  useFightWeeklyChallenge,
  useWanderer,
} from '../../queries/useCampaign.ts'
import { useCombatPoints } from '../../queries/useCombatPoints.ts'
import { useCombatTeam } from '../../queries/useCombatTeam.ts'
import {
  DEFAULT_ECONOMY,
  useEconomyConfig,
} from '../../queries/useEconomyConfig.ts'
import { useAuthStore } from '../../stores/auth.store.ts'
import { xpForLevel } from '../../utils/level.ts'

// Chapter titles — read from the shared `combat:campaign.chapterTitles.<n>`
// keys, also consumed by campaign.tsx's chapterMeta(). A single i18n source
// keeps both screens' chapter lists in sync (they had drifted apart before:
// this file's old local copy stopped at chapter 7 while the campaign already
// had 9).
function chapterTitle(n: number): string {
  const key = `combat:campaign.chapterTitles.${n}`
  // `i18n.t(key) === key` est un garde-fou inatteignable : une clé manquante
  // revient SANS le préfixe de namespace, jamais telle qu'écrite ici.
  // `i18n.exists()` comprend le préfixe et teste la vraie présence.
  return i18n.exists(key)
    ? i18n.t(key)
    : i18n.t('combat:campaign.chapterFallback', { n })
}

// `wanderer: true` marque une entrée depuis la fenêtre du monstre errant :
// combat gratuit contre le monstre du jour, rendu par `WandererBattlePage`.
// `weekly: true`, depuis le défi de la semaine (`WeeklyChallengeBattlePage`).
const battleSearchSchema = z.object({
  wanderer: z.boolean().optional(),
  weekly: z.boolean().optional(),
})

export const Route = createFileRoute('/_authenticated/battle/$stageId')({
  component: BattlePage,
  validateSearch: battleSearchSchema,
})

function BattlePage() {
  const { wanderer, weekly } = Route.useSearch()
  if (weekly) {
    return <WeeklyChallengeBattlePage />
  }
  return wanderer ? <WandererBattlePage /> : <StageBattlePage />
}

function StageBattlePage() {
  const { t } = useTranslation(['combat', 'errors'])
  const { stageId } = Route.useParams()
  const team = useCombatTeam(CAMPAIGN_TEAM_KEY)
  const campaign = useCampaign()
  const combatPoints = useCombatPoints()
  const navigate = useNavigate()
  const qc = useQueryClient()

  // Gate the replay buttons on the live combat-point balance so the player
  // can't fire a battle they can't pay for. While the balance is still loading
  // we optimistically allow it (the server stays the source of truth and will
  // reject with a 402 shown in the error popup).
  const canReplay = combatPoints.data
    ? combatPoints.data.combatPoints >= combatPoints.data.battleCost
    : true
  const [sceneDone, setSceneDone] = useState(false)
  const [showResult, setShowResult] = useState(false)
  // True once the result popup has opened at least once. Gates the fallback
  // dock so it only appears after a *dismissed* result — never in the 300ms gap
  // between the scene ending and the popup sliding in.
  const [resultSeen, setResultSeen] = useState(false)

  const teamReady = !team.isLoading && (team.data?.team.length ?? 0) >= 1
  // Le niveau dont le joueur a lancé le combat : tant que ce n'est pas
  // celui-ci, il place son équipe et rien n'est débité.
  const [startedStage, setStartedStage] = useState<string | null>(null)
  const started = startedStage === stageId

  // useQuery handles StrictMode's mount→unmount→mount dedup for us: both mounts
  // subscribe to the same in-flight request keyed by stageId so the server is
  // hit (and PC billed) exactly once.
  const attack = useAttackStage(stageId, teamReady && started)
  const result = attack.data ?? null

  const celebrateLevelUp = useLevelUpCelebration()

  // Find the stage's label + chapter title from the campaign snapshot so the
  // victory subtitle can read "NIVEAU 2-4 · FORÊT DES MURMURES".
  const stageInfo = (() => {
    for (const ch of campaign.data?.chapters ?? []) {
      const s = ch.stages.find((st) => st.id === stageId)
      if (s) {
        return { label: s.label, chapterTitle: chapterTitle(ch.chapter) }
      }
    }
    return null
  })()

  useEffect(() => {
    if (sceneDone && result) {
      // Defer slightly so the final frame of the scene is visible before the
      // overlay slides in.
      const t = setTimeout(() => setShowResult(true), 300)
      return () => clearTimeout(t)
    }
  }, [sceneDone, result])

  // Refresh the gold/dust balance in the auth store (which the topbar reads
  // from) only once the result popup is revealed. The battle fetch resolves
  // several seconds earlier — while the scene is still animating — so
  // refreshing then would flash the new gold in the topbar before the victory
  // popup appears (useAttackStage deliberately skips this refresh for that
  // reason).
  useEffect(() => {
    if (showResult) {
      setResultSeen(true)
      void useAuthStore.getState().fetchMe()
    }
  }, [showResult])

  // Fire the player level-up celebration once the victory panel is shown. The
  // combat XP can push the player over a level threshold; nothing else
  // triggers it, so we detect it here from the battle rewards
  // (xpBefore/levelBefore) and let LevelUpOverlay (z-[200]) render on top of
  // the victory popup.
  useEffect(() => {
    if (!showResult) {
      return
    }
    const rewards = result?.rewards
    if (!(result?.won && rewards)) {
      return
    }
    celebrateLevelUp(rewards)
  }, [showResult, result, celebrateLevelUp])

  const handleReplay = () => {
    setShowResult(false)
    setResultSeen(false)
    setSceneDone(false)
    attack.refetch()
  }

  // « Réessayer » ramène au placement : le combat perdu est retiré du
  // cache, et rien n'est débité avant le prochain « Lancer le combat ».
  const handleRetry = () => {
    setShowResult(false)
    setResultSeen(false)
    setSceneDone(false)
    setStartedStage(null)
    qc.removeQueries({ queryKey: ['battle', stageId], exact: true })
  }

  const handleBackToCampaign = () => {
    navigate({ to: '/campaign' })
  }

  // "Étage suivant" — return to the campaign and auto-open the pre-battle modal
  // for the next playable stage. If none is unlocked, the campaign just opens
  // normally (see the ?prep handling in campaign.tsx).
  const handleNextFloor = () => {
    navigate({ to: '/campaign', search: { prep: true } })
  }

  return (
    <PageShell>
      {/* Topbar — back link on the left, round pill on the right. */}
      <div className="flex items-center justify-between">
        <Link
          to="/campaign"
          className="inline-flex items-center gap-1.5 font-display text-base font-bold text-text-light/60 transition-colors hover:text-text"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('combat:teamLabel.campaign')}
        </Link>
      </div>

      {team.isLoading && (
        <ArcadeCard className="text-center">
          <p className="text-text-light">{t('combat:battle.loading')}</p>
        </ArcadeCard>
      )}

      {!team.isLoading && !teamReady && <NoTeamNotice />}

      {/* La préparation reste à l'écran le temps que le serveur réponde. */}
      {teamReady && !result && !attack.isError && (
        <BattlePrep
          path={`/campaign/stages/${stageId}/prep`}
          teamKey={CAMPAIGN_TEAM_KEY}
          modeLabel={t('combat:teamLabel.campaign')}
          energyCost={combatPoints.data?.battleCost}
          blocked={
            started
              ? t('combat:battle.inProgress')
              : canReplay
                ? null
                : t('combat:battlePrep.reason.energyInsufficient')
          }
          onStart={() => setStartedStage(stageId)}
          onBack={handleBackToCampaign}
        />
      )}

      {/* A failed (re)fetch keeps the previous battle's data around, so gate the
          scene + result overlay on !isError to avoid a stale result lingering
          behind the error popup. */}
      {teamReady && result && !attack.isError && (
        <GridBattle
          board={result.board}
          teamA={result.teamA}
          teamB={result.teamB}
          log={result.log}
          durationMs={result.durationMs}
          onComplete={() => setSceneDone(true)}
          onReplay={() => {
            setSceneDone(false)
            setShowResult(false)
            setResultSeen(false)
          }}
        />
      )}

      {/* Battle error overlay — e.g. "Plus assez de points de combat" (402). */}
      <Popup
        open={teamReady && attack.isError}
        onOpenChange={(open) => {
          if (!open) {
            handleBackToCampaign()
          }
        }}
      >
        <PopupContent size="default" className="p-8 text-center">
          <Dialog.Title className="sr-only">
            {t('errors:generic.fallbackTitle')}
          </Dialog.Title>
          <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-rose-500" />
          <p className="font-display text-lg font-bold text-rose-500">
            {isApiError(attack.error)
              ? attack.error.title
              : t('errors:generic.fallbackTitle')}
          </p>
          <p className="mt-1.5 text-sm text-text-light">
            {isApiError(attack.error)
              ? attack.error.message
              : String(attack.error)}
          </p>
          <Button onClick={handleBackToCampaign} className="mt-5">
            {t('combat:battle.backToCampaign')}
          </Button>
        </PopupContent>
      </Popup>

      {/* Victory / Defeat overlay — plus the fallback dock once it's dismissed. */}
      {result && !attack.isError && (
        <BattleResultOverlay
          result={result}
          stageInfo={stageInfo}
          resultSeen={resultSeen}
          showResult={showResult}
          setShowResult={setShowResult}
          canReplay={canReplay}
          battleCost={combatPoints.data?.battleCost}
          onReplay={handleReplay}
          onRetry={handleRetry}
          onBack={handleBackToCampaign}
          onNextFloor={handleNextFloor}
        />
      )}
    </PageShell>
  )
}

/**
 * Combat contre le monstre errant. Page à part plutôt qu'un mode de
 * `StageBattlePage` : ni coût d'énergie, ni récompenses de farm, ni replay
 * depuis `sessionStorage`, et une fin de combat propre (`WandererResult`).
 */
function WandererBattlePage() {
  const { t } = useTranslation(['combat', 'errors'])
  const navigate = useNavigate()
  const qc = useQueryClient()
  const team = useCombatTeam(CAMPAIGN_TEAM_KEY)
  const live = useWanderer().data.wanderer
  // Instantané du monstre : après la victoire, son invalidation le fait
  // disparaître, alors que le coffre a encore besoin de son nom.
  const [wanderer, setWanderer] = useState<WandererView | null>(null)
  useEffect(() => {
    if (live) {
      setWanderer(live)
    }
  }, [live])

  const [attempt, setAttempt] = useState(0)
  const [sceneDone, setSceneDone] = useState(false)
  const [showResult, setShowResult] = useState(false)
  const teamReady = !team.isLoading && (team.data?.team.length ?? 0) >= 1
  // Tant que le joueur n'a pas lancé, il place son équipe face au monstre.
  const [started, setStarted] = useState(false)
  const fight = useFightWanderer(attempt, teamReady && started)
  const result = fight.data ?? null
  // Stable : `useWanderer` rafraîchit la page chaque seconde, et la scène
  // relance son minuteur à chaque nouvelle identité de `onComplete`.
  const handleSceneDone = useCallback(() => setSceneDone(true), [])

  useEffect(() => {
    if (sceneDone && result) {
      const t = setTimeout(() => setShowResult(true), 300)
      return () => clearTimeout(t)
    }
  }, [sceneDone, result])

  // Le lot est crédité dès la victoire : on rafraîchit les soldes à
  // l'ouverture du résultat, pas plus tôt, pour ne rien dévoiler pendant
  // le combat.
  const won = showResult && Boolean(result?.won)
  useEffect(() => {
    if (!won) {
      return
    }
    qc.invalidateQueries({ queryKey: ['campaign', 'wanderer'] })
    qc.invalidateQueries({ queryKey: ['tokens', 'balance'] })
    qc.invalidateQueries({ queryKey: ['collection'] })
    void useAuthStore.getState().fetchMe()
  }, [won, qc])

  // « Réessayer » ramène au placement : la nouvelle tentative ne part
  // qu'au prochain « Lancer le combat ».
  const handleRetry = () => {
    setShowResult(false)
    setSceneDone(false)
    setStarted(false)
    setAttempt((a) => a + 1)
  }

  // « Récupérer », la défaite et l'erreur passent par ici : une
  // victoire gardée pour un rechargement n'a plus lieu d'être rejouée.
  const handleBack = () => {
    clearWandererReplay()
    navigate({ to: '/campaign' })
  }

  return (
    <PageShell>
      <div className="flex items-center justify-between">
        <Link
          to="/campaign"
          className="inline-flex items-center gap-1.5 font-display text-base font-bold text-text-light/60 transition-colors hover:text-text"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('combat:teamLabel.campaign')}
        </Link>
      </div>

      {team.isLoading && (
        <ArcadeCard className="text-center">
          <p className="text-text-light">{t('combat:battle.loading')}</p>
        </ArcadeCard>
      )}

      {!team.isLoading && !teamReady && <NoTeamNotice />}

      {teamReady && !result && !fight.isError && (
        <BattlePrep
          path="/campaign/wanderer/prep"
          teamKey={CAMPAIGN_TEAM_KEY}
          modeLabel={t('combat:teamLabel.campaign')}
          blocked={started ? t('combat:battle.inProgress') : null}
          onStart={() => setStarted(true)}
          onBack={handleBack}
        />
      )}

      {/* `key` remonte la scène à chaque tentative, depuis le premier coup. */}
      {teamReady && result && !fight.isError && (
        <GridBattle
          key={attempt}
          board={result.board}
          teamA={result.teamA}
          teamB={result.teamB}
          log={result.log}
          durationMs={result.durationMs}
          onComplete={handleSceneDone}
        />
      )}

      {/* Monstre reparti ou déjà battu : le serveur répond 404. */}
      <Popup
        open={teamReady && fight.isError}
        onOpenChange={(open) => {
          if (!open) {
            handleBack()
          }
        }}
      >
        <PopupContent size="default" className="p-8 text-center">
          <Dialog.Title className="sr-only">
            {t('errors:generic.fallbackTitle')}
          </Dialog.Title>
          <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-rose-500" />
          <p className="font-display text-lg font-bold text-rose-500">
            {isApiError(fight.error)
              ? fight.error.title
              : t('errors:generic.fallbackTitle')}
          </p>
          <p className="mt-1.5 text-sm text-text-light">
            {isApiError(fight.error)
              ? fight.error.message
              : String(fight.error)}
          </p>
          <Button onClick={handleBack} className="mt-5">
            {t('combat:battle.backToCampaign')}
          </Button>
        </PopupContent>
      </Popup>

      {result && showResult && !fight.isError && (
        <WandererResult
          result={result}
          wanderer={wanderer}
          onRetry={handleRetry}
          onBack={handleBack}
        />
      )}
    </PageShell>
  )
}

/**
 * Combat du défi de la semaine : gratuit, rejouable. Comme le monstre errant
 * mais sans reprise depuis `sessionStorage` : les capsules sont versées au
 * combat et le résultat ne fait que les montrer.
 */
function WeeklyChallengeBattlePage() {
  const { t } = useTranslation(['combat', 'errors'])
  const navigate = useNavigate()
  const qc = useQueryClient()
  const team = useCombatTeam(CAMPAIGN_TEAM_KEY)
  const [attempt, setAttempt] = useState(0)
  const [sceneDone, setSceneDone] = useState(false)
  const [showResult, setShowResult] = useState(false)
  const teamReady = !team.isLoading && (team.data?.team.length ?? 0) >= 1
  const [started, setStarted] = useState(false)
  const fight = useFightWeeklyChallenge(attempt, teamReady && started)
  const result = fight.data ?? null
  const handleSceneDone = useCallback(() => setSceneDone(true), [])

  useEffect(() => {
    if (sceneDone && result) {
      const t = setTimeout(() => setShowResult(true), 300)
      return () => clearTimeout(t)
    }
  }, [sceneDone, result])

  // Les capsules sont créditées à la victoire : soldes et encart du défi se
  // rafraîchissent à l'ouverture du résultat, pas pendant le combat.
  const rewarded = showResult && Boolean(result?.reward)
  useEffect(() => {
    if (!rewarded) {
      return
    }
    qc.invalidateQueries({ queryKey: ['campaign', 'weekly-challenge'] })
    qc.invalidateQueries({ queryKey: ['capsules'] })
    void useAuthStore.getState().fetchMe()
  }, [rewarded, qc])

  // « Réessayer » ramène au placement : la nouvelle tentative ne part
  // qu'au prochain « Lancer le combat ».
  const handleRetry = () => {
    setShowResult(false)
    setSceneDone(false)
    setStarted(false)
    setAttempt((a) => a + 1)
  }
  const handleBack = () => navigate({ to: '/campaign' })

  return (
    <PageShell>
      <div className="flex items-center justify-between">
        <Link
          to="/campaign"
          className="inline-flex items-center gap-1.5 font-display text-base font-bold text-text-light/60 transition-colors hover:text-text"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('combat:teamLabel.campaign')}
        </Link>
      </div>

      {team.isLoading && (
        <ArcadeCard className="text-center">
          <p className="text-text-light">{t('combat:battle.loading')}</p>
        </ArcadeCard>
      )}

      {!team.isLoading && !teamReady && <NoTeamNotice />}

      {teamReady && !result && !fight.isError && (
        <BattlePrep
          path="/campaign/weekly-challenge/prep"
          teamKey={CAMPAIGN_TEAM_KEY}
          modeLabel={t('combat:teamLabel.campaign')}
          blocked={started ? t('combat:battle.inProgress') : null}
          onStart={() => setStarted(true)}
          onBack={handleBack}
        />
      )}

      {teamReady && result && !fight.isError && (
        <GridBattle
          key={attempt}
          board={result.board}
          teamA={result.teamA}
          teamB={result.teamB}
          log={result.log}
          durationMs={result.durationMs}
          onComplete={handleSceneDone}
        />
      )}

      <Popup
        open={teamReady && fight.isError}
        onOpenChange={(open) => {
          if (!open) {
            handleBack()
          }
        }}
      >
        <PopupContent size="default" className="p-8 text-center">
          <Dialog.Title className="sr-only">
            {t('errors:generic.fallbackTitle')}
          </Dialog.Title>
          <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-rose-500" />
          <p className="font-display text-lg font-bold text-rose-500">
            {isApiError(fight.error)
              ? fight.error.title
              : t('errors:generic.fallbackTitle')}
          </p>
          <p className="mt-1.5 text-sm text-text-light">
            {isApiError(fight.error)
              ? fight.error.message
              : String(fight.error)}
          </p>
          <Button onClick={handleBack} className="mt-5">
            {t('combat:battle.backToCampaign')}
          </Button>
        </PopupContent>
      </Popup>

      {result && showResult && !fight.isError && (
        <WeeklyChallengeResult
          result={result}
          onRetry={handleRetry}
          onBack={handleBack}
        />
      )}
    </PageShell>
  )
}

function BattleResultOverlay({
  result,
  stageInfo,
  resultSeen,
  showResult,
  setShowResult,
  canReplay,
  battleCost,
  onReplay,
  onRetry,
  onBack,
  onNextFloor,
}: {
  result: BattleResult
  stageInfo: { label: string; chapterTitle: string } | null
  resultSeen: boolean
  showResult: boolean
  setShowResult: (open: boolean) => void
  canReplay: boolean
  battleCost: number | undefined
  onReplay: () => void
  onRetry: () => void
  onBack: () => void
  onNextFloor: () => void
}) {
  const { t } = useTranslation('combat')
  // The dock is only a fallback for a *dismissed* result: it needs the popup to
  // have opened at least once (resultSeen), so it never flashes during the
  // fight or in the gap before the popup slides in.
  const dockVisible = resultSeen && !showResult
  // A battle that neither side won within the turn limit ends on a TIMEOUT log
  // entry (server-side it counts as a loss: energy spent, no clear). Surface it
  // as its own "Match nul" state so the player knows they nearly made it rather
  // than being wiped out.
  const isTimeout =
    !result.won && result.log.some((entry) => entry.type === 'TIMEOUT')
  return (
    <>
      <Popup open={showResult} onOpenChange={setShowResult}>
        <PopupContent
          size="lg"
          className="border-0 bg-[#fbf8f3] p-0 shadow-[0_30px_80px_-12px_rgba(0,0,0,0.4)]"
        >
          <Dialog.Title className="sr-only">
            {result.won
              ? t('combat:battle.result.victory')
              : isTimeout
                ? t('combat:battle.result.draw')
                : t('combat:battle.result.defeat')}
          </Dialog.Title>
          {result.won ? (
            <VictoryPanel
              result={result}
              stageInfo={stageInfo}
              canReplay={canReplay}
              onReplay={onReplay}
              onNextFloor={onNextFloor}
            />
          ) : (
            <DefeatPanel
              canReplay={canReplay}
              battleCost={battleCost}
              timeout={isTimeout}
              onRetry={onRetry}
              onBack={onBack}
            />
          )}
        </PopupContent>
      </Popup>

      {/* Once the result popup is dismissed, a floating bar (same pattern as the
          campaign TeamDock) keeps a way back: reopen the result or leave for the
          campaign. The spacer reserves in-flow height so the fixed bar doesn't
          cover the bottom of the scene / its action buttons. */}
      {dockVisible && (
        <>
          <div aria-hidden className="h-28" />
          <ResultDock
            won={result.won}
            timeout={isTimeout}
            onReview={() => setShowResult(true)}
            onBack={onBack}
          />
        </>
      )}
    </>
  )
}

function ResultDock({
  won,
  timeout = false,
  onReview,
  onBack,
}: {
  won: boolean
  timeout?: boolean
  onReview: () => void
  onBack: () => void
}) {
  const { t } = useTranslation('combat')
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-4 pt-3">
      <div className="pointer-events-auto mx-auto flex max-w-3xl items-center gap-4 rounded-[20px] bg-[#1b1726] px-4 py-3 pl-5 text-white shadow-[0_18px_44px_-16px_rgba(27,23,38,0.5)]">
        <div className="flex items-center gap-3">
          {won ? (
            <Trophy className="h-5 w-5 text-amber-400" />
          ) : timeout ? (
            <Hourglass className="h-5 w-5 text-indigo-300" />
          ) : (
            <Skull className="h-5 w-5 text-rose-400" />
          )}
          <div className="font-display text-base font-extrabold text-white">
            {won
              ? t('combat:battle.result.victory')
              : timeout
                ? t('combat:battle.result.draw')
                : t('combat:battle.result.defeat')}
          </div>
        </div>

        <div className="ml-auto flex gap-2">
          <Button
            variant="secondary"
            onClick={onReview}
            className="gap-2 border-white/0 bg-white text-[#1b1726] hover:bg-white/90 hover:text-[#1b1726]"
          >
            <Eye className="h-4 w-4" />
            <span className="hidden sm:inline">
              {t('combat:battle.reviewResult')}
            </span>
          </Button>
          <Button onClick={onBack} className="gap-2">
            {t('combat:teamLabel.campaign')}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}

function NoTeamNotice() {
  const { t } = useTranslation('combat')
  return (
    <ArcadeCard className="text-center">
      <Swords className="mx-auto mb-2 h-10 w-10 text-text-light/40" />
      <p className="font-display text-lg font-bold text-text">
        {t('combat:battle.noTeam.title')}
      </p>
      <p className="mt-2 text-sm text-text-light">
        {t('combat:battle.noTeam.description')}
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Link to="/campaign" search={{ editor: true }}>
          <Button>
            <Swords className="mr-2 h-4 w-4" />
            {t('combat:battle.noTeam.configureTeam')}
          </Button>
        </Link>
        <Link to="/play">
          <Button variant="outline">{t('combat:battle.noTeam.doAPull')}</Button>
        </Link>
        <Link to="/campaign">
          <Button variant="outline">
            {t('combat:battle.noTeam.backToCampaign')}
          </Button>
        </Link>
      </div>
    </ArcadeCard>
  )
}

function VictoryPanel({
  result,
  stageInfo,
  canReplay,
  onReplay,
  onNextFloor,
}: {
  result: BattleResult
  stageInfo: { label: string; chapterTitle: string } | null
  canReplay: boolean
  onReplay: () => void
  onNextFloor: () => void
}) {
  const { t } = useTranslation('combat')
  const rewards = result.rewards
  return (
    <ResultPanel halo>
      <ResultBadge
        className={RESULT_BADGE_WIN}
        icon={<Trophy className="h-8 w-8" />}
      />
      <h2 className="mt-4 font-display text-3xl font-bold text-text">
        {t('combat:battle.victoryTitle')}
      </h2>
      {stageInfo && (
        <p className="mt-1 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-text-light/70">
          {t('combat:battle.stageSubtitle', {
            label: stageInfo.label,
            chapter: stageInfo.chapterTitle,
          })}
        </p>
      )}
      {rewards?.isFirstClear && (
        <p className="mt-1 font-mono text-xs font-bold uppercase tracking-widest text-amber-600">
          {t('combat:battle.firstClear')}
        </p>
      )}

      {rewards && (
        <div className="mt-6 flex w-full justify-center">
          <div className="w-1/2">
            <RewardTile
              icon={<Coins className="h-5 w-5" />}
              label={t('combat:battle.rewards.gold')}
              value={rewards.gold}
              tone="#f59e0b"
            />
          </div>
        </div>
      )}

      {/* Poussière et pièce en tuiles compactes, puis la carte en dessous. */}
      <LootGrid>
        {rewards && rewards.dust > 0 && <DustLootTile amount={rewards.dust} />}
        {rewards && rewards.energy > 0 && (
          <EnergyLootTile amount={rewards.energy} />
        )}
        {rewards?.equipmentDrop && (
          <EquipmentDropReward drop={rewards.equipmentDrop} />
        )}
      </LootGrid>
      <DropRail>
        {rewards?.cardDrop && <CardDropReward drop={rewards.cardDrop} />}
      </DropRail>

      {rewards && <XpBar rewards={rewards} />}

      <div className="mt-6 flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-center">
        <Button
          variant="outline"
          onClick={onReplay}
          disabled={!canReplay}
          className="gap-2"
        >
          <RotateCcw className="h-4 w-4" />
          {t('combat:battle.replay')}
        </Button>
        <Button onClick={onNextFloor} className="gap-2">
          {t('combat:battle.nextFloor')}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
      {!canReplay && (
        <p className="mt-2 font-mono text-[11px] font-bold uppercase tracking-widest text-text-light/70">
          {t('combat:battle.notEnoughCombatPoints')}
        </p>
      )}
    </ResultPanel>
  )
}

function DefeatPanel({
  canReplay,
  battleCost = 1,
  timeout = false,
  onRetry,
  onBack,
}: {
  canReplay: boolean
  battleCost?: number
  timeout?: boolean
  onRetry: () => void
  onBack: () => void
}) {
  const { t } = useTranslation('combat')
  return (
    <ResultPanel>
      <ResultBadge
        className={timeout ? RESULT_BADGE_TIMEOUT : RESULT_BADGE_LOSS}
        icon={
          timeout ? (
            <Hourglass className="h-8 w-8" />
          ) : (
            <Skull className="h-8 w-8" />
          )
        }
      />
      <h2 className="mt-4 font-display text-3xl font-bold text-text">
        {timeout
          ? t('combat:battle.result.draw')
          : t('combat:battle.result.defeat')}
      </h2>
      <p className="mt-2 max-w-sm text-sm text-text-light">
        {timeout
          ? t('combat:battle.defeat.timeoutDescription')
          : t('combat:battle.defeat.lossDescription')}
      </p>

      <div className="mt-6 flex w-full flex-col gap-2.5">
        <Link to="/campaign" search={{ editor: true }} className="w-full">
          <Button
            variant="outline"
            className="h-auto w-full justify-start gap-3 whitespace-normal bg-white px-4 py-4 text-left"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="flex flex-col items-start gap-0.5">
              <span className="font-display text-sm font-bold">
                {t('combat:battle.defeat.reviewTeam')}
              </span>
              <span className="text-xs text-text-light">
                {t('combat:battle.defeat.reviewTeamHint')}
              </span>
            </span>
            <ChevronRight className="ml-auto h-5 w-5 shrink-0 text-text-light/40" />
          </Button>
        </Link>
        <Link to="/collection" className="w-full">
          <Button
            variant="outline"
            className="h-auto w-full justify-start gap-3 whitespace-normal bg-white px-4 py-4 text-left"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
              <TrendingUp className="h-4 w-4" />
            </span>
            <span className="flex flex-col items-start gap-0.5">
              <span className="font-display text-sm font-bold">
                {t('combat:battle.defeat.upgradeCards')}
              </span>
              <span className="text-xs text-text-light">
                {t('combat:battle.defeat.upgradeCardsHint')}
              </span>
            </span>
            <ChevronRight className="ml-auto h-5 w-5 shrink-0 text-text-light/40" />
          </Button>
        </Link>
      </div>

      <div className="mt-6 flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-center">
        <Button variant="outline" onClick={onBack}>
          {t('combat:battle.defeat.back')}
        </Button>
        <Button onClick={onRetry} disabled={!canReplay} className="gap-2">
          <RotateCcw className="h-4 w-4" />
          {t('combat:battle.defeat.retry')}
          <span className="ml-1 inline-flex items-center gap-0.5 rounded-full bg-black/15 px-2 py-0.5 font-mono text-[12px] font-bold tabular-nums">
            <Zap className="h-3 w-3" />
            {battleCost}
          </span>
        </Button>
      </div>
      {!canReplay && (
        <p className="mt-2 font-mono text-[11px] font-bold uppercase tracking-widest text-text-light/70">
          {t('combat:battle.notEnoughCombatPoints')}
        </p>
      )}
    </ResultPanel>
  )
}

// XP progression bar — current XP (violet) + gain from this battle (orange).
function XpBar({
  rewards,
}: {
  rewards: {
    xp: number
    xpBefore: number
    levelBefore: number
  }
}) {
  const { t } = useTranslation('combat')
  const locale = currentLocale()
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()
  const xpBefore = rewards.xpBefore
  const xpAfter = xpBefore + rewards.xp
  const level = rewards.levelBefore
  const xpAtLevelStart = xpForLevel(level, economy.xp)
  const xpAtLevelEnd = xpForLevel(level + 1, economy.xp)
  const xpInLevel = xpAtLevelEnd - xpAtLevelStart
  const pctBefore = Math.max(
    0,
    Math.min(100, ((xpBefore - xpAtLevelStart) / xpInLevel) * 100),
  )
  const pctAfter = Math.max(
    pctBefore,
    Math.min(100, ((xpAfter - xpAtLevelStart) / xpInLevel) * 100),
  )

  return (
    <div className="mt-4 w-full rounded-2xl border border-border bg-white p-3">
      <div className="mb-1.5 flex items-baseline justify-between font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-text-light/70">
        <span>{t('combat:battle.levelLabel', { level })}</span>
        <span className="tabular-nums">
          {formatNumber(xpAfter, locale)} / {formatNumber(xpAtLevelEnd, locale)}{' '}
          XP
        </span>
      </div>
      <div className="relative h-2 w-full overflow-hidden rounded-full bg-[rgba(27,23,38,0.08)]">
        {/* Gain from this battle (orange) — rendered FIRST so the violet "current"
            fill can sit on top and hide the ~4% overlap on the left. The overlap
            makes the joint feel like the orange grows from *under* the violet
            instead of butting flush against it. */}
        <div
          className="absolute inset-y-0 rounded-r-full bg-gradient-to-r from-amber-400 to-orange-500 animate-[battleXpGrow_0.6s_ease_forwards]"
          style={{
            left: `${Math.max(0, pctBefore - 4)}%`,
            width: `${pctAfter - Math.max(0, pctBefore - 4)}%`,
            transformOrigin: 'left center',
          }}
        />
        {/* Current XP (violet) — sits on top of the orange overlap. */}
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-violet-500 to-purple-500"
          style={{ width: `${pctBefore}%` }}
        />
      </div>
      <p className="mt-1 text-right font-mono text-[11px] font-bold tabular-nums text-emerald-600">
        +{formatNumber(rewards.xp, locale)} XP
      </p>
    </div>
  )
}
