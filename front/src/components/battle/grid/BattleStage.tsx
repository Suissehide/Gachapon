import type { ReactNode } from 'react'

/**
 * Le cadre d'un combat : tout l'écran sous la barre du site. Fixe, pour
 * sortir du gabarit de la page sans que chaque écran ait à s'en occuper.
 */
export function BattleStage({ children }: { children: ReactNode }) {
  return (
    <div
      data-immersive
      className="fixed inset-x-0 top-[var(--topbar-h)] bottom-0 z-30 overflow-hidden bg-foreground"
    >
      {children}
    </div>
  )
}
