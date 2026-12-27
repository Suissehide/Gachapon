import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import type { TFunction } from 'i18next'
import {
  ArrowLeft,
  ArrowRight,
  Coins,
  Skull,
  Sparkles,
  Star,
  Swords,
  Ticket,
  Trophy,
} from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { RaidAttackResult, RaidView } from '../../../api/raid.api.ts'
import {
  BattlePrepModal,
  RewardPill,
} from '../../../components/battle/BattlePrepModal.tsx'
import { BattlePrep } from '../../../components/battle/grid/BattlePrep.tsx'
import { GridBattle } from '../../../components/battle/grid/GridBattle.tsx'
import {
  RESULT_BADGE_TIMEOUT,
  RESULT_BADGE_WIN,
  ResultBadge,
  ResultPanel,
  RewardTile,
  XP_TONE,
} from '../../../components/battle/resultKit.tsx'
import { TeamDock } from '../../../components/battle/TeamDock.tsx'
import { GuestLockedPanel } from '../../../components/guest/GuestLockedPanel.tsx'
import { PageHeader } from '../../../components/shared/PageHeader.tsx'
import { PageShell } from '../../../components/shared/PageShell.tsx'
import { formatHpPct } from '../../../components/team/GradedHpBar.tsx'
import { TeamEditorPopup } from '../../../components/team/TeamEditorPopup.tsx'
import { Button } from '../../../components/ui/button.tsx'
import { Popup, PopupContent } from '../../../components/ui/popup.tsx'
import { ELEMENT_LABELS } from '../../../constants/card.constant.ts'
import {
  RAID_TEAM_KEY,
  RAID_TEAM_LABEL,
} from '../../../constants/combatTeam.constant.ts'
import { currentLocale } from '../../../i18n/index.ts'
import { isApiError } from '../../../libs/httpErrorHandler.ts'
import { RARITY_LABEL_FR } from '../../../libs/rarity.ts'
import { formatNumber } from '../../../libs/utils.ts'
import { useCombatTeam } from '../../../queries/useCombatTeam.ts'
import { useRaid, useRaidAttack } from '../../../queries/useRaid.ts'
import { useTeam } from '../../../queries/useTeams.ts'
import { useIsGuest } from '../../../stores/auth.store.ts'

export const Route = createFileRoute('/_authenticated/team/$id_/raid')({
  component: RaidAttackPage,
})

/** Le libellé dit toujours POURQUOI c'est bloqué, comme en campagne et en tour. */
function getFightLabel(
  hasTeam: boolean,
  killed: boolean,
  claimable: boolean,
  remaining: number,
  t: TFunction<'team'>,
): string {
  if (!hasTeam) {
    return t('raidPage.fightLabelTeamRequired')
  }
  if (killed) {
    return claimable
      ? t('raidPage.fightLabelClaim')
      : t('raidPage.fightLabelDefeated')
  }
  if (remaining === 0) {
    return t('raidPage.fightLabelNoAttacksToday')
  }
  return t('raidPage.fightLabelAttack')
}

/**
 * Écran plein-page tant que le raid n'est pas chargé, ou message convivial
 * si le joueur n'a pas (ou plus) accès à cette équipe — renvoie `null` une
 * fois les données prêtes pour laisser la page normale s'afficher.
 */
function RaidGate({
  raid,
  id,
}: {
  raid: ReturnType<typeof useRaid>
  id: string
}) {
  const { t } = useTranslation('team')
  if (raid.isPending) {
    return (
      <div className="flex min-h-[calc(100vh-var(--topbar-h)-var(--tabbar-h))] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }
  if (raid.isError || !raid.data) {
    return (
      <div className="flex min-h-[calc(100vh-var(--topbar-h)-var(--tabbar-h))] flex-col items-center justify-center gap-3 text-center">
        <p className="text-text-light">
          {isApiError(raid.error)
            ? raid.error.message
            : t('raidPage.loadError')}
        </p>
        <Link
          to="/team/$id"
          params={{ id }}
          className="text-sm text-primary underline"
        >
          {t('raidPage.backToTeam')}
        </Link>
      </div>
    )
  }
  return null
}

function RaidAttackPage() {
  const isGuest = useIsGuest()
  return isGuest ? (
    <PageShell>
      <GuestLockedPanel feature="raid" />
    </PageShell>
  ) : (
    <RaidAttackPageContent />
  )
}

/**
 * Boss mort : encore une attaque pour qui n'a jamais frappé ce raid, afin de
 * toucher les paliers (règle serveur, voir raid.domain#attack).
 */
function attackState(view: RaidView) {
  const killed = view.killedAt != null
  return {
    killed,
    claimable: killed && view.me.attacks === 0,
    remaining: view.me.attacksRemainingToday,
  }
}

/** Une équipe prête, une attaque restante, et un boss debout ou un lot à réclamer. */
function canAttackRaid(hasTeam: boolean, view: RaidView): boolean {
  const { killed, claimable, remaining } = attackState(view)
  return hasTeam && remaining > 0 && (!killed || claimable)
}

/** Pourquoi le placement ne peut pas lancer l'attaque, ou `null` s'il le peut. */
function placementBlock(
  pending: boolean,
  canAttack: boolean,
  fightLabel: string,
  inProgress: string,
): string | null {
  if (pending) {
    return inProgress
  }
  return canAttack ? null : fightLabel
}

function RaidAttackPageContent() {
  const { t } = useTranslation('team')
  const { id } = Route.useParams()
  const navigate = useNavigate()
  const { data: team } = useTeam(id)
  const raid = useRaid(id)
  const combatTeam = useCombatTeam(RAID_TEAM_KEY)
  const attack = useRaidAttack(id)

  const [prepOpen, setPrepOpen] = useState(true)
  const [editorOpen, setEditorOpen] = useState(false)
  // Phase de placement sur le plateau, entre la fenêtre et l'attaque.
  const [placing, setPlacing] = useState(false)
  const [result, setResult] = useState<RaidAttackResult | null>(null)
  const [sceneDone, setSceneDone] = useState(false)
  const inBattle = result !== null && !sceneDone

  // Fermer la boîte de préparation (Échap, croix, « Retour ») quitte vers la
  // page d'équipe.
  const closePrep = () => {
    setPrepOpen(false)
    navigate({ to: '/team/$id', params: { id } })
  }

  if (raid.isPending || raid.isError || !raid.data) {
    return <RaidGate raid={raid} id={id} />
  }

  const hasTeam = (combatTeam.data?.team.length ?? 0) > 0
  const { killed, claimable, remaining } = attackState(raid.data)
  const canAttack = !attack.isPending && canAttackRaid(hasTeam, raid.data)

  const handleAttack = () => {
    attack.mutate(undefined, {
      onSuccess: (res) => {
        setPlacing(false)
        setSceneDone(false)
        setResult(res)
      },
      onError: () => {
        setPlacing(false)
        setPrepOpen(true)
      },
    })
  }

  const closeResult = (again: boolean) => {
    setResult(null)
    setSceneDone(false)
    if (again) {
      setPrepOpen(true)
    } else {
      navigate({ to: '/team/$id', params: { id } })
    }
  }

  const fightLabel = getFightLabel(hasTeam, killed, claimable, remaining, t)

  return (
    <PageShell>
      <PageHeader
        breadcrumbs={[
          { label: t('page.breadcrumbHome'), to: '/play' },
          { label: t('page.breadcrumbTeams'), to: '/team' },
          {
            label: team?.name ?? t('raidPage.breadcrumbTeamFallback'),
            to: '/team/$id',
            params: { id },
          },
          { label: t('raidPage.breadcrumbRaid') },
        ]}
        title={
          raid.data
            ? t('raidPage.pageTitle', { bossName: raid.data.boss.name })
            : t('raidPage.pageTitleFallback')
        }
        subtitle={t('raidPage.subtitle')}
        right={
          <Button asChild variant="outline" className="gap-2">
            <Link to="/team/$id" params={{ id }}>
              <ArrowLeft className="h-4 w-4" />
              {t('raidPage.backToTeam')}
            </Link>
          </Button>
        }
      />

      {inBattle ? (
        <GridBattle
          board={result.board}
          teamA={result.teamA}
          teamB={result.teamB}
          log={result.log}
          durationMs={result.durationMs}
          // Une barre pour 5 % de la vie du boss : ×20 à pleine vie.
          bossHp={{ before: result.hpBefore, segment: result.maxHp / 20 }}
          onComplete={() => setSceneDone(true)}
        />
      ) : placing ? (
        <BattlePrep
          path={`/teams/${id}/raid/prep`}
          teamKey={RAID_TEAM_KEY}
          modeLabel={RAID_TEAM_LABEL}
          blocked={placementBlock(
            attack.isPending,
            canAttack,
            fightLabel,
            t('combat:battle.inProgress'),
          )}
          onStart={handleAttack}
          onBack={() => {
            setPlacing(false)
            setPrepOpen(true)
          }}
        />
      ) : (
        <TeamDock
          team={combatTeam.data?.team ?? []}
          onEdit={() => setEditorOpen(true)}
          modeLabel={RAID_TEAM_LABEL}
        />
      )}

      {raid.data && !inBattle && !result && !placing && (
        <Popup
          open={prepOpen}
          onOpenChange={(open) => (open ? setPrepOpen(true) : closePrep())}
        >
          <PopupContent size="lg">
            <BattlePrepModal
              eyebrow={t('raidPage.prepEyebrow', {
                element: ELEMENT_LABELS[raid.data.boss.element],
                count: remaining,
              })}
              enemies={[
                {
                  id: 'B0',
                  imageUrl: raid.data.boss.imageUrl,
                  power: raid.data.boss.power,
                  element: raid.data.boss.element,
                },
              ]}
              isBoss
              team={combatTeam.data?.team ?? []}
              currentPC={0}
              energyCost={0}
              hideEnergy
              rewards={<RaidRewardPreview raid={raid.data} />}
              fightLabel={fightLabel}
              canFight={canAttack}
              onFight={() => {
                setPrepOpen(false)
                setPlacing(true)
              }}
              onClose={closePrep}
            />
          </PopupContent>
        </Popup>
      )}

      <TeamEditorPopup
        open={editorOpen}
        onOpenChange={(open) => {
          setEditorOpen(open)
          if (!open) {
            setPrepOpen(true)
          }
        }}
        teamKey={RAID_TEAM_KEY}
        modeLabel={RAID_TEAM_LABEL}
        enemies={raid.data ? [raid.data.boss] : undefined}
      />

      <RaidResultPopup
        result={sceneDone ? result : null}
        onClose={closeResult}
      />
    </PageShell>
  )
}

/** Les attaques sont gratuites : pas d'énergie affichée, seulement les paliers restants. */
function RaidRewardPreview({ raid }: { raid: RaidView }) {
  const { t } = useTranslation('team')
  const next = raid.tiers.find((tier) => !tier.reached)
  return (
    <>
      <div className="mb-3 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-text-light/60">
        <Sparkles className="h-3 w-3 text-amber-600" />
        {t('raidPage.nextTier')}
      </div>
      {next ? (
        <div className="flex flex-wrap gap-2">
          <RewardPill
            color="#ef4444"
            label={t('raidPage.rewardHpPct', { pct: next.pct })}
            icon={Skull}
          />
          <RewardPill
            color="#10b981"
            label={t('raidPage.rewardTokens', { count: next.reward.tokens })}
            icon={Ticket}
          />
          <RewardPill
            color="#f59e0b"
            label={t('raidPage.rewardGold', { count: next.reward.gold })}
            icon={Coins}
          />
          <RewardPill
            color="#38bdf8"
            label={t('raidPage.rewardDust', { count: next.reward.dust })}
            icon={Sparkles}
          />
          {next.reward.cardRarity && (
            <RewardPill
              color="#ec4899"
              label={t('raidPage.rewardCard', {
                rarity:
                  RARITY_LABEL_FR[next.reward.cardRarity] ??
                  next.reward.cardRarity,
              })}
              icon={Trophy}
            />
          )}
        </div>
      ) : (
        <p className="text-sm text-text-light">
          {t('raidPage.allTiersReached')}
        </p>
      )}
    </>
  )
}

/** Titre du résultat : kill, coup sur un boss déjà mort (lots de rattrapage), ou dégâts. */
function resultTitle(result: RaidAttackResult, t: TFunction<'team'>): string {
  if (result.killed) {
    return t('raidPage.bossDefeatedExclaim')
  }
  if (result.hpBefore === 0) {
    return t('raidPage.rewardsClaimed')
  }
  return t('raidPage.damageDealt', {
    count: formatNumber(result.damage, currentLocale()),
  })
}

function RaidResultPopup({
  result,
  onClose,
}: {
  result: RaidAttackResult | null
  onClose: (again: boolean) => void
}) {
  const { t } = useTranslation('team')
  if (!result) {
    return null
  }
  const locale = currentLocale()
  return (
    <Popup open onOpenChange={(v) => !v && onClose(false)}>
      <PopupContent
        size="lg"
        className="border-0 bg-[#fbf8f3] p-0 shadow-[0_30px_80px_-12px_rgba(0,0,0,0.4)]"
      >
        <Dialog.Title className="sr-only">
          {t('raidPage.resultTitle')}
        </Dialog.Title>
        <ResultPanel halo={result.killed}>
          <ResultBadge
            className={result.killed ? RESULT_BADGE_WIN : RESULT_BADGE_TIMEOUT}
            icon={
              result.killed ? (
                <Trophy className="h-8 w-8" />
              ) : (
                <Swords className="h-8 w-8" />
              )
            }
          />
          <h2 className="mt-4 font-display text-3xl font-bold text-text">
            {resultTitle(result, t)}
          </h2>

          <div className="mt-5 w-full">
            <div className="mb-1 flex justify-between font-mono text-xs text-text-light">
              <span>{formatHpPct(result.hpBefore, result.maxHp, locale)}</span>
              <span>{formatHpPct(result.hpAfter, result.maxHp, locale)}</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full border border-border bg-background">
              <div
                className="h-full rounded-full bg-gradient-to-r from-red-500 to-amber-500 transition-[width] duration-1000"
                style={{ width: `${(result.hpAfter / result.maxHp) * 100}%` }}
              />
            </div>
          </div>

          <div className="mt-6 w-full">
            <div className="mb-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-text-light/60">
              {t('raidPage.attackReward')}
            </div>
            <div className="grid w-full grid-cols-2 gap-2.5">
              <RewardTile
                icon={<Coins className="h-5 w-5" />}
                label={t('raidPage.coins')}
                value={result.attackReward.gold}
                tone="#f59e0b"
              />
              <RewardTile
                icon={<Sparkles className="h-5 w-5" />}
                label={t('raidPage.dust')}
                value={result.attackReward.dust}
                tone="#38bdf8"
              />
            </div>
          </div>

          {result.newTiers.length > 0 && (
            <div className="mt-6 w-full">
              <div className="mb-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-text-light/60">
                {t('raidPage.tiersCrossed', { count: result.newTiers.length })}
              </div>
              {result.newTiers.map((tier) => (
                <div key={tier.pct} className="mb-2 flex w-full flex-col gap-2">
                  <div
                    className={`grid w-full gap-2.5 ${
                      tier.reward.xp > 0 ? 'grid-cols-4' : 'grid-cols-3'
                    }`}
                  >
                    <RewardTile
                      icon={<Ticket className="h-5 w-5" />}
                      label={t('raidPage.tierRewardTokens', {
                        pct: tier.pct,
                      })}
                      value={tier.reward.tokens}
                      tone="#10b981"
                    />
                    <RewardTile
                      icon={<Coins className="h-5 w-5" />}
                      label={t('raidPage.coins')}
                      value={tier.reward.gold}
                      tone="#f59e0b"
                    />
                    <RewardTile
                      icon={<Sparkles className="h-5 w-5" />}
                      label={t('raidPage.dust')}
                      value={tier.reward.dust}
                      tone="#38bdf8"
                    />
                    {tier.reward.xp > 0 && (
                      <RewardTile
                        icon={<Star className="h-5 w-5" />}
                        label={t('raidPage.xp')}
                        value={tier.reward.xp}
                        tone={XP_TONE}
                      />
                    )}
                  </div>
                  {tier.reward.cardRarity && (
                    <RewardPill
                      color="#ec4899"
                      label={t('raidPage.rewardCard', {
                        rarity:
                          RARITY_LABEL_FR[tier.reward.cardRarity] ??
                          tier.reward.cardRarity,
                      })}
                      icon={Trophy}
                    />
                  )}
                </div>
              ))}
              <p className="text-xs text-text-light">
                {t('raidPage.claimHint')}
              </p>
            </div>
          )}

          <div className="mt-6 flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-center">
            <Button
              variant="outline"
              onClick={() => onClose(false)}
              className="gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              {t('raidPage.backToTeam')}
            </Button>
            {!result.killed && result.attacksRemainingToday > 0 && (
              <Button onClick={() => onClose(true)} className="gap-2">
                {t('raidPage.attackAgain', {
                  count: result.attacksRemainingToday,
                })}
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </ResultPanel>
      </PopupContent>
    </Popup>
  )
}
