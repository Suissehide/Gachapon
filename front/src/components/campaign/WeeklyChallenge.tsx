import { useNavigate } from '@tanstack/react-router'
import {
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
import {
  formatWandererCountdown,
  useWeeklyChallenge,
} from '../../queries/useCampaign.ts'
import { BattlePrepModal, RewardPill } from '../battle/BattlePrepModal.tsx'
import {
  RESULT_BADGE_LOSS,
  RESULT_BADGE_WIN,
  ResultBadge,
  ResultPanel,
} from '../battle/resultKit.tsx'
import { Button } from '../ui/button.tsx'
import { Popup, PopupContent } from '../ui/popup.tsx'
import { ChestBurst, ChestRewardTile } from '../ui/rewardChest.tsx'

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
 * Le défi de la semaine sur la page campagne : son bouton, puis la fenêtre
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
      <WeeklyChallengeButton
        challenge={challenge}
        onOpen={() => setOpen(true)}
      />
      <WeeklyChallengeModal
        challenge={challenge}
        open={open}
        onOpenChange={setOpen}
        team={team}
      />
    </div>
  )
}

/** Le défi sur la carte du monde : un bouton, le détail est dans sa fenêtre. */
function WeeklyChallengeButton({
  challenge,
  onOpen,
}: {
  challenge: WeeklyChallengeView
  onOpen: () => void
}) {
  const { t } = useTranslation('weeklyChallenge')
  return (
    <Button
      variant="violet"
      onClick={onOpen}
      aria-label={[
        t('card.ariaLabel', { stage: challenge.stageLabel }),
        challenge.cleared && t('card.cleared'),
      ]
        .filter(Boolean)
        .join(', ')}
      className="h-11 gap-2 rounded-2xl px-3.5 shadow-lg"
    >
      {challenge.cleared ? (
        <Check className="h-4 w-4" />
      ) : (
        <Dices className="h-4 w-4" />
      )}
      <span className="hidden sm:inline">{t('eyebrow')}</span>
      <span className="font-mono text-[11px] font-bold tabular-nums opacity-85">
        {useTimeLeft(challenge.endsAt)}
      </span>
    </Button>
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
