import { Lock } from 'lucide-react'
import { Dialog } from 'radix-ui'
import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'

import type { SkillNode } from '../../../api/skills.api.ts'
import { cn } from '../../../libs/utils.ts'
import {
  PopoverContent,
  PopoverRoot,
  PopoverTrigger,
} from '../../ui/popover.tsx'
import { Sheet, SheetContent, SheetTitle } from '../../ui/sheet.tsx'
import { SkillIcon } from '../shared/SkillIcon.tsx'
import { NodeDetail } from './NodeDetail.tsx'
import { PriceTag } from './PriceTag.tsx'

/** Où en est le joueur sur un nœud, points non sauvegardés compris. */
export type TileState = {
  level: number
  /** Niveaux ajoutés et pas encore sauvegardés. */
  pending: number
  isLocked: boolean
  isMaxed: boolean
  missingPrereqs: string[]
  /** Prix du prochain niveau, et points qui manquent pour le payer. */
  cost: number
  missing: number
}

// La barre des points reste collée en bas : la fiche s'ouvre au-dessus d'elle.
const FREE_AREA = { top: 72, bottom: 88, left: 12, right: 12 }

/** Une compétence de l'arbre : sa tuile, son prix, sa fiche au clic. */
export function SkillTile({
  node,
  tile,
  branchColor,
  style,
  asSheet,
  onInvest,
  onUninvest,
}: {
  node: SkillNode
  tile: TileState
  branchColor: string
  style: CSSProperties
  /** Fiche en bas de l'écran : sur téléphone, elle ne tient pas à côté. */
  asSheet: boolean
  onInvest: () => void
  onUninvest: () => void
}) {
  const { t } = useTranslation('skills')
  const { level, isLocked, isMaxed } = tile
  const started = level > 0
  const detail = (
    <NodeDetail
      node={node}
      tile={tile}
      branchColor={branchColor}
      onInvest={onInvest}
      onUninvest={onUninvest}
    />
  )
  const button = (
    <button
      type="button"
      onContextMenu={(e) => {
        e.preventDefault()
        onUninvest()
      }}
      aria-label={t('skills:node.tileLabel', {
        name: node.name,
        level,
        max: node.maxLevel,
      })}
      className="group absolute flex w-20 -translate-x-1/2 -translate-y-[27px] cursor-pointer flex-col items-center outline-none md:w-29"
      style={{ ...style, '--c': branchColor } as CSSProperties}
    >
      <span
        className={cn(
          'relative grid h-13.5 w-13.5 place-items-center rounded-[17px] transition-transform duration-150 group-hover:-translate-y-0.5 motion-reduce:transition-none',
          'group-focus-visible:ring-3 group-focus-visible:ring-info group-focus-visible:ring-offset-3',
          'group-data-[state=open]:ring-3 group-data-[state=open]:ring-text group-data-[state=open]:ring-offset-3',
          isLocked
            ? 'bg-surface-3 text-text-light shadow-[inset_0_0_0_2px_var(--border-dark)]'
            : started
              ? 'bg-(--c) text-white shadow-[0_8px_16px_-7px_var(--c)]'
              : 'bg-card text-(--c) shadow-[inset_0_0_0_2.5px_color-mix(in_srgb,var(--c)_50%,white),0_6px_14px_-8px_var(--c)]',
          isMaxed &&
            'shadow-[0_0_0_3px_var(--background),0_0_0_5.5px_var(--primary-light),0_10px_18px_-6px_var(--c)]',
          tile.pending > 0 &&
            'outline-3 outline-offset-3 outline-primary outline-solid',
        )}
      >
        {isLocked ? (
          <Lock className="h-5.5 w-5.5" />
        ) : (
          <SkillIcon name={node.icon} size={24} />
        )}
        {!isLocked && !isMaxed && (
          <span className="absolute -top-2 -right-3 rounded-lg bg-text px-1.5 py-1 font-mono text-[10.5px] leading-none font-bold text-white">
            {level}/{node.maxLevel}
          </span>
        )}
        <PriceTag
          cost={tile.cost}
          isMaxed={isMaxed}
          isLocked={isLocked}
          canInvest={tile.missing === 0}
        />
      </span>
      <span
        className={cn(
          'relative mt-4 text-center text-[11.5px] leading-[1.12] font-bold [text-shadow:0_0_3px_var(--background),0_0_3px_var(--background),0_0_6px_var(--background)] md:text-[12.5px]',
          isLocked ? 'text-text-light' : 'text-text',
        )}
      >
        {node.name}
      </span>
    </button>
  )
  if (asSheet) {
    return (
      <Sheet>
        <Dialog.Trigger asChild>{button}</Dialog.Trigger>
        <SheetContent
          side="bottom"
          className="max-h-[85dvh] rounded-t-2xl"
          aria-describedby={undefined}
        >
          <SheetTitle className="sr-only">{node.name}</SheetTitle>
          <div className="p-4 pb-6">{detail}</div>
        </SheetContent>
      </Sheet>
    )
  }
  return (
    <PopoverRoot>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent
        side="right"
        collisionPadding={FREE_AREA}
        className="rounded-2xl bg-card p-0"
      >
        <div className="max-h-(--radix-popover-content-available-height) overflow-y-auto p-4">
          {detail}
        </div>
      </PopoverContent>
    </PopoverRoot>
  )
}
