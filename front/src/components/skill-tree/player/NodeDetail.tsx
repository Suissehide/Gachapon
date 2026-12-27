import { Check, Lock } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { SkillNode } from '../../../api/skills.api.ts'
import {
  EFFECT_DESCRIPTIONS,
  formatEffect,
  formatMalus,
} from '../../../constants/skills.constant.ts'
import { Button } from '../../ui/button.tsx'
import { SkillIcon } from '../shared/SkillIcon.tsx'
import { PointGem } from './PriceTag.tsx'
import type { TileState } from './SkillTile.tsx'

type LevelState = 'done' | 'next' | 'nextShort' | 'later'

function levelState(
  level: number,
  userLevel: number,
  isLocked: boolean,
  missing: number,
): LevelState {
  if (level <= userLevel) {
    return 'done'
  }
  if (level === userLevel + 1 && !isLocked) {
    return missing > 0 ? 'nextShort' : 'next'
  }
  return 'later'
}

const LEVEL_ROW: Record<LevelState, string> = {
  done: 'text-gray-400',
  next: 'bg-[#f5f0ff] shadow-[inset_0_0_0_1.5px_#ddd0fd]',
  nextShort: 'bg-red-50 shadow-[inset_0_0_0_1.5px_#fecaca]',
  later: '',
}
const LEVEL_COST: Record<LevelState, string> = {
  done: '',
  next: 'text-[#6d28d9]',
  nextShort: 'text-red-600',
  later: 'text-gray-400',
}

/**
 * Une ligne par niveau du nœud : effet + coût. Les niveaux acquis sont
 * cochés, le prochain est surligné (violet si on peut payer, rouge sinon) —
 * on lit toute la progression et ce qu'elle coûtera d'un coup d'œil.
 */
function LevelRow({
  node,
  level,
  state,
  branchColor,
}: {
  node: SkillNode
  level: SkillNode['levels'][number]
  state: LevelState
  branchColor: string
}) {
  const { t } = useTranslation('skills')
  const isNext = state === 'next' || state === 'nextShort'
  const malus =
    level.malus != null ? formatMalus(node.effectType, level.malus) : ''
  return (
    <li
      className={`grid grid-cols-[38px_1fr_auto] items-center gap-1.5 rounded-lg px-2 py-[5px] ${LEVEL_ROW[state]}`}
    >
      <span
        className={`font-mono text-[10px] font-bold ${state === 'next' ? 'text-[#6d28d9]' : 'text-gray-400'}`}
      >
        {t('skills:nodeTooltip.levelShort', { level: level.level })}
      </span>
      <span className="min-w-0">
        <span
          className={
            state === 'done'
              ? 'font-medium'
              : `font-bold ${isNext ? 'text-green-600' : 'text-gray-900'}`
          }
        >
          {formatEffect(node.effectType, level.effect)}
        </span>
        {malus && (
          <span className="block text-[10.5px] leading-tight text-red-500">
            {malus}
          </span>
        )}
      </span>
      {state === 'done' ? (
        <Check
          aria-hidden="true"
          className="h-3.5 w-3.5 shrink-0"
          strokeWidth={3.5}
          style={{ color: branchColor }}
        />
      ) : (
        <span
          className={`inline-flex items-center gap-[3px] font-display text-[11px] font-extrabold tabular-nums ${LEVEL_COST[state]}`}
        >
          <PointGem />
          {level.cost}
        </span>
      )}
    </li>
  )
}

/** Au survol, ce que font le clic et le clic droit sur la tuile. */
function ClickHints({
  canUpgrade,
  canRemove,
}: {
  canUpgrade: boolean
  canRemove: boolean
}) {
  const { t } = useTranslation('skills')
  if (!canUpgrade && !canRemove) {
    return null
  }
  return (
    <div className="mt-2.5 border-t border-border pt-2.5 text-xs font-semibold text-text-light">
      {canUpgrade && (
        <p className="text-primary-darker">
          {t('skills:nodeTooltip.clickUpgrade')}
        </p>
      )}
      {canRemove && <p>{t('skills:nodeTooltip.rightClickRemove')}</p>}
    </div>
  )
}

/** Fiche d'une compétence : ce qu'elle fait, tous ses niveaux, et comment agir. */
export function NodeDetail({
  node,
  tile,
  branchColor,
  actions,
}: {
  node: SkillNode
  tile: TileState
  branchColor: string
  /** Boutons de la fiche ; absents au survol, où c'est la tuile qu'on clique. */
  actions?: { onInvest: () => void; onUninvest: () => void }
}) {
  const { t } = useTranslation('skills')
  const { level, isLocked, isMaxed, missingPrereqs, cost, missing } = tile
  // La description du nœud PRIME : c'est la donnée, éditable depuis l'admin.
  const blurb =
    node.description || EFFECT_DESCRIPTIONS[node.effectType] || node.effectType
  const canRemove = tile.pending > 0
  const canUpgrade = !isLocked && !isMaxed
  const levels = [...node.levels].sort((a, b) => a.level - b.level)

  return (
    <>
      <div className="flex items-center gap-2.5">
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white"
          style={{ background: branchColor }}
        >
          <SkillIcon name={node.icon} size={20} />
        </span>
        <div className="min-w-0">
          <p className="font-display text-base font-extrabold leading-tight text-text">
            {node.name}
          </p>
          <p className="text-xs font-semibold text-text-light">
            {t('skills:nodeTooltip.levelOf', { level, max: node.maxLevel })}
          </p>
        </div>
      </div>
      <p className="mt-2 mb-2.5 text-[13px] leading-snug text-text">{blurb}</p>
      <ol className="flex flex-col gap-[3px] text-[12.5px]">
        {levels.map((lvl) => (
          <LevelRow
            key={lvl.level}
            node={node}
            level={lvl}
            state={levelState(lvl.level, level, isLocked, missing)}
            branchColor={branchColor}
          />
        ))}
      </ol>
      {isLocked && missingPrereqs.length > 0 && (
        <p className="mt-2.5 flex items-start gap-1.5 rounded-lg bg-primary/10 px-2.5 py-2 text-xs font-semibold text-primary-darker">
          <Lock className="mt-px h-3.5 w-3.5 shrink-0" />
          {t('skills:nodeTooltip.unlockedBy', {
            list: missingPrereqs.join(', '),
          })}
        </p>
      )}
      {!isLocked && missing > 0 && (
        <p className="mt-2.5 text-xs font-semibold text-danger-ink">
          {t('skills:nodeTooltip.missingPoints', { count: missing })}
        </p>
      )}
      {actions ? (
        (canRemove || canUpgrade) && (
          <div className="mt-3 flex gap-2">
            {canRemove && (
              <Button variant="outline" size="sm" onClick={actions.onUninvest}>
                {t('skills:nodeTooltip.remove')}
              </Button>
            )}
            {canUpgrade && (
              <Button
                size="sm"
                className="flex-1"
                onClick={actions.onInvest}
                disabled={missing > 0}
              >
                {t('skills:nodeTooltip.upgrade')}
                <PointGem />
                {cost}
              </Button>
            )}
          </div>
        )
      ) : (
        <ClickHints
          canUpgrade={canUpgrade && missing === 0}
          canRemove={canRemove}
        />
      )}
    </>
  )
}
