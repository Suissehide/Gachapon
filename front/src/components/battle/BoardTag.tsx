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
    <Tooltip content={t(`combat:grid.board.${boardId}.hint`)}>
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
