import { Mountain } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Badge } from '../ui/badge.tsx'
import { Tooltip } from '../ui/tooltip.tsx'
import { MiniBoard } from './MiniBoard.tsx'

/**
 * Le plateau d'un combat, nommé avant de le lancer, avec en infobulle ce qu'il
 * change. Rien pour la plaine ni pour un plateau que l'écran ne connaît pas.
 * `focusable` : hors d'un bouton, l'infobulle s'ouvre aussi au clavier.
 */
export function BoardTag({
  boardId,
  focusable = false,
  className,
}: {
  boardId: string | undefined
  focusable?: boolean
  className?: string
}) {
  const { t, i18n } = useTranslation('combat')
  const nameKey = `combat:grid.board.${boardId}.name`
  if (!boardId || !i18n.exists(nameKey)) {
    return null
  }
  return (
    <Tooltip
      content={t(`combat:grid.board.${boardId}.hint`)}
      className="max-w-64"
    >
      <Badge
        size="sm"
        tabIndex={focusable ? 0 : undefined}
        className={className}
      >
        <Mountain className="h-3 w-3" />
        {t(nameKey)}
      </Badge>
    </Tooltip>
  )
}

/**
 * Le plateau en clair, grille, nom et phrase : là où il y a la place, et pour
 * le toucher, qui n'ouvre pas d'infobulle. La plaine n'a que sa grille.
 */
export function BoardNote({ boardId }: { boardId: string | undefined }) {
  const { t, i18n } = useTranslation('combat')
  if (!boardId) {
    return null
  }
  const nameKey = `combat:grid.board.${boardId}.name`
  return (
    <div className="mt-3 flex items-center justify-center gap-3 text-xs text-text-light">
      <MiniBoard boardId={boardId} className="h-20 w-32 shrink-0" />
      {i18n.exists(nameKey) && (
        <p className="min-w-0">
          <b className="flex items-center gap-1.5 text-text">
            <Mountain className="h-3 w-3 shrink-0" />
            {t(nameKey)}
          </b>
          {t(`combat:grid.board.${boardId}.hint`)}
        </p>
      )}
    </div>
  )
}
