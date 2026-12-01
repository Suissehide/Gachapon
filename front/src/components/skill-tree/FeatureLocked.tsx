import { Link } from '@tanstack/react-router'
import { Lock } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '../ui/button.tsx'
import { Card } from '../ui/card.tsx'

type Props = { feature: 'orders' | 'alchemy' }

/** Panneau affiché à la place d'une page dont le nœud de déblocage n'est pas pris. */
export function FeatureLocked({ feature }: Props) {
  const { t } = useTranslation('skills')
  return (
    <Card className="mt-3.5 flex flex-col items-center gap-3 p-8 text-center">
      <Lock className="h-8 w-8 text-text-light" />
      <b className="text-lg text-text">{t('featureLocked.title')}</b>
      <p className="max-w-md text-sm text-text-light">
        {t(`featureLocked.${feature}`)}
      </p>
      <Button asChild>
        <Link to="/skills">{t('featureLocked.cta')}</Link>
      </Button>
    </Card>
  )
}
