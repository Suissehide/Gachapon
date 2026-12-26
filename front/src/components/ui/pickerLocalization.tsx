import { LocalizationProvider } from '@mui/x-date-pickers'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'
import type { ReactNode } from 'react'

import { currentLocale } from '../../i18n/index.ts'

/**
 * Contexte des sélecteurs MUI X, posé autour de chaque sélecteur plutôt qu'à la
 * racine : MUI ne part qu'avec les écrans qui choisissent une date. Même locale
 * que le site : figée à 'fr', les mois et jours restaient en français sur le
 * site anglais.
 */
export function PickerLocalization({ children }: { children: ReactNode }) {
  return (
    <LocalizationProvider
      dateAdapter={AdapterDayjs}
      adapterLocale={currentLocale()}
    >
      {children}
    </LocalizationProvider>
  )
}
