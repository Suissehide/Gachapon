import { Handle, type NodeProps, Position } from '@xyflow/react'

import type { SkillNode as SkillNodeType } from '../../../api/skills.api.ts'
import { SkillIcon } from './SkillIcon.tsx'

export type SkillNodeData = {
  node: SkillNodeType
  branchColor: string
}

export function SkillNodeComponent({ data }: NodeProps) {
  const { node, branchColor } = data as SkillNodeData

  const dots = Array.from({ length: node.maxLevel }, (_, i) => i + 1).map(
    (lvl) => (
      <div
        key={lvl}
        className="h-1.5 w-1.5 rounded-full"
        style={{ background: '#d1d5db' }}
      />
    ),
  )

  return (
    <button
      type="button"
      title={node.description}
      className="group relative flex w-[100px] cursor-pointer flex-col items-center gap-1 rounded-lg border-2 px-2 pt-2 pb-4 text-center transition-all"
      style={{ borderColor: branchColor, background: '#ffffff' }}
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
            style={{
              width: 10,
              height: 10,
              background: 'transparent',
              border: 'none',
              zIndex: 0,
            }}
          />
          <Handle
            id={s}
            type="source"
            position={pos}
            style={{
              width: 10,
              height: 10,
              background: branchColor,
              border: '2px solid #fff',
              zIndex: 1,
            }}
          />
        </span>
      ))}

      <div style={{ color: branchColor }}>
        <SkillIcon name={node.icon} size={18} />
      </div>
      <span
        className="line-clamp-2 min-h-[2lh] w-full text-[11px] font-semibold leading-tight text-gray-900 break-words"
        title={node.name}
      >
        {node.name}
      </span>
      <div className="flex gap-0.5">{dots}</div>
    </button>
  )
}
