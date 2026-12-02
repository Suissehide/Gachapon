import { useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  Check,
  Clock,
  Dices,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Trophy,
} from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type {
  WeeklyChallengeBattleResult,
  WeeklyChallengeView,
} from '../../api/campaign.api.ts'
import type { TeamUnit } from '../../api/combat.api.ts'
import { TOAST_SEVERITY } from '../../constants/ui.constant.ts'
import { useToast } from '../../hooks/useToast.ts'
import { cn } from '../../libs/utils.ts'
import {
  formatWandererCountdown,
  useWeeklyChallenge,
} from '../../queries/useCampaign.ts'
import { BattlePrepModal, RewardPill } from '../battle/BattlePrepModal.tsx'
import { BoardTag } from '../battle/BoardTag.tsx'
import {
  RESULT_BADGE_LOSS,
  RESULT_BADGE_WIN,
  ResultBadge,
  ResultPanel,
} from '../battle/resultKit.tsx'
import { Button, buttonVariants } from '../ui/button.tsx'
import { Popup, PopupContent } from '../ui/popup.tsx'
import { ChestBurst, ChestRewardTile } from '../ui/rewardChest.tsx'
import { Tooltip } from '../ui/tooltip.tsx'

// Teinte de la capsule astrale (--astral) : RewardPill compose son fond en
// suffixant une opacité à un hex.
const ASTRAL_HEX = '#6366f1'
const DAY_MS = 86_400_000

function useTimeLeft(endsAt: string): string {
  const { t } = useTranslation('weeklyChallenge')
  const ms = new Date(endsAt).getTime() - Date.now()
  if (ms < DAY_MS) {
    return formatWandererCountdown(ms)
  }
  return t('daysHours', {
    days: Math.floor(ms / DAY_MS),
    hours: Math.floor((ms % DAY_MS) / 3_600_000),
  })
}

function ModifierChips({
  modifiers,
  className,
}: {
  modifiers: WeeklyChallengeView['modifiers']
  className?: string
}) {
  const { t } = useTranslation('weeklyChallenge')
  return (
    <div className={cn('flex flex-wrap gap-1.5', className)}>
      {modifiers.map((m) => (
        <Tooltip key={m} content={t(`modifiers.${m}.description`)}>
          <span className="inline-flex items-center gap-1 rounded-full border border-astral/30 bg-astral/10 px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-astral">
            <Dices className="h-3 w-3" />
            {t(`modifiers.${m}.name`)}
          </span>
        </Tooltip>
      ))}
    </div>
  )
}

function TimeLeftTag({ endsAt }: { endsAt: string }) {
  const { t } = useTranslation('weeklyChallenge')
  const time = useTimeLeft(endsAt)
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 font-mono text-[11px] font-bold tabular-nums text-text-light/70">
      <Clock className="h-3 w-3" />
      {t('endsIn', { time })}
    </span>
  )
}

/**
 * Le défi de la semaine sur la page campagne : l'encart, puis la fenêtre
 * d'avant-combat qu'il ouvre. Rien tant qu'aucun niveau n'est battu.
 */
export function WeeklyChallengeSection({
  team,
  className,
}: {
  team: TeamUnit[]
  className?: string
}) {
  const challenge = useWeeklyChallenge().data ?? null
  const [open, setOpen] = useState(false)
  if (!challenge) {
    return null
  }
  return (
    <div className={className}>
      <WeeklyChallengeCard challenge={challenge} onOpen={() => setOpen(true)} />
      <WeeklyChallengeModal
        challenge={challenge}
        open={open}
        onOpenChange={setOpen}
        team={team}
      />
    </div>
  )
}

function ClearedTag({ flawless }: { flawless: boolean }) {
  const { t } = useTranslation('weeklyChallenge')
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[12px] font-bold text-emerald-700">
      {flawless ? (
        <Shield className="h-3.5 w-3.5" />
      ) : (
        <Check className="h-3.5 w-3.5" />
      )}
      {t(flawless ? 'card.clearedFlawless' : 'card.cleared')}
    </span>
  )
}

/** Encart de la page campagne, au-dessus des chapitres ; tout est cliquable. */
function WeeklyChallengeCard({
  challenge,
  onOpen,
}: {
  challenge: WeeklyChallengeView
  onOpen: () => void
}) {
  const { t } = useTranslation(['weeklyChallenge', 'combat'])
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={t('weeklyChallenge:card.ariaLabel', {
        stage: challenge.stageLabel,
      })}
      className="group flex w-full cursor-pointer flex-col gap-3 rounded-3xl border-[1.5px] border-astral/40 bg-linear-150 from-astral/10 to-card to-70% p-4 text-left shadow-[0_14px_28px_-18px_color-mix(in_srgb,var(--astral)_60%,transparent)] transition-[transform,box-shadow] hover:-translate-y-0.5 sm:flex-row sm:items-center sm:gap-5 sm:p-5"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-astral">
            {t('weeklyChallenge:eyebrow')}
          </span>
          <TimeLeftTag endsAt={challenge.endsAt} />
          {challenge.cleared && (
            <ClearedTag flawless={challenge.cleared.flawless} />
          )}
        </div>
        <b className="font-display text-[19px] text-text">
          {t('weeklyChallenge:card.title', { stage: challenge.stageLabel })}
        </b>
        <ModifierChips modifiers={challenge.modifiers} />
        <div className="flex flex-wrap items-center gap-2">
          <RewardPill
            color={ASTRAL_HEX}
            icon={Sparkles}
            label={t('weeklyChallenge:reward.capsules', {
              count: challenge.reward.capsules,
            })}
          />
          <RewardPill
            color={ASTRAL_HEX}
            icon={Shield}
            label={t('weeklyChallenge:reward.flawlessBonus', {
              count: challenge.reward.flawlessBonus,
            })}
          />
          <BoardTag boardId={challenge.boardId} />
        </div>
      </div>
      <span
        className={buttonVariants({
          variant: 'violet',
          size: 'lg',
          className: 'w-full gap-2 sm:w-auto',
        })}
      >
        <Dices className="h-4 w-4" />
        {t('combat:campaign.fight')}
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </button>
  )
}

/**
 * Avant-combat du défi : la fenêtre d'une étape (`BattlePrepModal`), sans
 * énergie, avec les modificateurs et la récompense. Le combat vit sur
 * l'écran de combat (`search: { weekly: true }`).
 */
function WeeklyChallengeModal({
  challenge,
  open,
  onOpenChange,
  team,
}: {
  challenge: WeeklyChallengeView
  open: boolean
  onOpenChange: (open: boolean) => void
  team: TeamUnit[]
}) {
  const { t } = useTranslation(['weeklyChallenge', 'combat'])
  const navigate = useNavigate()
  const hasTeam = team.length > 0
  const notes = [
    'pre.freeNoEnergy',
    'pre.unlimitedAttempts',
    challenge.cleared ? 'pre.alreadyCleared' : 'pre.rewardOnce',
  ] as const

  return (
    <Popup open={open} onOpenChange={onOpenChange}>
      <PopupContent
        size="lg"
        className="flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden bg-[#fbf8f3] shadow-[0_40px_90px_-30px_rgba(0,0,0,0.6)]"
      >
        <Dialog.Title className="sr-only">
          {t('weeklyChallenge:eyebrow')}
        </Dialog.Title>
        <BattlePrepModal
          eyebrow={t('weeklyChallenge:eyebrowStage', {
            stage: challenge.stageLabel,
          })}
          headerAside={<TimeLeftTag endsAt={challenge.endsAt} />}
          enemies={challenge.enemies}
          boardId={challenge.boardId}
          recommendedPower={challenge.recommendedPower}
          team={team}
          currentPC={0}
          energyCost={0}
          hideEnergy
          rewards={
            <>
              <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-text-light/60">
                <Dices className="h-3 w-3 text-astral" />
                {t('weeklyChallenge:pre.modifiersLabel')}
              </div>
              <ul className="mb-3.5 space-y-1.5">
                {challenge.modifiers.map((m) => (
                  <li key={m} className="text-[13px] text-text">
                    <b className="text-astral">
                      {t(`weeklyChallenge:modifiers.${m}.name`)}
                    </b>{' '}
                    — {t(`weeklyChallenge:modifiers.${m}.description`)}
                  </li>
                ))}
              </ul>
              <div className="mb-3 flex items-center gap-1.5 border-t border-[rgba(27,23,38,0.07)] pt-3.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-text-light/60">
                <Sparkles className="h-3 w-3 text-amber-600" />
                {t('combat:campaign.rewardsLabel')}
              </div>
              <div className="flex flex-wrap gap-2">
                <RewardPill
                  color={ASTRAL_HEX}
                  icon={Sparkles}
                  label={t('weeklyChallenge:reward.capsules', {
                    count: challenge.reward.capsules,
                  })}
                />
                <RewardPill
                  color={ASTRAL_HEX}
                  icon={Shield}
                  label={t('weeklyChallenge:reward.flawlessBonus', {
                    count: challenge.reward.flawlessBonus,
                  })}
                />
              </div>
              <ul className="mt-3.5 space-y-1.5 border-t border-[rgba(27,23,38,0.07)] pt-3.5 text-[13px] text-text">
                {notes.map((key) => (
                  <li key={key} className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                    {t(`weeklyChallenge:${key}`)}
                  </li>
                ))}
              </ul>
            </>
          }
          fightLabel={
            hasTeam
              ? t('combat:campaign.fight')
              : t('combat:battlePrep.reason.teamRequired')
          }
          fightVariant="violet"
          canFight={hasTeam}
          onFight={() =>
            navigate({
              to: '/battle/$stageId',
              params: { stageId: challenge.stageId },
              search: { weekly: true },
            })
          }
          onClose={() => onOpenChange(false)}
        />
      </PopupContent>
    </Popup>
  )
}

/**
 * Fin de combat du défi. Les capsules sont déjà créditées par le serveur ;
 * le panneau les montre. Défaite : réessayer ou revenir.
 */
export function WeeklyChallengeResult({
  result,
  onRetry,
  onBack,
}: {
  result: WeeklyChallengeBattleResult
  onRetry: () => void
  onBack: () => void
}) {
  const { t } = useTranslation(['weeklyChallenge', 'combat'])
  const { toast } = useToast()
  const claim = () => {
    if (result.reward) {
      toast({ title: t('toast.claimed'), severity: TOAST_SEVERITY.SUCCESS })
    }
    onBack()
  }

  return (
    <Popup
      open
      onOpenChange={(open) => {
        if (!open) {
          claim()
        }
      }}
    >
      <PopupContent
        size="lg"
        className="border-0 bg-[#fbf8f3] p-0 shadow-[0_30px_80px_-12px_rgba(0,0,0,0.4)]"
      >
        <ResultPanel halo={result.won}>
          <ResultBadge
            className={result.won ? RESULT_BADGE_WIN : RESULT_BADGE_LOSS}
            icon={
              result.won ? (
                <Trophy className="h-8 w-8" />
              ) : (
                <Skull className="h-8 w-8" />
              )
            }
          />
          <Dialog.Title className="mt-4 font-display text-3xl font-bold text-text">
            {t(result.won ? 'result.winTitle' : 'result.loseTitle')}
          </Dialog.Title>
          {result.won && result.flawless && (
            <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[13px] font-bold text-emerald-700">
              <Shield className="h-3.5 w-3.5" />
              {t('result.flawless')}
            </span>
          )}
          {result.won && result.reward && (
            <ChestBurst className="mt-5 py-4">
              <ChestRewardTile
                icon={Sparkles}
                amount={result.reward.capsules}
                label={t('reward.astral')}
                toneClass="border-astral/30 bg-astral/10 text-astral"
                className="w-[170px]"
              />
            </ChestBurst>
          )}
          {result.won && !result.reward && (
            <p className="mt-2 max-w-sm text-sm text-text-light">
              {t('result.alreadyRewarded')}
            </p>
          )}
          {!result.won && (
            <p className="mt-2 max-w-sm text-sm text-text-light">
              {t('result.loseBody')}
            </p>
          )}
          <div className="relative mt-6 flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-center">
            {result.won ? (
              <Button variant="violet" size="lg" onClick={claim}>
                {result.reward
                  ? t('result.claim')
                  : t('combat:battle.backToCampaign')}
              </Button>
            ) : (
              <>
                <Button variant="outline" onClick={onBack}>
                  {t('combat:battle.defeat.back')}
                </Button>
                <Button variant="violet" onClick={onRetry} className="gap-2">
                  <RotateCcw className="h-4 w-4" />
                  {t('combat:battle.defeat.retry')}
                </Button>
              </>
            )}
          </div>
        </ResultPanel>
      </PopupContent>
    </Popup>
  )
}
