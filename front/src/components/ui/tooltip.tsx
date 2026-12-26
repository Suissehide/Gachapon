import { Tooltip as RadixTooltip } from 'radix-ui'
import type { CSSProperties, ReactNode } from 'react'

import { cn } from '../../libs/utils.ts'

/**
 * Infobulle au survol (et au focus clavier), plus réactive que l'attribut
 * `title` natif. Sans `content`, l'enfant est rendu seul.
 */
export function Tooltip({
  content,
  children,
  side = 'top',
  delayDuration = 150,
  className,
  style,
  hoverable = true,
  closeOnClick = true,
}: {
  content: ReactNode
  /** Un seul élément, qui reçoit les props du déclencheur (asChild). */
  children: ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left'
  delayDuration?: number
  className?: string
  /**
   * Fond et bordure de la bulle se règlent en passant `--tip-bg` /
   * `--tip-border` ici : la flèche les suit, elle garde ainsi le même contour
   * que la bulle. La bulle est portée hors de l'arbre, elle n'hérite
   * pas des variables CSS du déclencheur — les passer ici au besoin.
   */
  style?: CSSProperties
  /**
   * `false` : l'infobulle se ferme dès que le pointeur quitte le déclencheur,
   * même pour aller vers elle. Indispensable quand des déclencheurs voisins se
   * touchent (une grille de tuiles) : sinon la bulle reste ouverte et masque
   * la tuile d'à côté.
   */
  hoverable?: boolean
  /**
   * `false` : l'infobulle reste ouverte quand on clique le déclencheur, pour
   * suivre l'effet de clics répétés (monter une compétence).
   */
  closeOnClick?: boolean
}) {
  if (!content) {
    return children
  }
  // Radix ferme au clic sauf si l'événement est annulé.
  const keepOpen = closeOnClick
    ? undefined
    : (e: { preventDefault: () => void }) => e.preventDefault()
  return (
    <RadixTooltip.Provider
      delayDuration={delayDuration}
      disableHoverableContent={!hoverable}
    >
      <RadixTooltip.Root>
        <RadixTooltip.Trigger
          asChild
          onPointerDown={keepOpen}
          onClick={keepOpen}
        >
          {children}
        </RadixTooltip.Trigger>
        <RadixTooltip.Portal>
          <RadixTooltip.Content
            side={side}
            sideOffset={6}
            collisionPadding={16}
            style={style}
            onPointerDownOutside={keepOpen}
            className={cn(
              'z-100 rounded-md border border-(--tip-border) bg-(--tip-bg) px-2.5 py-1.5 text-xs text-text shadow-lg [--tip-bg:var(--background)] [--tip-border:var(--border)]',
              'data-[state=delayed-open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=delayed-open]:fade-in-0',
              className,
            )}
          >
            {content}
            {/* Contour de la flèche : trois ombres d'1 px (côtés et pointe),
                remontée d'1 px pour recouvrir la bordure de la bulle à sa
                base et faire un seul trait continu. */}
            <RadixTooltip.Arrow
              className="-translate-y-px fill-(--tip-bg) [filter:drop-shadow(1px_0_0_var(--tip-border))_drop-shadow(-1px_0_0_var(--tip-border))_drop-shadow(0_1px_0_var(--tip-border))]"
              width={10}
              height={5}
            />
          </RadixTooltip.Content>
        </RadixTooltip.Portal>
      </RadixTooltip.Root>
    </RadixTooltip.Provider>
  )
}
