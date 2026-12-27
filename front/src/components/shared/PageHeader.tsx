// Shared page header — keeps the arcade typographic system consistent across
// all top-level routes (profile, achievements, settings, quests, …).
//
// Renders:
//   • breadcrumb trail (`/`-separated, earlier crumbs clickable when `to` is set)
//   • the page title in font-display
//   • optional subtitle (smaller, text-light) under the title
//   • optional `right` slot for stats / actions on the trailing side

import { Link, type LinkOptions } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

// A crumb is either a label (current page) or a label + route info (link).
// We piggy-back on TanStack Router's LinkOptions so callers can pass any
// shape that `<Link>` accepts (typed routes, params, search, …).
export type Crumb =
  | { label: string; to?: undefined }
  | ({ label: string } & LinkOptions)

type Props = {
  breadcrumbs?: Crumb[]
  eyebrow?: string
  /**
   * Titre de page. **Optionnel, mais sous contrainte** : une page qui
   * l'omet doit fournir son `<h1>` ailleurs dans son contenu. Aucune page
   * ne doit se retrouver sans titre du tout — ni pour le lecteur, ni pour
   * un lecteur d'écran, ni pour le SEO préconstruit.
   *
   * Le seul consommateur qui l'omet aujourd'hui est la fiche d'équipe : le
   * handoff ne montre au-dessus de ses deux colonnes que le fil d'Ariane, et
   * le nom de l'équipe est le `<h1>` de sa carte d'identité, dans le rail.
   * Toutes les autres pages passent un titre et sont inchangées.
   */
  title?: string
  subtitle?: ReactNode
  right?: ReactNode
}

const baseChip =
  'font-mono text-[11px] font-bold uppercase tracking-[0.25em] transition-colors'

export function PageHeader({
  breadcrumbs,
  eyebrow,
  title,
  subtitle,
  right,
}: Props) {
  const { t } = useTranslation('common')
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && (
          <div className="font-mono text-[11px] font-bold tracking-[0.25em] text-[#f59e0b]">
            {eyebrow}
          </div>
        )}
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav
            aria-label={t('pageHeader.breadcrumbAriaLabel')}
            className="flex flex-wrap items-center gap-x-1.5 gap-y-1"
          >
            {breadcrumbs.map((crumb, i) => {
              const isLast = i === breadcrumbs.length - 1
              return (
                <span
                  // Libellé seul ambigu (un nom d'équipe peut valoir celui
                  // de l'accueil) : la cible du lien départage.
                  key={`${crumb.to ?? ''}|${crumb.label}`}
                  className="flex items-center gap-x-1.5"
                >
                  {i > 0 && (
                    <span
                      className={`${baseChip} text-text-light/40`}
                      aria-hidden
                    >
                      /
                    </span>
                  )}
                  {crumb.to && !isLast ? (
                    <Link
                      {...(crumb as LinkOptions)}
                      // Zone d'appui élargie au doigt, sans déplacer la ligne.
                      className={`${baseChip} -my-2.5 py-2.5 text-text-light/70 hover:text-text`}
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      className={`${baseChip} ${
                        isLast ? 'text-text-light' : 'text-text-light/70'
                      }`}
                      aria-current={isLast ? 'page' : undefined}
                    >
                      {crumb.label}
                    </span>
                  )}
                </span>
              )
            })}
          </nav>
        )}
        {title && (
          <h1 className="mt-2 font-display text-[32px] font-extrabold leading-none tracking-[-0.03em] text-text sm:text-[44px] md:text-[48px]">
            {title}
          </h1>
        )}
        {subtitle && (
          <p className="mt-1 font-body text-sm text-text-light">{subtitle}</p>
        )}
      </div>
      {right && <div className="max-w-full shrink-0 text-right">{right}</div>}
    </div>
  )
}
