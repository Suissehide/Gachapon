import { Clock, Gift, RotateCcw, Sparkles } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { usePrestigeStatus } from '../../queries/usePrestige.ts'
import { PrestigeDialog } from '../skill-tree/player/PrestigePanel.tsx'
import { Button } from '../ui/button.tsx'

/**
 * Prestige offert, en bandeau en tête du profil : c'est une offre à saisir,
 * pas une statistique de plus en bas de page. Le texte reste court — ce qu'on
 * perd et garde est détaillé dans la fenêtre de confirmation.
 */
export function FreePrestigeCard() {
  const { t } = useTranslation('prestige')
  const { data } = usePrestigeStatus()
  const [open, setOpen] = useState(false)

  if (!data || data.freeTokens < 1) {
    return null
  }

  return (
    <section
      aria-labelledby="free-prestige-title"
      className="relative overflow-hidden rounded-[22px] border border-primary/35 bg-[linear-gradient(120deg,color-mix(in_oklab,var(--primary)_14%,var(--card)),var(--card)_55%,color-mix(in_oklab,var(--secondary)_10%,var(--card)))] p-4 shadow-[0_18px_40px_-30px_color-mix(in_oklab,var(--primary)_80%,transparent)] sm:p-5"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:gap-5">
        {/* Grille plutôt que deux colonnes : sur téléphone l'emblème reste à
            côté du titre et le texte reprend toute la largeur dessous, au
            lieu d'une colonne vide sous l'emblème. */}
        <div className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3.5 gap-y-2.5 sm:items-start sm:gap-x-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-primary to-secondary text-white shadow-[0_10px_22px_-10px_color-mix(in_oklab,var(--primary)_90%,transparent)] sm:row-span-2 sm:h-14 sm:w-14">
            <Gift className="h-5 w-5 sm:h-7 sm:w-7" />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.2em] text-primary-dark">
              {t('free.eyebrow')}
            </p>
            <h2
              id="free-prestige-title"
              className="mt-0.5 font-display text-xl font-extrabold leading-tight text-text sm:text-2xl"
            >
              {t('free.title')}
            </h2>
          </div>
          <div className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-2">
            <p className="text-sm leading-relaxed text-text-light">
              {t('free.lead')}
            </p>
            <ul className="mt-2.5 flex flex-wrap gap-1.5">
              <Perk icon={<RotateCcw className="h-3.5 w-3.5" />}>
                {t('free.perkReset')}
              </Perk>
              <Perk icon={<Sparkles className="h-3.5 w-3.5" />}>
                {t('free.perkPoints', { points: data.pointsPerRank })}
              </Perk>
              <Perk icon={<Clock className="h-3.5 w-3.5" />}>
                {t('free.perkNoRush')}
              </Perk>
            </ul>
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-1.5 md:items-end">
          {data.tokenBlocker ? (
            // Offre réservée mais pas encore utilisable : on dit quoi faire
            // d'abord plutôt que de griser un bouton sans explication.
            <p className="rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm font-semibold text-text">
              {t(`blocker.${data.tokenBlocker}`)}
            </p>
          ) : (
            <Button
              size="lg"
              onClick={() => setOpen(true)}
              className="w-full md:w-auto"
            >
              {t('free.button')}
            </Button>
          )}
        </div>
      </div>
      <PrestigeDialog
        open={open}
        onOpenChange={setOpen}
        rank={data.rank}
        pointsPerRank={data.pointsPerRank}
        useFreeToken
      />
    </section>
  )
}

function Perk({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-primary/20 bg-card/80 px-2.5 py-1 text-[12.5px] font-semibold text-text">
      <span className="text-primary-dark">{icon}</span>
      {children}
    </li>
  )
}
