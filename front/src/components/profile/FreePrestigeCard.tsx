import { Gift } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { usePrestigeStatus } from '../../queries/usePrestige.ts'
import { PrestigeDialog } from '../skill-tree/player/PrestigePanel.tsx'
import { Button } from '../ui/button.tsx'
import { Card } from '../ui/card.tsx'

/** Prestige offert, à utiliser quand le joueur le souhaite depuis son profil. */
export function FreePrestigeCard() {
  const { t } = useTranslation('prestige')
  const { data } = usePrestigeStatus()
  const [open, setOpen] = useState(false)

  if (!data || data.freeTokens < 1) {
    return null
  }

  return (
    <Card className="flex flex-col gap-3 border-primary/40 p-4">
      <div className="flex items-center gap-2 font-display text-lg font-extrabold text-text">
        <Gift className="h-4 w-4 text-primary" />
        {t('free.title')}
      </div>
      <p className="text-sm leading-relaxed text-text-light">
        {t('free.body', { points: data.pointsPerRank })}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-text">
          {data.tokenBlocker
            ? t(`blocker.${data.tokenBlocker}`)
            : t('free.later')}
        </p>
        {!data.tokenBlocker && (
          <Button variant="destructive" onClick={() => setOpen(true)}>
            {t('free.button')}
          </Button>
        )}
      </div>
      <PrestigeDialog
        open={open}
        onOpenChange={setOpen}
        rank={data.rank}
        pointsPerRank={data.pointsPerRank}
        useFreeToken
      />
    </Card>
  )
}
