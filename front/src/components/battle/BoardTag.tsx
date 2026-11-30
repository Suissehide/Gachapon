import { Mountain } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Badge } from '../ui/badge.tsx'
import { Tooltip } from '../ui/tooltip.tsx'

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
 * Le plateau en clair, nom et phrase : là où il y a la place, et pour le
 * toucher, qui n'ouvre pas d'infobulle.
 */
export function BoardNote({ boardId }: { boardId: string | undefined }) {
  const { t, i18n } = useTranslation('combat')
  const nameKey = `combat:grid.board.${boardId}.name`
  if (!boardId || !i18n.exists(nameKey)) {
    return null
  }
  return (
    <p className="mt-3 flex items-start gap-1.5 text-xs text-text-light">
      <Mountain className="mt-0.5 h-3 w-3 shrink-0" />
      <span>
        <b className="text-text">{t(nameKey)}</b>
        {' — '}
        {t(`combat:grid.board.${boardId}.hint`)}
      </span>
    </p>
  )
}
