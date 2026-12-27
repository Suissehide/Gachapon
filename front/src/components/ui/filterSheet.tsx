import { SlidersHorizontal } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { cn } from '../../libs/utils.ts'
import { Button } from './button.tsx'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from './sheet.tsx'

/**
 * Filtres au téléphone : un bouton « Filtres », avec le nombre de réglages
 * actifs, qui ouvre un panneau par le bas. Sur écran large, l'appelant affiche
 * ses filtres dans la page.
 */
export function FilterSheet({
  activeCount,
  onReset,
  children,
  className,
}: {
  /** Réglages différents de leur valeur par défaut. */
  activeCount: number
  onReset: () => void
  children: ReactNode
  className?: string
}) {
  const { t } = useTranslation('common')
  return (
    <Sheet>
      <SheetTrigger
        variant="outline"
        className={cn('h-10 shrink-0 gap-2 px-3', className)}
      >
        <SlidersHorizontal className="h-4 w-4" />
        {t('filterSheet.title')}
        {activeCount > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 font-display text-[11px] font-extrabold text-text">
            {activeCount}
          </span>
        )}
      </SheetTrigger>
      <SheetContent side="bottom" className="max-h-[85dvh] rounded-t-3xl">
        <SheetHeader className="px-5 py-4">
          <SheetTitle>{t('filterSheet.title')}</SheetTitle>
        </SheetHeader>
        <div className="flex flex-col gap-4 px-5 py-4">{children}</div>
        <div className="sticky bottom-0 mt-auto flex gap-2 border-t border-border/60 bg-card px-5 py-3">
          <Button
            variant="outline"
            className="h-11 flex-1"
            disabled={activeCount === 0}
            onClick={onReset}
          >
            {t('filterSheet.reset')}
          </Button>
          <SheetClose asChild>
            <Button className="h-11 flex-[2]">{t('filterSheet.apply')}</Button>
          </SheetClose>
        </div>
      </SheetContent>
    </Sheet>
  )
}
