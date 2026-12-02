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
  const currentEffect = node.levels.find((l) => l.level === userLevel)
  const nextEffect = node.levels.find((l) => l.level === userLevel + 1)
  const isMaxed = userLevel >= node.maxLevel
  const currentMalus =
    currentEffect?.malus != null
      ? formatMalus(node.effectType, currentEffect.malus)
      : ''
  const nextMalus =
    nextEffect?.malus != null
      ? formatMalus(node.effectType, nextEffect.malus)
      : ''
  // La description du nœud PRIME : c'est la donnée, editable depuis l'admin.
  // `EFFECT_DESCRIPTIONS` ne sert plus que de repli — les deux disaient la
  // même chose sur 21 nœuds sur 27, parfois mot pour mot.
  const blurb =
    node.description || EFFECT_DESCRIPTIONS[node.effectType] || node.effectType
  const nextCost = levelCost(node, userLevel + 1)
  const missing =
    skillPoints === undefined ? 0 : Math.max(0, nextCost - skillPoints)

  return (
    <>
      <p className="font-semibold text-white">{node.name}</p>
      {blurb && <p className="mt-0.5 text-gray-400">{blurb}</p>}

      <div className="mt-1.5 border-t border-gray-700 pt-1.5">
        {currentEffect && userLevel > 0 && (
          <p className="mt-0.5">
            {t('skills:nodeTooltip.current')}{' '}
            <span className="font-semibold" style={{ color: branchColor }}>
              {formatEffect(node.effectType, currentEffect.effect)}
            </span>
          </p>
        )}
        {currentMalus && userLevel > 0 && (
          <p className="mt-0.5 text-destructive">{currentMalus}</p>
        )}
        {!isMaxed && nextEffect && (
          <p className="mt-0.5">
            {t('skills:nodeTooltip.nextLevel', { level: userLevel + 1 })}{' '}
            <span className="font-semibold text-green-400">
              {formatEffect(node.effectType, nextEffect.effect)}
            </span>
          </p>
        )}
        {/* Coût toujours affiché, même à 1 point : c'est l'info qui décide
            du clic. S'il manque des points, on dit combien. */}
        {!isMaxed && nextEffect && (
          <p className="mt-0.5">
            {t('skills:nodeTooltip.cost', { count: nextCost })}
            {missing > 0 && (
              <span className="block font-semibold text-red-400">
                {t('skills:nodeTooltip.missingPoints', { count: missing })}
              </span>
            )}
          </p>
        )}
        {nextMalus && !isMaxed && (
          <p className="mt-0.5 text-destructive">{nextMalus}</p>
        )}
        {isMaxed && (
          <p className="mt-0.5 font-semibold text-yellow-400">
            {t('skills:nodeTooltip.maxLevel')}
          </p>
        )}
      </div>

      {isLocked && missingPrereqs.length > 0 && (
        <div className="mt-1.5 border-t border-gray-700 pt-1.5 text-red-400">
          {t('skills:nodeTooltip.missingPrereqs', {
            list: missingPrereqs.join(', '),
          })}
        </div>
      )}

      <p className="mt-1 text-gray-500">
        {userLevel} / {node.maxLevel}
      </p>
    </>
  )
}

function PortalTooltip({
  buttonEl,
  children,
}: {
  buttonEl: HTMLElement
  children: React.ReactNode
}) {
  const rect = buttonEl.getBoundingClientRect()
  return (
    <div
      className="pointer-events-none fixed w-48 rounded-lg border border-gray-700 bg-gray-900 p-2.5 text-left text-xs text-gray-200 shadow-xl"
      style={{
        zIndex: 99999,
        left: rect.left + rect.width / 2 - 96,
        top: rect.top - 8,
        transform: 'translateY(-100%)',
      }}
    >
      {/* Arrow */}
      <div className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-b border-r border-gray-700 bg-gray-900" />
      {children}
    </div>
  )
}

/**
 * Coût du prochain niveau, accroché au coin du nœud : on le lit sans survoler.
 * Violet (la couleur des points) quand on peut payer, rouge quand il en
 * manque, gris si le nœud est verrouillé, « MAX » une fois le nœud complet.
 */
function CostBadge({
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
    'pointer-events-none absolute -top-2.5 -right-2.5 z-10 inline-flex h-5 min-w-5 items-center justify-center whitespace-nowrap rounded-full px-1.5 font-display text-[10.5px] font-extrabold leading-none tabular-nums shadow-[0_2px_6px_rgba(27,23,38,0.18),0_0_0_2px_#fff]'
  if (isMaxed) {
    return (
      <span
        className={`${base} bg-linear-to-br from-[#fde68a] to-[#f59e0b] font-mono text-[9px] tracking-[0.08em] text-[#5b3a00]`}
      >
        {t('skills:node.max')}
      </span>
    )
  }
  const tone = isLocked
    ? 'bg-gray-200 text-gray-500'
    : canInvest
      ? 'bg-[#8b5cf6] text-white'
      : 'bg-white text-red-600 shadow-[0_2px_6px_rgba(27,23,38,0.18),0_0_0_2px_#fff,inset_0_0_0_1px_#fca5a5]'
  return (
    <span className={`${base} ${tone}`}>
      {t('skills:node.costBadge', { count: cost })}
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
      className="group relative flex w-[100px] cursor-pointer flex-col items-center gap-1 rounded-lg border-2 px-2 py-2 text-center transition-all"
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
        <CostBadge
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
