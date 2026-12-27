import type { ComponentProps, ReactNode } from 'react'

import { cn } from '../../libs/utils.ts'
import { Button } from './button.tsx'

/**
 * Barre d'action sombre, collée au bas de l'écran pendant qu'on fait défiler
 * une liste : sélection en cours à gauche, action groupée à droite. À poser
 * APRÈS la liste qu'elle commande (`sticky bottom` ne colle que tant que la
 * barre est sous le bord de l'écran).
 */
export function ActionBar({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'sticky bottom-[calc(var(--dock-lift)+0.75rem)] z-10 mt-3 flex flex-wrap items-center gap-3 rounded-[14px] bg-text py-2.5 pr-2.5 pl-4 text-[13px] text-white',
        className,
      )}
    >
      {children}
    </div>
  )
}

/** Bouton destructif lisible sur le fond sombre d'`ActionBar`. */
export function ActionBarDangerButton({
  className,
  ...props
}: ComponentProps<typeof Button>) {
  return (
    <Button
      variant="outline"
      className={cn(
        'h-[38px] rounded-xl border-[#fecdd3] bg-[#fff1f2] font-bold text-[#be123c] hover:border-[#be123c] hover:bg-[#ffe4e6] hover:text-[#be123c]',
        className,
      )}
      {...props}
    />
  )
}
