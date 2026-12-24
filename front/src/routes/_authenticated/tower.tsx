import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, Swords } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { CombatTeamView } from '../../api/combat.api.ts'
import type { TowerSummary } from '../../api/tower.api.ts'
import { ElementGuidePopup } from '../../components/battle/ElementGuidePopup.tsx'
import { MiniCard } from '../../components/battle/MiniCard.tsx'
import {
  SLOT_ICONS,
  SLOT_LABELS,
} from '../../components/collection/EquipmentSlotsPanel.tsx'
import { InfoButton } from '../../components/shared/InfoButton.tsx'
import { PageHeader } from '../../components/shared/PageHeader.tsx'
import { PageShell } from '../../components/shared/PageShell.tsx'
import { CardTitle } from '../../components/ui/card.tsx'
import { ELEMENT_COLOR, ELEMENT_ICON } from '../../constants/card.constant.ts'
import { towerTeamKey } from '../../constants/combatTeam.constant.ts'
import { useAllCombatTeams } from '../../queries/useCombatTeam.ts'
import { useTowers } from '../../queries/useTower.ts'

export const Route = createFileRoute('/_authenticated/tower')({
  component: TowerListPage,
})

/** Le sommet de chaque tour, par décor : rendus de `ClimbScene`. */
const TOWER_VIEWS = import.meta.glob<string>(
  '../../assets/images/towers/*.webp',
  { eager: true, query: '?url', import: 'default' },
)

function TowerListPage() {
  const { t } = useTranslation('combat')
  const towers = useTowers()
  const teams = useAllCombatTeams()
  const [elementsOpen, setElementsOpen] = useState(false)

  return (
    <PageShell width="wide">
      <PageHeader
        breadcrumbs={[
          { label: 'Gachapon', to: '/play' },
          { label: t('combat:towerList.breadcrumb') },
        ]}
        title={t('combat:towerList.title')}
        subtitle={t('combat:towerList.subtitle')}
        right={
          <InfoButton
            icon={Swords}
            onClick={() => setElementsOpen(true)}
            title={t('combat:campaign.understandElements')}
          >
            {t('combat:elementGuide.title')}
          </InfoButton>
        }
      />

      {towers.isLoading ? (
        <p className="mt-10 text-center text-text-light">
          {t('combat:towerList.loading')}
        </p>
      ) : towers.isError ? (
        <p className="mt-10 text-center text-destructive">
          {t('combat:towerList.loadError')}
        </p>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(towers.data?.towers ?? []).map((tower) => (
            <TowerCard
              key={tower.element}
              tower={tower}
              teamView={teams.data?.teams[towerTeamKey(tower.element)]}
              teamLoading={teams.isLoading}
              teamError={teams.isError}
            />
          ))}
        </div>
      )}

      {/* Éléments & priorité de ciblage */}
      <ElementGuidePopup open={elementsOpen} onOpenChange={setElementsOpen} />
    </PageShell>
  )
}

function TowerCard({
  tower,
  teamView,
  teamLoading,
  teamError,
}: {
  tower: TowerSummary
  teamView?: CombatTeamView
  teamLoading?: boolean
  teamError?: boolean
}) {
  const { t } = useTranslation('combat')
  const ElementIcon = ELEMENT_ICON[tower.element]
  const SlotIcon = SLOT_ICONS[tower.slot]
  const percent = Math.min((tower.highestFloor / tower.totalFloors) * 100, 100)

  return (
    <Link
      to="/tower/$element"
      // URL en minuscules : /tower/nature se lit mieux que /tower/NATURE.
      // La page remet en majuscules pour l'API, dont l'enum l'exige.
      params={{ element: tower.element.toLowerCase() }}
      className="group flex h-full overflow-hidden rounded-3xl bg-card shadow-lg transition-[translate,box-shadow] outline-none hover:-translate-y-1 hover:shadow-xl focus-visible:ring-3 focus-visible:ring-info motion-reduce:transition-none sm:flex-col"
    >
      <div className="relative w-32 shrink-0 overflow-hidden sm:h-56 sm:w-full lg:h-[clamp(240px,calc(100dvh-560px),460px)]">
        <img
          src={TOWER_VIEWS[`../../assets/images/towers/${tower.theme}.webp`]}
          alt=""
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
        />
        <span
          className="absolute top-3 left-3 grid h-10 w-10 place-items-center rounded-xl text-white shadow-lg"
          style={{ backgroundColor: ELEMENT_COLOR[tower.element] }}
        >
          <ElementIcon className="h-5 w-5" />
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col p-4">
        <CardTitle className="text-lg">{tower.name}</CardTitle>
        <p className="mt-0.5 flex items-center gap-1 text-xs text-text-light">
          <SlotIcon className="h-3.5 w-3.5 shrink-0" />
          {t('combat:towerFloors.climb.slot', {
            slot: SLOT_LABELS[tower.slot],
          })}
        </p>

        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="font-mono text-sm text-text-light">
            {t('combat:towerFloors.climb.floors', {
              current: tower.highestFloor,
              total: tower.totalFloors,
            })}
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-text-light transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: `${percent}%` }}
          />
        </div>

        {/* L'équipe qui monte CETTE tour — d'un coup d'œil, on voit laquelle est
            contre-pickée et laquelle suit encore la campagne. */}
        <div className="mt-3 border-t border-border pt-3">
          {teamLoading ? (
            <div className="grid grid-cols-5 gap-1">
              {[0, 1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="aspect-[2/3] animate-pulse rounded-md bg-border"
                />
              ))}
            </div>
          ) : teamView && teamView.team.length > 0 ? (
            <div className="grid grid-cols-5 gap-1">
              {teamView.team.map((unit) => (
                <MiniCard
                  key={unit.userCardId}
                  unit={unit}
                  width="w-full"
                  showName={false}
                  bare
                />
              ))}
            </div>
          ) : teamError ? (
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-destructive/70">
              {t('combat:towerList.teamLoadError')}
            </span>
          ) : (
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-text-light/50">
              {t('combat:towerList.noTeam')}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
