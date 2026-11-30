import { createFileRoute, useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Layers,
  Lock,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Swords,
  Zap,
} from 'lucide-react'
import { Dialog } from 'radix-ui'
import type { CSSProperties } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod/v4'

import type {
  Campaign,
  CampaignChapter,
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
import { BoardTag } from '../../components/battle/BoardTag.tsx'
import { ElementGuidePopup } from '../../components/battle/ElementGuidePopup.tsx'
import { FarmResultPopup, XP_TONE } from '../../components/battle/resultKit.tsx'
import { TeamDock } from '../../components/battle/TeamDock.tsx'
import { WandererLevelCard } from '../../components/campaign/WandererLevelCard.tsx'
import { WandererModal } from '../../components/campaign/WandererModal.tsx'
import { AuroraGrid } from '../../components/shared/decorations/AuroraGrid'
import { InfoButton } from '../../components/shared/InfoButton.tsx'
import { PageHeader } from '../../components/shared/PageHeader.tsx'
import { PageShell } from '../../components/shared/PageShell.tsx'
import { TeamEditorPopup } from '../../components/team/TeamEditorPopup.tsx'
import { buttonVariants } from '../../components/ui/button.tsx'
import { Popup, PopupContent } from '../../components/ui/popup.tsx'
import {
  CAMPAIGN_TEAM_KEY,
  CAMPAIGN_TEAM_LABEL,
} from '../../constants/combatTeam.constant.ts'
import { useLevelUpCelebration } from '../../hooks/useLevelUpCelebration.ts'
import i18n, { currentLocale } from '../../i18n/index.ts'
import { formatPct } from '../../libs/utils.ts'
import {
  useCampaign,
  useSweepStage,
  useWanderer,
} from '../../queries/useCampaign.ts'
import { useCombatPoints } from '../../queries/useCombatPoints.ts'
import { useCombatTeam } from '../../queries/useCombatTeam.ts'

const campaignSearchSchema = z.object({
  editor: z.boolean().optional(),
  // ?prep=true auto-opens the pre-battle modal for the next playable stage
  // (used by the battle page's "Étage suivant" button after a victory).
  prep: z.boolean().optional(),
})

export const Route = createFileRoute('/_authenticated/campaign')({
  component: CampaignPage,
  validateSearch: campaignSearchSchema,
})

// Per-chapter theme (hue + title). Fallback for chapters beyond the known list
// keeps a deterministic hue derived from the chapter number so themes stay
// stable across sessions. Titles come from the shared
// `combat:campaign.chapterTitles.<n>` i18n keys, also read by
// battle.$stageId.tsx's chapterTitle() — a single source keeps both screens'
// chapter lists in sync.
const CHAPTER_HUES = [
  35, 150, 320, 200, 280, 12, 195, 235, 110, 50, 170, 215, 260, 300, 355,
]

function chapterMeta(n: number): { title: string; hue: number } {
  const key = `combat:campaign.chapterTitles.${n}`
  // `i18n.t(key) === key` est un garde-fou inatteignable : une clé manquante
  // revient SANS le préfixe de namespace, jamais telle qu'écrite ici.
  // `i18n.exists()` comprend le préfixe et teste la vraie présence.
  const title = i18n.exists(key)
    ? i18n.t(key)
    : i18n.t('combat:campaign.chapterFallback', { n })
  return { title, hue: CHAPTER_HUES[n - 1] ?? (n * 47) % 360 }
}

// The "frontier" chapter is the one holding the player's next playable stage
// (status === 'current'), or null once every stage is cleared. Once a chapter's
// boss is cleared the frontier moves to the freshly-unlocked first stage of the
// next chapter — even though the backend's `highestChapter` only advances after
// that stage is actually beaten. Using `highestChapter` for the "Actuel" marker
// would lag a chapter behind after a boss clear, or falsely flag a 100%-cleared
// final chapter (no next chapter) as current — hence null in that case.
function frontierChapter(data: Campaign): number | null {
  const withCurrent = data.chapters.find((c) =>
    c.stages.some((s) => s.status === 'current'),
  )
  return withCurrent?.chapter ?? null
}

function _fmt(n: number): string {
  return n.toLocaleString('fr-FR')
}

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

  const [activeChapter, setActiveChapter] = useState<number | null>(null)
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
  // When the team editor is opened from a prep modal (stage or wandering
  // monster) we remember how to reopen it, so closing the editor
  // (Valider/Annuler) returns there instead of the bare campaign.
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
  // Also snaps the active chapter to that stage's chapter so the panel behind
  // the popup matches.
  useEffect(() => {
    if (search.prep && campaign.data) {
      const nextStage = campaign.data.chapters
        .flatMap((c) => c.stages)
        .find((s) => s.status === 'current')
      if (nextStage) {
        setActiveChapter(frontierChapter(campaign.data))
        setPrep(nextStage)
      }
      navigate({ to: '/campaign', search: {}, replace: true })
    }
  }, [search.prep, campaign.data, navigate])

  // Initialise the active chapter to the frontier (the chapter with the next
  // playable stage) once the campaign response lands — not `highestChapter`,
  // which lags a chapter behind once a boss is cleared.
  useEffect(() => {
    if (activeChapter == null && campaign.data) {
      // Land on the frontier chapter; once everything is cleared there is no
      // frontier, so fall back to the furthest-reached chapter.
      setActiveChapter(
        frontierChapter(campaign.data) ?? campaign.data.highestChapter,
      )
    }
  }, [activeChapter, campaign.data])

  if (campaign.isLoading || activeChapter == null) {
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
  const chapter = data.chapters.find((c) => c.chapter === activeChapter)

  const teamUnits = team.data?.team ?? []
  const hasTeam = teamUnits.length >= 1
  const currentPC = points.data?.combatPoints ?? 0
  const battleCost = points.data?.battleCost ?? 1
  const sweepCost = points.data?.sweepCost ?? 1
  const canBattle = currentPC >= battleCost && hasTeam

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
          // Pas d'animation à attendre : la fenêtre de balayage s'ouvre avec
          // la réponse, la célébration de niveau peut partir tout de suite.
          celebrateLevelUp({ ...result, xp: result.totalXp })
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
    <div
      className="relative min-h-[calc(100vh-var(--topbar-h))]"
      style={{ background: '#fbf8f3', color: '#1b1726' }}
    >
      {/* Fond partagé « Arcade clair » (halos + grille) — cf. /collection */}
      <AuroraGrid />

      <div className="relative z-10 mx-auto max-w-5xl px-4 pt-8">
        {/* Header */}
        <PageHeader
          breadcrumbs={[
            { label: 'Gachapon', to: '/play' },
            { label: t('combat:teamLabel.campaign') },
          ]}
          title={t('combat:teamLabel.campaign')}
          subtitle={t('combat:campaign.subtitle')}
          right={
            <InfoButton
              icon={Swords}
              onClick={() => setElementsOpen(true)}
              title={t('combat:campaign.understandElements')}
            >
              {t('combat:elementGuide.title')}
            </InfoButton>
          }
        />

        {/* Chapter strip */}
        <div className="mt-7">
          <ChapterStrip
            chapters={data.chapters}
            currentChapter={frontierChapter(data)}
            activeChapter={activeChapter}
            wandererChapter={wanderer?.chapter ?? null}
            onPick={setActiveChapter}
          />
        </div>

        {/* Chapter panel */}
        {chapter && (
          <div className="mt-5 rounded-3xl border border-[rgba(27,23,38,0.06)] bg-white p-5 shadow-[0_2px_0_rgba(27,23,38,0.03),0_20px_44px_-26px_rgba(27,23,38,0.16)] sm:p-7">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3">
              {chapter.stages.map((stage) =>
                wanderer?.stageId === stage.id ? (
                  <WandererLevelCard
                    key={stage.id}
                    wanderer={wanderer}
                    onOpen={() => setWandererOpen(true)}
                  />
                ) : (
                  <LevelCard
                    key={stage.id}
                    stage={stage}
                    onOpen={() => setPrep(stage)}
                    battleCost={battleCost}
                  />
                ),
              )}
            </div>
          </div>
        )}
      </div>

      {/* Élements & priorité de ciblage */}
      <ElementGuidePopup open={elementsOpen} onOpenChange={setElementsOpen} />

      {/* Monstre errant — phase avant-combat ; le combat et le butin vivent
          sur l'écran de combat (search: { wanderer: true }). */}
      <WandererModal
        wanderer={wanderer}
        open={wandererOpen}
        onOpenChange={setWandererOpen}
        team={teamUnits}
        onEditTeam={() => {
          setReopenAfterEditor(() => () => setWandererOpen(true))
          setEditorEnemies(wanderer ? [wanderer] : undefined)
          setEditorOpen(true)
        }}
      />

      {/* Persistent team dock */}
      <TeamDock
        team={teamUnits}
        onEdit={() => setEditorOpen(true)}
        modeLabel={CAMPAIGN_TEAM_LABEL}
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
              chapter={activeChapter}
              team={teamUnits}
              currentPC={currentPC}
              battleCost={battleCost}
              sweepCost={sweepCost}
              canBattle={canBattle}
              hasTeam={hasTeam}
              sweepPending={sweep.isPending}
              onFight={handleFight}
              onSweep={handleSweep}
              onEditTeam={() => {
                setReopenAfterEditor(() => () => setPrep(prep))
                setEditorEnemies(prep.enemies)
                setEditorOpen(true)
              }}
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
                  // Même parcours que « Modifier » dans l'aperçu : l'éditeur
                  // rouvre l'aperçu de l'étape en se fermant.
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

// ── Chapter strip ────────────────────────────────────────────────────────────

function ChapterStrip({
  chapters,
  currentChapter,
  activeChapter,
  wandererChapter,
  onPick,
}: {
  chapters: CampaignChapter[]
  currentChapter: number | null
  activeChapter: number
  wandererChapter: number | null
  onPick: (n: number) => void
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ left: false, right: false })

  const update = useCallback(() => {
    const el = scrollRef.current
    if (!el) {
      return
    }
    const max = el.scrollWidth - el.clientWidth
    setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft < max - 4 })
  }, [])

  useEffect(() => {
    update()
    const el = scrollRef.current
    if (!el) {
      return
    }
    el.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      el.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [update])

  // Auto-center the active chapter tab.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) {
      return
    }
    const tab = el.querySelector<HTMLElement>(`[data-ch="${activeChapter}"]`)
    if (!tab) {
      return
    }
    const target = tab.offsetLeft - (el.clientWidth - tab.clientWidth) / 2
    el.scrollTo({ left: Math.max(0, target), behavior: 'smooth' })
  }, [activeChapter])

  const nudge = (dir: -1 | 1) => {
    const el = scrollRef.current
    if (!el) {
      return
    }
    el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: 'smooth' })
  }

  // Fade mask only applied on the side where content is actually clipped.
  // At scrollLeft=0 the left edge stays crisp; same for the right when the
  // list has been scrolled to the end (or when there's nothing to scroll).
  const leftStop = edges.left ? '24px' : '0'
  const rightStop = edges.right ? 'calc(100% - 24px)' : '100%'
  const maskImage = `linear-gradient(90deg, transparent 0, #000 ${leftStop}, #000 ${rightStop}, transparent 100%)`

  return (
    <div className="relative flex items-center">
      <StripArrow
        direction="left"
        onClick={() => nudge(-1)}
        hidden={!edges.left}
      />
      <div
        ref={scrollRef}
        className="flex w-full snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-0.5 py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ maskImage, WebkitMaskImage: maskImage }}
      >
        {chapters.map((ch) => (
          <ChapterTab
            key={ch.chapter}
            chapter={ch}
            active={ch.chapter === activeChapter}
            isCurrent={ch.chapter === currentChapter}
            hasWanderer={ch.chapter === wandererChapter}
            onClick={() => onPick(ch.chapter)}
          />
        ))}
      </div>
      <StripArrow
        direction="right"
        onClick={() => nudge(1)}
        hidden={!edges.right}
      />
    </div>
  )
}

function StripArrow({
  direction,
  onClick,
  hidden,
}: {
  direction: 'left' | 'right'
  onClick: () => void
  hidden: boolean
}) {
  const { t } = useTranslation('combat')
  const marginClass = direction === 'left' ? '-mr-3.5' : '-ml-3.5'
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={
        direction === 'left'
          ? t('combat:campaign.prevChapters')
          : t('combat:campaign.nextChapters')
      }
      className={`z-[2] flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[rgba(27,23,38,0.12)] bg-white text-text-light/70 shadow-[0_6px_16px_-8px_rgba(27,23,38,0.3)] transition-all hover:scale-105 hover:bg-[#fafaf7] hover:text-text ${marginClass} ${
        hidden ? 'pointer-events-none opacity-0' : ''
      }`}
    >
      {direction === 'left' ? (
        <ChevronLeft className="h-4 w-4" />
      ) : (
        <ChevronRight className="h-4 w-4" />
      )}
    </button>
  )
}

function ChapterTab({
  chapter,
  active,
  isCurrent,
  hasWanderer,
  onClick,
}: {
  chapter: CampaignChapter
  active: boolean
  isCurrent: boolean
  hasWanderer: boolean
  onClick: () => void
}) {
  const { t } = useTranslation('combat')
  const meta = chapterMeta(chapter.chapter)
  const cleared = chapter.stages.filter((s) => s.status === 'cleared').length
  const total = chapter.stages.length
  const isLocked = chapter.stages.every((s) => s.status === 'locked')

  const style: CSSProperties = {
    ['--hue' as string]: String(meta.hue),
  }

  return (
    <button
      type="button"
      data-ch={chapter.chapter}
      onClick={onClick}
      style={style}
      className={`relative flex w-[232px] shrink-0 cursor-pointer snap-start items-center gap-3.5 rounded-[18px] border-[1.5px] px-4 py-4 text-left shadow-[0_2px_8px_rgba(27,23,38,0.04)] transition-all hover:-translate-y-0.5 ${
        active
          ? 'border-[hsl(var(--hue),70%,55%)] bg-white shadow-[0_10px_28px_-12px_hsl(var(--hue)_70%_50%_/_0.5)]'
          : isCurrent
            ? 'border-amber-300 bg-white'
            : 'border-[rgba(27,23,38,0.08)] bg-white'
      } ${isLocked ? 'opacity-60' : ''}`}
    >
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-display text-lg font-extrabold text-white ${
          isLocked ? 'bg-[#cbc6bd] shadow-none' : ''
        }`}
        style={{
          background: isLocked
            ? undefined
            : `linear-gradient(135deg, hsl(${meta.hue}, 75%, 58%), hsl(${meta.hue + 25}, 70%, 50%))`,
          boxShadow: isLocked
            ? undefined
            : `0 4px 12px hsl(${meta.hue}, 70%, 50%, 0.35)`,
        }}
      >
        {chapter.chapter}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-display text-[15px] font-bold leading-tight text-text">
          {meta.title}
        </span>
        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-text-light/60">
          {isLocked ? t('combat:campaign.locked') : `${cleared}/${total}`}
        </span>
      </span>
      {isLocked && <Lock className="h-3.5 w-3.5 shrink-0 text-text-light/50" />}
      {isCurrent && !isLocked && (
        <span className="absolute right-3 top-3 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-[3px] ring-emerald-500/25" />
      )}
      {/* Point du monstre errant — jamais sur l'onglet déjà actif, que le
          joueur a sous les yeux. Coin opposé au point « Actuel » pour ne
          jamais les superposer. */}
      {hasWanderer && !active && (
        <span className="absolute left-3 top-3 h-2.5 w-2.5 rounded-full bg-currency-energy ring-[3px] ring-card" />
      )}
    </button>
  )
}

// ── Level card ──────────────────────────────────────────────────────────────

function levelStateClass(stage: CampaignStage): string {
  if (stage.status === 'locked') {
    return 'border-dashed border-[rgba(27,23,38,0.12)] bg-[#f4f1ec] opacity-75 cursor-not-allowed'
  }
  if (stage.status === 'current') {
    return 'border-amber-300 bg-gradient-to-br from-[#fffaf0] to-white shadow-[0_2px_0_rgba(245,158,11,0.1),0_16px_32px_-18px_rgba(245,158,11,0.35)] cursor-pointer hover:-translate-y-0.5'
  }
  if (stage.isBoss) {
    return 'border-amber-400 bg-gradient-to-br from-[#fff7ed] to-white cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-16px_rgba(245,158,11,0.35)]'
  }
  return 'border-[rgba(27,23,38,0.08)] bg-[#fafaf7] cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-16px_rgba(27,23,38,0.22)]'
}

function LevelMark({ stage }: { stage: CampaignStage }) {
  if (stage.status === 'locked') {
    return (
      <span className="text-text-light/40">
        <Lock className="h-4 w-4" />
      </span>
    )
  }
  if (stage.isBoss) {
    return (
      <span className="text-amber-500">
        <Crown className="h-4 w-4" />
      </span>
    )
  }
  if (stage.status === 'current') {
    return (
      <span className="text-amber-500">
        <Star className="h-4 w-4 fill-current" />
      </span>
    )
  }
  return (
    <span className="text-emerald-600">
      <Check className="h-4 w-4" />
    </span>
  )
}

function LevelCard({
  stage,
  onOpen,
  battleCost,
}: {
  stage: CampaignStage
  onOpen: () => void
  battleCost: number
}) {
  const { t } = useTranslation('combat')
  const isLocked = stage.status === 'locked'
  const isCleared = stage.status === 'cleared'
  const isCurrent = stage.status === 'current'
  const isBoss = stage.isBoss

  const base =
    'group relative rounded-2xl border-[1.5px] p-4 transition-all min-h-[92px]'

  return (
    <button
      type="button"
      onClick={() => {
        if (!isLocked) {
          onOpen()
        }
      }}
      disabled={isLocked}
      className={`${base} ${levelStateClass(stage)} text-left`}
    >
      <div className="flex items-center gap-2.5">
        <LevelMark stage={stage} />
        <span
          className={`font-display text-[17px] font-extrabold ${
            isLocked ? 'text-text-light/50' : 'text-text'
          }`}
        >
          {stage.label}
          {isBoss ? ` · ${t('combat:campaign.bossLabel')}` : ''}
        </span>
        {!isLocked && <BoardTag boardId={stage.boardId} />}
        {isCurrent && (
          <span className="ml-auto rounded-full border border-sky-200 bg-sky-100 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-sky-700">
            {t('combat:campaign.current')}
          </span>
        )}
        {isLocked && (
          <span className="ml-auto rounded-full border border-[rgba(27,23,38,0.08)] bg-[rgba(27,23,38,0.05)] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-text-light/50">
            {t('combat:campaign.lockedShort')}
          </span>
        )}
      </div>

      {isBoss && !isLocked && (
        <div className="mt-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-amber-700">
          {t('combat:campaign.bossVs')}
        </div>
      )}

      {isCurrent && (
        <span
          className={buttonVariants({
            size: 'lg',
            className: 'mt-3.5 w-full gap-2',
          })}
        >
          <Swords className="h-4 w-4" />
          {t('combat:campaign.fight')}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      )}

      {!isLocked && !isCurrent && (
        <div className="mt-3 flex items-center gap-3.5 font-mono text-[11px] text-text-light/60">
          <span className="inline-flex items-center gap-1">
            <Zap className="h-3 w-3 text-violet-500" />
            {battleCost}
          </span>
        </div>
      )}

      {isCleared && (
        <span
          className="pointer-events-none absolute right-3.5 top-3.5 inline-flex translate-y-[-3px] items-center gap-1.5 rounded-full bg-[#1b1726] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-white opacity-0 transition-all group-hover:translate-y-0 group-hover:opacity-100"
          aria-hidden
        >
          <RotateCcw className="h-3 w-3" />
          {t('combat:battle.replay')}
        </span>
      )}
    </button>
  )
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
  onEditTeam,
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
  onEditTeam: () => void
  onClose: () => void
}) {
  const { t } = useTranslation('combat')
  const locale = currentLocale()
  const meta = chapterMeta(chapter)
  const isBoss = stage.isBoss
  const rp = stage.rewardPreview
  const isCleared = stage.status === 'cleared'
  const { loot, farmDrop } = stageLoot(rp, isCleared)
  // Le libellé dit POURQUOI c'est bloqué : une équipe vide prime sur
  // l'énergie, sinon on annoncerait « énergie insuffisante » à tort.
  const fightLabel = team.length
    ? currentPC < battleCost
      ? t('combat:battlePrep.reason.energyInsufficient')
      : t('combat:campaign.fight')
    : t('combat:battlePrep.reason.teamRequired')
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
      fightLabel={isCleared ? undefined : fightLabel}
      canFight={isCleared ? undefined : canBattle}
      onFight={isCleared ? undefined : onFight}
      onEditTeam={onEditTeam}
      onClose={onClose}
    />
  )
}

// Enemy card in the prep modal — same visual language as ally cards
// (TcgCardFace, no name band, power pill at the bottom). Portrait comes from the
// stage's enemy appearances (MinIO); falls back to the placeholder when null.
// A rose rarity tone distinguishes them from allies.
