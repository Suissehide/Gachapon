import type { LucideIcon } from 'lucide-react'
import { Settings, Shield, Sparkles, Swords, Zap } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import type { FarmDropPreview } from '../../api/campaign.api.ts'
import type { TeamUnit } from '../../api/combat.api.ts'
import type { CardElement } from '../../constants/card.constant.ts'
import { currentLocale } from '../../i18n/index.ts'
import { formatNumber, formatPct } from '../../libs/utils.ts'
import { computePower } from '../../utils/cardStats.ts'
import { TcgCardFace } from '../shared/tcg-card/TcgCardFace.tsx'
import { Button, type ButtonProps } from '../ui/button.tsx'
import { PopupBody, PopupFooter, PopupHeader } from '../ui/popup.tsx'
import { BoardTag } from './BoardTag.tsx'
import { MiniCard } from './MiniCard.tsx'

function fmt(n: number): string {
  return formatNumber(n, currentLocale())
}

export type PrepEnemy = {
  id: string
  imageUrl: string | null
  power: number
  element: string | null
}

/**
 * Écran d'avant-combat, partagé par la campagne et les tours.
 *
 * Les deux montrent exactement la même chose — adversaires, verdict de
 * puissance, aperçu d'équipe, coût en énergie — et ne divergent que sur trois
 * points, qui sont donc des emplacements : le fil d'ariane de l'en-tête
 * (`eyebrow`), les pastilles de récompense (`rewards`, absentes en tour faute
 * d'aperçu de butin côté serveur) et les actions supplémentaires du pied de
 * page (`extraActions`, les combats multiples de campagne).
 *
 * Le bouton « Combattre » est lui-même optionnel : un niveau déjà terminé ne se
 * rejoue qu'en combat multiple, donc on omet `onFight` et le pied de page ne
 * garde que `extraActions`.
 */
export function BattlePrepModal({
  eyebrow,
  headerAside,
  enemies,
  enemiesLabel,
  isBoss = false,
  boardId,
  recommendedPower,
  team,
  currentPC,
  energyCost,
  hideEnergy = false,
  rewards,
  extraActions,
  fightLabel,
  fightVariant,
  canFight,
  onFight,
  onEditTeam,
  onClose,
}: {
  eyebrow: ReactNode
  /** Contenu à droite de l'en-tête, juste à gauche de la croix (timer du monstre errant). */
  headerAside?: ReactNode
  enemies: PrepEnemy[]
  /** Remplace « Adversaires · 1v3 » — pour un adversaire unique (monstre errant). */
  enemiesLabel?: ReactNode
  isBoss?: boolean
  /** Plateau du combat : nommé près des adversaires s'il a des obstacles. */
  boardId?: string
  recommendedPower: number
  team: TeamUnit[]
  currentPC: number
  /**
   * Coût en énergie de l'action RÉELLEMENT proposée : le combat sur un niveau
   * à franchir, le balayage sur un niveau déjà terminé — les deux n'ont pas le
   * même prix dès que l'arbre de compétences remise le balayage.
   */
  energyCost: number
  /** Masque la ligne « coût en énergie » — pour les modes sans énergie (raid, gratuit). */
  hideEnergy?: boolean
  rewards?: ReactNode
  extraActions?: ReactNode
  fightLabel?: string
  /** Teinte du bouton « Combattre » (violet pour le monstre errant). */
  fightVariant?: ButtonProps['variant']
  canFight?: boolean
  /** Omis = pas de bouton « Combattre » (niveau déjà terminé). */
  onFight?: () => void
  onEditTeam: () => void
  onClose: () => void
}) {
  const { t } = useTranslation('combat')

  return (
    <>
      {/* Ligne de 28 px à 16 px du haut : centrée sur la croix de la popup
          (absolute top-4, h-7). */}
      <PopupHeader className="flex min-h-7 items-center gap-3 pt-4 pr-14">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-text-light/60">
          {eyebrow}
        </p>
        {headerAside && <div className="ml-auto">{headerAside}</div>}
      </PopupHeader>

      <PopupBody className="min-h-0 space-y-4 overflow-y-auto bg-transparent">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1.3fr_1fr]">
          <div className="rounded-2xl border border-[rgba(27,23,38,0.06)] bg-white p-4">
            <div className="mb-3 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-text-light/60">
              <Swords className="h-3 w-3 text-amber-600" />
              {enemiesLabel ??
                (isBoss
                  ? t('combat:battlePrep.enemiesBoss')
                  : t('combat:battlePrep.enemiesNormal'))}
              <BoardTag
                boardId={boardId}
                focusable
                className="ml-auto tracking-normal normal-case"
              />
            </div>
            <div
              className={`flex flex-wrap justify-center gap-2.5 ${
                isBoss ? 'py-1' : ''
              }`}
            >
              {enemies.map((enemy) => (
                <EnemyCard
                  key={enemy.id}
                  boss={isBoss}
                  power={enemy.power}
                  width={isBoss ? 'w-[110px]' : 'w-[74px]'}
                  imageUrl={enemy.imageUrl}
                  element={enemy.element}
                />
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[rgba(27,23,38,0.06)] bg-white p-4">
            {rewards}
            {!hideEnergy && (
              <div
                className={`flex items-center gap-2 ${
                  rewards
                    ? 'mt-3.5 border-t border-[rgba(27,23,38,0.07)] pt-3.5'
                    : ''
                }`}
              >
                <Zap className="h-4 w-4 text-violet-500" />
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-text-light/60">
                  {t('combat:battlePrep.energyCostLabel')}
                </span>
                <b className="font-display text-xl font-extrabold text-text">
                  {energyCost}
                </b>
                <span className="ml-auto font-mono text-[11px] text-text-light/50">
                  {t('combat:battlePrep.energyBalance', { currentPC })}
                </span>
              </div>
            )}
          </div>
        </div>

        <TeamPowerVerdict team={team} recommendedPower={recommendedPower} />

        <div>
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-text-light/60">
              {t('combat:battlePrep.yourTeam')}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onClose()
                onEditTeam()
              }}
              className="gap-1"
            >
              <Settings className="h-3 w-3" />
              {t('combat:battlePrep.edit')}
            </Button>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {team.length === 0 ? (
              <p className="text-sm text-text-light">
                {t('combat:battlePrep.noCards')}
              </p>
            ) : (
              team.map((u) => (
                <MiniCard
                  key={u.userCardId}
                  unit={u}
                  width="w-[80px]"
                  showName={false}
                />
              ))
            )}
          </div>
        </div>
      </PopupBody>

      <PopupFooter className="justify-stretch gap-3">
        <Button variant="outline" size="lg" onClick={onClose}>
          {t('combat:battle.defeat.back')}
        </Button>
        {extraActions}
        {onFight && (
          <Button
            variant={fightVariant}
            size="lg"
            onClick={onFight}
            disabled={!canFight}
            className="flex-1 gap-2"
          >
            <Swords className="h-4 w-4" />
            {fightLabel}
          </Button>
        )}
      </PopupFooter>
    </>
  )
}

/** Passages proposés pour un combat multiple. */
const MULTI_RUNS = [1, 5] as const

/**
 * Bloc « Combat multiple » du pied de la fenêtre de préparation, partagé par
 * la campagne et les tours : un seul bouton, deux zones de frappe. Le libellé
 * n'est écrit qu'une fois, chaque segment ne porte que ce qui le distingue —
 * le nombre de passages et son coût.
 *
 * Ne s'affiche que sur un niveau déjà terminé : on ne balaye que ce qu'on a
 * déjà battu. C'est l'appelant qui en décide, et qui omet alors `onFight` —
 * un niveau terminé ne se rejoue qu'ici.
 */
export function MultiRunActions({
  sweepCost,
  currentPC,
  hasTeam,
  pending = false,
  onRun,
}: {
  sweepCost: number
  currentPC: number
  hasTeam: boolean
  /** Balayage déjà en vol — tous les segments sont bloqués, sans motif. */
  pending?: boolean
  onRun: (runs: number) => void
}) {
  const { t } = useTranslation('combat')
  // Un niveau terminé ne se rejoue QUE par ici : si aucun passage n'est
  // payable, ce bloc est la seule action de la fenêtre et doit dire POURQUOI,
  // comme le bouton « Combattre » le fait sur un niveau non terminé. Sans ce
  // motif, la fenêtre n'était qu'une rangée de segments gris.
  const reason = hasTeam
    ? currentPC < sweepCost
      ? t('combat:battlePrep.reason.energyInsufficient')
      : null
    : t('combat:battlePrep.reason.teamRequired')

  if (reason) {
    return (
      <Button size="lg" disabled className="ml-auto gap-2">
        <Swords className="h-4 w-4" />
        {reason}
      </Button>
    )
  }

  return (
    <div className="ml-auto flex h-10 items-stretch overflow-hidden rounded-md border border-primary bg-primary text-primary-foreground shadow-sm">
      {/* Le libellé n'est pas cliquable : fond blanc cerné d'orange, quand
          les segments ambrés portent seuls l'affordance. */}
      <span className="flex shrink-0 items-center gap-1.5 bg-white pl-4 pr-3.5 font-display text-sm font-bold text-text">
        <Swords className="mr-0.5 h-4 w-4 text-primary" />
        {t('combat:battlePrep.combat')}
        <span className="hidden sm:inline">
          {t('combat:battlePrep.multiple')}
        </span>
      </span>
      {MULTI_RUNS.map((runs) => (
        <Button
          key={runs}
          variant="ghost"
          onClick={() => onRun(runs)}
          disabled={pending || currentPC < sweepCost * runs}
          className="h-full gap-1.5 rounded-none border-l border-white/25 px-3.5 text-primary-foreground hover:bg-white/15 hover:text-primary-foreground"
        >
          ×{runs}
          <span className="inline-flex items-center gap-0.5 rounded bg-white/25 px-1.5 py-0.5 font-mono text-[12px] font-bold tabular-nums">
            <Zap className="h-3 w-3" />
            {sweepCost * runs}
          </span>
        </Button>
      ))}
    </div>
  )
}

export function EnemyCard({
  boss,
  power,
  width,
  imageUrl,
  element,
}: {
  boss: boolean
  power: number
  width: string
  imageUrl: string | null
  element: string | null
}) {
  const rarity = boss ? 'LEGENDARY' : 'EPIC'
  return (
    <div className={`relative aspect-[2/3] ${width}`}>
      <TcgCardFace
        rarity={rarity}
        name=""
        setName=""
        imageUrl={imageUrl}
        variant="NORMAL"
        isOwned
        compact
        showName={false}
        element={(element ?? null) as CardElement | null}
      />
      <div className="pointer-events-none absolute bottom-1.5 left-1/2 z-20 inline-flex -translate-x-1/2 items-center gap-1 rounded-sm border-[0.5px] border-white bg-[#1b1726]/92 px-2 py-[3px] font-display text-[10px] font-extrabold leading-none tabular-nums text-white shadow-[0_2px_6px_rgba(27,23,38,0.45)]">
        <Swords className="h-2.5 w-2.5 text-primary" />
        {fmt(power)}
      </div>
    </div>
  )
}

export function RewardPill({
  color,
  label,
  icon: Icon = Sparkles,
}: {
  color: string
  label: string
  icon?: LucideIcon
}) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 font-mono text-[12px] font-bold"
      style={{
        background: `${color}1f`,
        color,
      }}
    >
      <Icon className="h-3 w-3" />
      {label}
    </span>
  )
}

/**
 * Lot unique d'une victoire de farm : une pièce, de la poussière OU de
 * l'énergie. Trois pastilles avec leur chance, précédées de la règle. Rien
 * au premier passage (`drop` nul), dont le butin est fixe.
 */
export function FarmDropPills({ drop }: { drop: FarmDropPreview | null }) {
  const { t } = useTranslation('combat')
  if (!drop) {
    return null
  }
  const pct = (value: number) => formatPct(value, currentLocale())
  return (
    <div className="mt-3">
      <p className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-text-light/60">
        {t('combat:campaign.oneDropHint')}
      </p>
      <div className="flex flex-wrap gap-2">
        {drop.equipmentPct > 0 && (
          <RewardPill
            color="#ec4899"
            label={t('combat:campaign.equipmentDropChance', {
              pct: pct(drop.equipmentPct),
            })}
            icon={Shield}
          />
        )}
        {drop.dustPct > 0 && (
          <RewardPill
            color="#38bdf8"
            label={t('combat:campaign.dustDropChance', {
              amount: drop.dustAmount,
              pct: pct(drop.dustPct),
            })}
            icon={Sparkles}
          />
        )}
        {drop.energyPct > 0 && (
          <RewardPill
            color="#8b5cf6"
            label={t('combat:campaign.energyDropChance', {
              amount: drop.energyAmount,
              pct: pct(drop.energyPct),
            })}
            icon={Zap}
          />
        )}
      </div>
    </div>
  )
}

/**
 * Puissance de l'équipe face à la puissance recommandée, avec le même verdict
 * que l'aperçu de combat. Exporté pour la fenêtre de farm interrompu.
 */
export function TeamPowerVerdict({
  team,
  recommendedPower,
}: {
  team: TeamUnit[]
  recommendedPower: number
}) {
  const { t } = useTranslation('combat')
  const totalPower = team.reduce((acc, u) => acc + computePower(u.stats), 0)
  const ratio = recommendedPower === 0 ? 1 : totalPower / recommendedPower
  const tone: 'good' | 'ok' | 'low' =
    ratio >= 1.05 ? 'good' : ratio >= 0.9 ? 'ok' : 'low'
  return (
    <PowerVerdict
      mine={totalPower}
      rec={recommendedPower}
      tone={tone}
      label={t(`combat:battlePrep.verdict.${tone}`)}
      ratio={ratio}
    />
  )
}

function PowerVerdict({
  mine,
  rec,
  tone,
  label,
  ratio,
}: {
  mine: number
  rec: number
  tone: 'good' | 'ok' | 'low'
  label: string
  ratio: number
}) {
  const { t } = useTranslation('combat')
  const bg = tone === 'good' ? '#f0fdf4' : tone === 'ok' ? '#fffbeb' : '#fef2f2'
  const border =
    tone === 'good' ? '#bbf7d0' : tone === 'ok' ? '#fde68a' : '#fecaca'
  const mineColor =
    tone === 'good' ? '#16a34a' : tone === 'ok' ? '#d97706' : '#dc2626'
  const barGradient =
    tone === 'good'
      ? 'linear-gradient(90deg, #22c55e, #16a34a)'
      : tone === 'ok'
        ? 'linear-gradient(90deg, #f59e0b, #d97706)'
        : 'linear-gradient(90deg, #ef4444, #dc2626)'
  const clampedPct = Math.min(100, Math.round(ratio * 100))

  return (
    <div
      className="my-4 rounded-2xl border p-4"
      style={{ background: bg, borderColor: border }}
    >
      <div className="flex items-baseline justify-center gap-3.5">
        <span
          className="font-display text-3xl font-extrabold tabular-nums"
          style={{ color: mineColor }}
        >
          {fmt(mine)}
        </span>
        <span className="font-mono text-xs uppercase tracking-[0.1em] text-text-light/40">
          vs
        </span>
        <span className="font-display text-2xl font-extrabold tabular-nums text-text-light/45">
          {fmt(rec)}
        </span>
      </div>
      <div className="my-2.5 h-2 overflow-hidden rounded-[4px] bg-[rgba(27,23,38,0.1)]">
        <div
          style={{
            width: `${clampedPct}%`,
            background: barGradient,
            height: '100%',
          }}
        />
      </div>
      <div className="flex justify-between font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-text-light/60">
        <span>{t('combat:battlePrep.yourPower')}</span>
        <span className="font-bold" style={{ color: mineColor }}>
          {label}
        </span>
        <span>{t('combat:battlePrep.recommended')}</span>
      </div>
    </div>
  )
}
