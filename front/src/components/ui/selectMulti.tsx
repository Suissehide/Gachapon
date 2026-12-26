import { Check, ChevronDown, X } from 'lucide-react'
import { Popover } from 'radix-ui'
import type React from 'react'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'

import { cn } from '../../libs/utils.ts'

export type SelectMultiOption = {
  value: string
  label: string
  icon?: React.ReactNode
  /** Nombre d'éléments derrière l'option, affiché à droite (0 = estompée). */
  count?: number
  /** Trace un séparateur sous l'option (option spéciale en tête de liste). */
  separator?: boolean
}

/**
 * Multi-sélection qui reprend l'apparence du `Select` de `input.tsx` :
 * même déclencheur (hauteur, bordure, fond, chevron), même liste d'options
 * avec icône facultative et coche à droite.
 *
 * `MultiSelect` (multiSelect.tsx) existe déjà, mais il s'ouvre en popover avec
 * champ de recherche et pastilles — une autre langue visuelle, faite pour
 * choisir parmi beaucoup d'entrées. Ici on filtre sur cinq raretés ou sept
 * emplacements, à côté d'un `Select` : c'est son apparence qu'il faut.
 */
export function SelectMulti({
  id,
  options,
  value,
  onChange,
  placeholder,
  className,
  disabled,
  prefix,
  inline = false,
}: {
  id?: string
  options: SelectMultiOption[]
  value: string[]
  onChange: (value: string[]) => void
  /** Affiché quand rien n'est sélectionné — l'équivalent de « tout ». */
  placeholder?: string
  className?: string
  disabled?: boolean
  /** Libellé affiché dans le déclencheur, devant la valeur (« Set : Tous »). */
  prefix?: string
  /** Largeur ajustée au contenu, pour une barre de filtres sur une ligne. */
  inline?: boolean
}) {
  const { t } = useTranslation('common')
  const effectivePlaceholder = placeholder ?? t('selectMulti.all')
  const selected = options.filter((o) => value.includes(o.value))
  const only = selected.length === 1 ? selected[0] : null
  // Avec un libellé devant, le nombre suffit et tient dans le champ.
  const severalLabel = prefix
    ? selected.length
    : t('selectMulti.selectedCount', { count: selected.length })

  const toggle = (v: string) =>
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])

  return (
    <div className={cn('relative', inline ? 'w-auto' : 'w-full')}>
      <Popover.Root>
        <Popover.Trigger asChild>
          <button
            id={id}
            type="button"
            disabled={disabled}
            className={cn(
              'inline-flex h-[36px] w-full items-center justify-between rounded-md border border-border bg-input px-3 py-2 text-sm text-text',
              inline && 'w-auto gap-1.5 pr-2',
              (inline || prefix) &&
                value.length > 0 &&
                'border-primary/50 bg-primary/10',
              'transition-colors focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring',
              disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
              className,
            )}
          >
            {prefix && (
              <span className="shrink-0 whitespace-nowrap text-text-light">
                {prefix}
              </span>
            )}
            <span
              className={cn(
                'inline-flex min-w-0 items-center gap-2 truncate',
                selected.length === 0 && !prefix && 'text-text-light',
                prefix && 'ml-1.5 mr-auto font-semibold',
              )}
            >
              {only?.icon}
              {selected.length > 1
                ? severalLabel
                : (only?.label ?? effectivePlaceholder)}
            </span>
            <ChevronDown className="ml-2 h-4 w-4 shrink-0 text-text-light" />
          </button>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={4}
            className="z-150 min-w-[var(--radix-popover-trigger-width)] rounded-md border border-border bg-popover p-1 shadow-lg shadow-black/20"
          >
            {options.map((option) => {
              const checked = value.includes(option.value)
              return (
                <Fragment key={option.value}>
                  <button
                    type="button"
                    onClick={() => toggle(option.value)}
                    className={cn(
                      'relative flex w-full cursor-pointer select-none items-center rounded px-2 py-1.5 pr-8 text-left text-sm text-text hover:bg-muted focus:bg-muted focus:outline-none',
                      option.count === 0 && !checked && 'opacity-45',
                    )}
                  >
                    <span className="inline-flex items-center gap-2">
                      {option.icon}
                      {option.label}
                    </span>
                    {option.count !== undefined && (
                      <span className="ml-auto pl-4 font-mono text-[11px] text-text-light">
                        {option.count}
                      </span>
                    )}
                    {checked && (
                      <Check className="absolute right-2 h-4 w-4 text-primary" />
                    )}
                  </button>
                  {option.separator && (
                    <hr className="my-1 h-px border-0 bg-border" />
                  )}
                </Fragment>
              )
            })}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>

      {value.length > 0 && !inline && (
        <button
          type="button"
          aria-label={t('selectMulti.clearFilter')}
          onClick={() => onChange([])}
          className="absolute right-8 top-1/2 -translate-y-1/2 text-text-light transition-colors hover:text-text"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}
