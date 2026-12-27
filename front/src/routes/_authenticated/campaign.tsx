import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Coins, Layers, Shield, Sparkles, Star, Swords } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import * as z from 'zod/v4-mini'

import type {
  Campaign,
  CampaignStage,
  SweepResult,
} from '../../api/campaign.api.ts'
import type { TeamUnit } from '../../api/combat.api.ts'
import {
  BattlePrepModal,
  FarmDropPills,
  MultiRunActions,
  RewardPill,
} from '../../components/battle/BattlePrepModal.tsx'
import { ElementGuidePopup } from '../../components/battle/ElementGuidePopup.tsx'
import type { FarmScene } from '../../components/battle/FarmRush.tsx'
import { FarmResultPopup, XP_TONE } from '../../components/battle/resultKit.tsx'
import { TeamDock } from '../../components/battle/TeamDock.tsx'
import { ChapterTrail } from '../../components/campaign/ChapterTrail.tsx'
import {
  chapterMeta,
  frontierChapter,
  nextStage,
} from '../../components/campaign/chapters.ts'
import { WandererModal } from '../../components/campaign/WandererModal.tsx'
import { WeeklyChallengeSection } from '../../components/campaign/WeeklyChallenge.tsx'
import { WorldMap } from '../../components/campaign/WorldMap.tsx'
import { PageShell } from '../../components/shared/PageShell.tsx'
import { TeamEditorPopup } from '../../components/team/TeamEditorPopup.tsx'
import { Button } from '../../components/ui/button.tsx'
import { Popup, PopupContent } from '../../components/ui/popup.tsx'
import {
  CAMPAIGN_TEAM_KEY,
  CAMPAIGN_TEAM_LABEL,
} from '../../constants/combatTeam.constant.ts'
import { useLevelUpCelebration } from '../../hooks/useLevelUpCelebration.ts'
import { currentLocale } from '../../i18n/index.ts'
import { formatPct } from '../../libs/utils.ts'
import {
  useCampaign,
  useSweepStage,
  useWanderer,
} from '../../queries/useCampaign.ts'
import { useCombatPoints } from '../../queries/useCombatPoints.ts'
import { useCombatTeam } from '../../queries/useCombatTeam.ts'

const campaignSearchSchema = z.object({
  editor: z.optional(z.boolean()),
  // ?prep=true auto-opens the pre-battle modal for the next playable stage
  // (used by the battle page's "Étage suivant" button after a victory).
  prep: z.optional(z.boolean()),
  // Le chapitre dont on regarde le sentier ; sans lui, la carte du monde.
  chapter: z.optional(z.int().check(z.minimum(1))),
})

export const Route = createFileRoute('/_authenticated/campaign')({
  component: CampaignPage,
  validateSearch: campaignSearchSchema,
})

function CampaignPage() {
  const { t } = useTranslation('combat')
  const navigate = useNavigate()
  const search = Route.useSearch()
  const campaign = useCampaign()
  const team = useCombatTeam(CAMPAIGN_TEAM_KEY)
  const points = useCombatPoints()
  const sweep = useSweepStage()
  const celebrateLevelUp = useLevelUpCelebration()
  const wanderer = useWanderer().data.wanderer

  const [prep, setPrep] = useState<CampaignStage | null>(null)
  const [sweepResult, setSweepResult] = useState<SweepResult | null>(null)
  // De quoi relancer le même balayage depuis la fenêtre de résultat, une fois
  // l'aperçu d'étape refermé.
  const [sweepCtx, setSweepCtx] = useState<{
    stage: CampaignStage
    runs: number
  } | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [elementsOpen, setElementsOpen] = useState(false)
  const [wandererOpen, setWandererOpen] = useState(false)
  // L'éditeur ouvert depuis un farm interrompu rouvre l'aperçu du niveau en
  // se fermant, au lieu de retomber sur la campagne nue.
  const [reopenAfterEditor, setReopenAfterEditor] = useState<
    (() => void) | null
  >(null)
  // Adversaires du combat d'où l'éditeur a été ouvert, pour l'auto-équipe.
  const [editorEnemies, setEditorEnemies] = useState<
    { element: string | null }[] | undefined
  >()

  // ?editor=true auto-opens the team editor popup (used by /combat redirect and
  // the battle page's "revoir mon équipe" link).
  useEffect(() => {
    if (search.editor) {
      setEditorOpen(true)
      navigate({ to: '/campaign', search: {}, replace: true })
    }
  }, [search.editor, navigate])

  // ?prep=true auto-opens the pre-battle modal for the next playable stage —
  // the one marked `status === 'current'`. If the campaign/chapter is fully
  // cleared there is no such stage, so we just land on the campaign normally.
  // The trail of that stage's chapter opens behind the popup.
  useEffect(() => {
    if (search.prep && campaign.data) {
      const stage = nextStage(campaign.data)
      if (stage) {
        setPrep(stage)
      }
      navigate({
        to: '/campaign',
        search: stage ? { chapter: stage.chapter } : {},
        replace: true,
      })
    }
  }, [search.prep, campaign.data, navigate])

  // Le chapitre d'où l'on vient reste au centre de la carte.
  const lastChapter = useRef<number | null>(null)
  if (search.chapter) {
    lastChapter.current = search.chapter
  }
  const goToChapter = useCallback(
    (chapter?: number) => navigate({ to: '/campaign', search: { chapter } }),
    [navigate],
  )

  if (campaign.isLoading) {
    return (
      <PageShell>
        <p className="text-text-light">{t('combat:campaign.loading')}</p>
      </PageShell>
    )
  }
  if (campaign.isError || !campaign.data) {
    return (
      <PageShell>
        <p className="text-rose-500">{t('combat:campaign.loadError')}</p>
      </PageShell>
    )
  }
  const data = campaign.data
  const chapter = data.chapters.find((c) => c.chapter === search.chapter)

  const frontier = frontierChapter(data)
  const stages = data.chapters.flatMap((c) => c.stages)

  const teamUnits = team.data?.team ?? []
  const hasTeam = teamUnits.length >= 1
  const currentPC = points.data?.combatPoints ?? 0
  const battleCost = points.data?.battleCost ?? 1
  const sweepCost = points.data?.sweepCost ?? 1
  const canBattle = currentPC >= battleCost

  const handleFight = () => {
    if (!prep) {
      return
    }
    navigate({ to: '/battle/$stageId', params: { stageId: prep.id } })
  }
  const runSweep = (ctx: { stage: CampaignStage; runs: number }) => {
    setSweepCtx(ctx)
    sweep.mutate(
      { stageId: ctx.stage.id, runs: ctx.runs },
      {
        onSuccess: (result) => {
          setSweepResult(result)
          setPrep(null)
        },
      },
    )
  }
  const handleSweep = (runs: number) => {
    if (!prep) {
      return
    }
    runSweep({ stage: prep, runs })
  }

  return (
    <div className="relative isolate h-[calc(100dvh-var(--topbar-h)-var(--tabbar-h)-var(--guest-banner-h,0px))] min-h-[480px] overflow-hidden">
      {chapter ? (
        <ChapterTrail
          chapter={chapter}
          chapterCount={data.chapters.length}
          wanderer={wanderer}
          onBack={() => goToChapter()}
          onGo={goToChapter}
          onOpenStage={setPrep}
          onOpenWanderer={() => setWandererOpen(true)}
        />
      ) : (
        <>
          <WorldMap
            chapters={data.chapters}
            currentChapter={frontier}
            focusChapter={lastChapter.current ?? frontier}
            wanderer={wanderer}
            onPick={goToChapter}
            onOpenWanderer={() => setWandererOpen(true)}
          />
          <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-start justify-between gap-2 sm:inset-x-5 sm:top-5">
            <div className="rounded-2xl bg-card px-4 py-2 shadow-lg sm:px-5 sm:py-3">
              <h1 className="font-display text-lg leading-tight font-extrabold text-text sm:text-2xl">
                {t('combat:teamLabel.campaign')}
              </h1>
              <p className="font-mono text-[11px] font-bold text-text-light">
                {t('combat:campaign.map.levels', {
                  done: stages.filter((s) => s.status === 'cleared').length,
                  total: stages.length,
                })}
              </p>
            </div>
            <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
              <WeeklyChallengeSection team={teamUnits} />
              <Button
                variant="outline"
                onClick={() => setElementsOpen(true)}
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
        </>
      )}

      {/* Élements & priorité de ciblage */}
      <ElementGuidePopup open={elementsOpen} onOpenChange={setElementsOpen} />

      {/* Monstre errant — phase avant-combat ; le combat et le butin vivent
          sur l'écran de combat (search: { wanderer: true }). */}
      <WandererModal
        wanderer={wanderer}
        open={wandererOpen}
        onOpenChange={setWandererOpen}
        team={teamUnits}
      />

      {/* Persistent team dock */}
      <TeamDock
        team={teamUnits}
        onEdit={() => setEditorOpen(true)}
        modeLabel={CAMPAIGN_TEAM_LABEL}
        floating
      />

      {/* Team editor popup — mirrors the mockup's TeamEditor modal. When it was
          opened from the prep modal, closing it reopens that prep modal. */}
      <TeamEditorPopup
        open={editorOpen}
        onOpenChange={(v) => {
          setEditorOpen(v)
          if (!v) {
            setEditorEnemies(undefined)
          }
          if (!v && reopenAfterEditor) {
            reopenAfterEditor()
            setReopenAfterEditor(null)
          }
        }}
        teamKey={CAMPAIGN_TEAM_KEY}
        modeLabel={CAMPAIGN_TEAM_LABEL}
        enemies={editorEnemies}
      />

      {/* Prep modal */}
      {prep && (
        <Popup
          open
          onOpenChange={(v) => {
            if (!v) {
              setPrep(null)
            }
          }}
        >
          <PopupContent
            size="lg"
            className="flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden bg-[#fbf8f3] shadow-[0_40px_90px_-30px_rgba(0,0,0,0.6)]"
          >
            <Dialog.Title className="sr-only">
              {t('combat:campaign.prepTitle')}
            </Dialog.Title>
            <PrepModal
              stage={prep}
              chapter={prep.chapter}
              team={teamUnits}
              currentPC={currentPC}
              battleCost={battleCost}
              sweepCost={sweepCost}
              canBattle={canBattle}
              hasTeam={hasTeam}
              sweepPending={sweep.isPending}
              onFight={handleFight}
              onSweep={handleSweep}
              onClose={() => setPrep(null)}
            />
          </PopupContent>
        </Popup>
      )}

      {/* Fin de combat multiple — même fenêtre que les tours. */}
      {sweepResult && (
        <FarmResultPopup
          result={sweepResult}
          place={sweepCtx?.stage.label}
          scene={farmScene(data, sweepCtx?.stage, teamUnits)}
          onReveal={() =>
            celebrateLevelUp({ ...sweepResult, xp: sweepResult.totalXp })
          }
          replay={
            sweepCtx
              ? {
                  onReplay: () => runSweep(sweepCtx),
                  disabled: currentPC < sweepResult.energySpent,
                  pending: sweep.isPending,
                }
              : undefined
          }
          defeat={
            sweepCtx
              ? {
                  team: teamUnits,
                  recommendedPower: sweepCtx.stage.recommendedPower,
                  // L'éditeur rouvre l'aperçu de l'étape en se fermant.
                  onEditTeam: () => {
                    const stage = sweepCtx.stage
                    setSweepResult(null)
                    setReopenAfterEditor(() => () => setPrep(stage))
                    setEditorEnemies(stage.enemies)
                    setEditorOpen(true)
                  },
                }
              : undefined
          }
          onClose={() => setSweepResult(null)}
        />
      )}
    </div>
  )
}

/** Ce que l'animation d'un farm montre de l'étape : son décor et ses combattants. */
function farmScene(
  campaign: Campaign,
  stage: CampaignStage | undefined,
  team: TeamUnit[],
): FarmScene | undefined {
  if (!stage) {
    return undefined
  }
  const { chapter, isBoss, enemies } = stage
  const theme = campaign.chapters.find((c) => c.chapter === chapter)?.theme
  return { theme, isBoss, enemies, team }
}

// ── Prep modal ──────────────────────────────────────────────────────────────

// Ce qu'annonce la fenêtre : le butin fixe du premier passage, ou les
// montants du farm avec son lot unique.
function stageLoot(rp: CampaignStage['rewardPreview'], isCleared: boolean) {
  return isCleared
    ? { loot: rp.farm, farmDrop: rp.farmDrop }
    : { loot: rp.firstClear, farmDrop: null }
}

function PrepModal({
  stage,
  chapter,
  team,
  currentPC,
  battleCost,
  sweepCost,
  canBattle,
  hasTeam,
  sweepPending,
  onFight,
  onSweep,
  onClose,
}: {
  stage: CampaignStage
  chapter: number
  team: TeamUnit[]
  currentPC: number
  battleCost: number
  sweepCost: number
  canBattle: boolean
  hasTeam: boolean
  sweepPending: boolean
  onFight: () => void
  onSweep: (runs: number) => void
  onClose: () => void
}) {
  const { t } = useTranslation('combat')
  const locale = currentLocale()
  const meta = chapterMeta(chapter)
  const isBoss = stage.isBoss
  const rp = stage.rewardPreview
  const isCleared = stage.status === 'cleared'
  const { loot, farmDrop } = stageLoot(rp, isCleared)
  const fightLabel =
    currentPC < battleCost
      ? t('combat:battlePrep.reason.energyInsufficient')
      : t('combat:campaign.fight')
  // `formatPct` garde deux décimales sous 1 % : une chance à 0,005 s'affiche
  // « 0,5 » au lieu d'être masquée par un arrondi à 0.
  const fmtPct = (frac: number) => formatPct(frac * 100, locale)
  const cardPct = rp.farmCardChance * 100

  return (
    <BattlePrepModal
      eyebrow={
        <>
          {isBoss
            ? t('combat:campaign.bossPrepEyebrow')
            : t('combat:campaign.prepEyebrow')}{' '}
          · {t('combat:campaign.stageLabel', { label: stage.label })}
          {isBoss ? ` · ${meta.title}` : ''}
        </>
      }
      enemies={stage.enemies}
      isBoss={isBoss}
      boardId={stage.boardId}
      recommendedPower={stage.recommendedPower}
      team={team}
      currentPC={currentPC}
      energyCost={isCleared ? sweepCost : battleCost}
      rewards={
        <>
          <div className="mb-3 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-text-light/60">
            <Sparkles className="h-3 w-3 text-amber-600" />
            {t('combat:campaign.rewardsLabel')}
          </div>
          <div className="flex flex-wrap gap-2">
            <RewardPill
              color="#f59e0b"
              label={t('combat:campaign.goldLabel', { amount: loot.gold })}
              icon={Coins}
            />
            {!farmDrop && (
              <RewardPill
                color="#38bdf8"
                label={t('combat:campaign.dustLabel', { amount: loot.dust })}
                icon={Sparkles}
              />
            )}
            <RewardPill
              color={XP_TONE}
              label={t('combat:campaign.xpLabel', { amount: loot.xp })}
              icon={Star}
            />
            {cardPct > 0 && (
              <RewardPill
                color="#10b981"
                label={t('combat:campaign.cardDropChance', {
                  pct: fmtPct(rp.farmCardChance),
                })}
                icon={Layers}
              />
            )}
            {!isCleared && rp.guaranteedEquipment && (
              <RewardPill
                color="#ec4899"
                label={t('combat:campaign.guaranteedEquipment')}
                icon={Shield}
              />
            )}
            {!isCleared && rp.guaranteedCard && (
              <RewardPill
                color="#10b981"
                label={t('combat:campaign.guaranteedCard')}
                icon={Layers}
              />
            )}
          </div>
          <FarmDropPills drop={farmDrop} />
        </>
      }
      extraActions={
        isCleared ? (
          <MultiRunActions
            sweepCost={sweepCost}
            currentPC={currentPC}
            hasTeam={hasTeam}
            pending={sweepPending}
            onRun={onSweep}
          />
        ) : undefined
      }
      fightLabel={isCleared ? t('combat:battlePrep.replayFight') : fightLabel}
      canFight={canBattle}
      onFight={isCleared && !canBattle ? undefined : onFight}
      onClose={onClose}
    />
  )
}

// Enemy card in the prep modal — same visual language as ally cards
// (TcgCardFace, no name band, power pill at the bottom). Portrait comes from the
// stage's enemy appearances (MinIO); falls back to the placeholder when null.
// A rose rarity tone distinguishes them from allies.
