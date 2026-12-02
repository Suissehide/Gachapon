import { Handle, type NodeProps, Position } from '@xyflow/react'
import { icons, Lock } from 'lucide-react'
import { type ComponentType, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'

import type { SkillNode as SkillNodeType } from '../../../api/skills.api.ts'
import {
  EFFECT_DESCRIPTIONS,
  formatEffect,
  formatMalus,
  levelCost,
} from '../../../constants/skills.constant.ts'

export type SkillNodeData = {
  node: SkillNodeType
  userLevel: number
  branchColor: string
  canInvest: boolean
  isLocked: boolean
  missingPrereqs: string[]
  /** Points disponibles du joueur — pour dire combien il en manque. */
  skillPoints?: number
  isAdmin?: boolean
}

function LucideIcon({ name, size = 16 }: { name: string; size?: number }) {
  const Icon = icons[name as keyof typeof icons] as
    | ComponentType<{ size?: number }>
    | undefined
  return Icon ? <Icon size={size} /> : null
}

/** Gemme de point de compétence — la même sur l'étiquette et dans la fiche. */
function PointGem({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`h-[11px] w-[11px] shrink-0 ${className}`}
    >
      <path fill="currentColor" d="M12 2 21 9l-9 13L3 9z" />
      <path fill="#fff" opacity=".35" d="M12 2 7 9h10z" />
    </svg>
  )
}

/** Couleur de branche en fond très léger (pastille d'icône de la fiche). */
function tint(hex: string, alpha: number) {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex)
  if (!m) {
    return hex
  }
  const [r, g, b] = m.slice(1).map((h) => Number.parseInt(h, 16))
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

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
  node: SkillNodeType
  level: SkillNodeType['levels'][number]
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
        <span className="font-black" style={{ color: branchColor }}>
          ✓
        </span>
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

function TooltipFooter({
  isMaxed,
  isLocked,
  missingPrereqs,
  skillPoints,
  missing,
}: {
  isMaxed: boolean
  isLocked: boolean
  missingPrereqs: string[]
  skillPoints?: number
  missing: number
}) {
  const { t } = useTranslation('skills')
  if (isLocked && missingPrereqs.length > 0) {
    return (
      <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2 py-1.5 text-[11px] text-amber-700">
        <Lock size={12} className="mt-px shrink-0" />
        {t('skills:nodeTooltip.unlockedBy', {
          list: missingPrereqs.join(', '),
        })}
      </div>
    )
  }
  if (isMaxed) {
    return (
      <p className="mt-2 text-center font-mono text-[10px] font-bold tracking-[0.12em] text-amber-600">
        {t('skills:nodeTooltip.maxLevel')}
      </p>
    )
  }
  return (
    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-gray-500">
      {skillPoints !== undefined && (
        <span>{t('skills:nodeTooltip.youHave', { count: skillPoints })}</span>
      )}
      {missing > 0 ? (
        <span className="font-bold text-red-600">
          {t('skills:nodeTooltip.missingPoints', { count: missing })}
        </span>
      ) : (
        <span>{t('skills:nodeTooltip.clickToBuy')}</span>
      )}
    </div>
  )
}

function NodeTooltip({
  node,
  userLevel,
  isLocked,
  missingPrereqs,
  branchColor,
  skillPoints,
}: {
  node: SkillNodeType
  userLevel: number
  isLocked: boolean
  missingPrereqs: string[]
  branchColor: string
  skillPoints?: number
}) {
  const { t } = useTranslation('skills')
  const isMaxed = userLevel >= node.maxLevel
  // La description du nœud PRIME : c'est la donnée, editable depuis l'admin.
  // `EFFECT_DESCRIPTIONS` ne sert plus que de repli — les deux disaient la
  // même chose sur 21 nœuds sur 27, parfois mot pour mot.
  const blurb =
    node.description || EFFECT_DESCRIPTIONS[node.effectType] || node.effectType
  const missing =
    skillPoints === undefined || isMaxed
      ? 0
      : Math.max(0, levelCost(node, userLevel + 1) - skillPoints)
  const levels = [...node.levels].sort((a, b) => a.level - b.level)

  return (
    <>
      <div className="mb-1.5 flex items-center gap-2.5">
        <span
          className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[9px]"
          style={{ background: tint(branchColor, 0.16), color: branchColor }}
        >
          <LucideIcon name={node.icon} size={16} />
        </span>
        <div className="min-w-0">
          <p className="font-display text-[13.5px] font-extrabold leading-tight text-gray-900">
            {node.name}
          </p>
          <p className="text-[10.5px] font-semibold text-gray-500">
            {t('skills:nodeTooltip.levelOf', {
              level: userLevel,
              max: node.maxLevel,
            })}
          </p>
        </div>
      </div>
      {blurb && (
        <p className="mb-2 text-[11.5px] leading-snug text-gray-500">{blurb}</p>
      )}
      <ol className="flex flex-col gap-[3px] text-[11.5px]">
        {levels.map((lvl) => (
          <LevelRow
            key={lvl.level}
            node={node}
            level={lvl}
            state={levelState(lvl.level, userLevel, isLocked, missing)}
            branchColor={branchColor}
          />
        ))}
      </ol>
      <TooltipFooter
        isMaxed={isMaxed}
        isLocked={isLocked}
        missingPrereqs={missingPrereqs}
        skillPoints={skillPoints}
        missing={missing}
      />
    </>
  )
}

const TOOLTIP_W = 240

function PortalTooltip({
  buttonEl,
  children,
}: {
  buttonEl: HTMLElement
  children: React.ReactNode
}) {
  const rect = buttonEl.getBoundingClientRect()
  // La fiche liste tous les niveaux : trop près du haut, on l'ouvre dessous.
  const below = rect.top < 280
  const left = Math.min(
    Math.max(8, rect.left + rect.width / 2 - TOOLTIP_W / 2),
    window.innerWidth - TOOLTIP_W - 8,
  )
  return (
    <div
      className="pointer-events-none fixed rounded-[14px] bg-white p-3 pb-2.5 text-left text-xs text-gray-900 shadow-[0_0_0_1px_#ece7df,0_14px_34px_rgba(27,23,38,0.18)]"
      style={{
        zIndex: 99999,
        width: TOOLTIP_W,
        left,
        top: below ? rect.bottom + 18 : rect.top - 10,
        transform: below ? undefined : 'translateY(-100%)',
      }}
    >
      <div
        className={`absolute h-3 w-3 -translate-x-1/2 rotate-45 rounded-[2px] bg-white ${below ? '-top-1.5 shadow-[-1px_-1px_0_#ece7df]' : '-bottom-1.5 shadow-[1px_1px_0_#ece7df]'}`}
        style={{ left: rect.left + rect.width / 2 - left }}
      />
      {children}
    </div>
  )
}

/**
 * Étiquette de prix accrochée sous le nœud, à cheval sur la bordure : on lit
 * le coût du prochain niveau sans survoler. Violet (la couleur des points)
 * quand on peut payer, rouge quand il en manque, gris si verrouillé, « MAX »
 * une fois le nœud complet.
 */
function PriceTag({
  cost,
  isMaxed,
  isLocked,
  canInvest,
}: {
  cost: number
  isMaxed: boolean
  isLocked: boolean
  canInvest: boolean
}) {
  const { t } = useTranslation('skills')
  const base =
    'pointer-events-none absolute -bottom-3 left-1/2 z-10 inline-flex h-[22px] -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full font-display text-[11px] font-extrabold leading-none tabular-nums'
  const ring = 'shadow-[0_0_0_2px_#fff,0_3px_8px_rgba(27,23,38,0.16)]'
  if (isMaxed) {
    return (
      <span
        className={`${base} ${ring} bg-linear-to-br from-[#fde68a] to-[#f59e0b] px-2.5 font-mono text-[9.5px] tracking-[0.1em] text-[#5b3a00]`}
      >
        {t('skills:node.max')}
      </span>
    )
  }
  const tone = isLocked
    ? `${ring} bg-[#eceae6] text-[#8b8494]`
    : canInvest
      ? `${ring} bg-[#8b5cf6] text-white`
      : 'bg-white text-red-600 shadow-[0_0_0_2px_#fff,inset_0_0_0_1.5px_#fca5a5,0_3px_8px_rgba(27,23,38,0.12)]'
  return (
    <span className={`${base} ${tone} pr-[9px] pl-1.5`}>
      <span className="sr-only">
        {t('skills:node.costLabel', { count: cost })}
      </span>
      <PointGem />
      <span aria-hidden="true">{cost}</span>
    </span>
  )
}

export function SkillNodeComponent({ data }: NodeProps) {
  const {
    node,
    userLevel,
    branchColor,
    canInvest,
    isLocked,
    missingPrereqs,
    skillPoints,
    isAdmin,
  } = data as SkillNodeData

  const [hovered, setHovered] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const dots = Array.from({ length: node.maxLevel }, (_, i) => i + 1).map(
    (lvl) => (
      <div
        key={lvl}
        className="h-1.5 w-1.5 rounded-full"
        style={{ background: lvl <= userLevel ? branchColor : '#d1d5db' }}
      />
    ),
  )

  return (
    <button
      ref={buttonRef}
      type="button"
      onMouseEnter={() => !isAdmin && setHovered(true)}
      onMouseLeave={() => !isAdmin && setHovered(false)}
      title={isAdmin ? node.description : undefined}
      className="group relative flex w-[100px] cursor-pointer flex-col items-center gap-1 rounded-lg border-2 px-2 pt-2 pb-4 text-center transition-all"
      style={{
        borderColor: isLocked ? '#374151' : branchColor,
        background: '#ffffff',
        opacity: isLocked ? 0.45 : 1,
        boxShadow:
          !isLocked && canInvest && userLevel < node.maxLevel
            ? `0 0 12px ${branchColor}66`
            : 'none',
      }}
    >
      {/* Handles on all 4 sides */}
      {(
        [
          { pos: Position.Top, s: 's-top', t: 't-top' },
          { pos: Position.Right, s: 's-right', t: 't-right' },
          { pos: Position.Bottom, s: 's-bottom', t: 't-bottom' },
          { pos: Position.Left, s: 's-left', t: 't-left' },
        ] as const
      ).map(({ pos, s, t }) => (
        <span key={s}>
          <Handle
            id={t}
            type="target"
            position={pos}
            style={
              isAdmin
                ? {
                    width: 10,
                    height: 10,
                    background: 'transparent',
                    border: 'none',
                    zIndex: 0,
                  }
                : { width: 0, height: 0, opacity: 0, pointerEvents: 'none' }
            }
          />
          <Handle
            id={s}
            type="source"
            position={pos}
            style={
              isAdmin
                ? {
                    width: 10,
                    height: 10,
                    background: branchColor,
                    border: '2px solid #fff',
                    zIndex: 1,
                  }
                : { width: 0, height: 0, opacity: 0, pointerEvents: 'none' }
            }
          />
        </span>
      ))}

      <div style={{ color: isLocked ? '#6b7280' : branchColor }}>
        <LucideIcon name={node.icon} size={18} />
      </div>
      <span
        className="line-clamp-2 min-h-[2lh] w-full text-[11px] font-semibold leading-tight text-gray-900 break-words"
        title={node.name}
      >
        {node.name}
      </span>
      <div className="flex gap-0.5">{dots}</div>
      {isLocked && (
        <Lock size={10} className="absolute left-1 top-1 text-gray-500" />
      )}
      {!isAdmin && (
        <PriceTag
          cost={levelCost(node, userLevel + 1)}
          isMaxed={userLevel >= node.maxLevel}
          isLocked={isLocked}
          canInvest={canInvest}
        />
      )}

      {/* Tooltip joueur — rendu via portal pour échapper au z-index des noeuds React Flow */}
      {!isAdmin &&
        hovered &&
        buttonRef.current &&
        createPortal(
          <PortalTooltip buttonEl={buttonRef.current}>
            <NodeTooltip
              node={node}
              userLevel={userLevel}
              isLocked={isLocked}
              missingPrereqs={missingPrereqs}
              branchColor={branchColor}
              skillPoints={skillPoints}
            />
          </PortalTooltip>,
          document.body,
        )}
    </button>
  )
}
