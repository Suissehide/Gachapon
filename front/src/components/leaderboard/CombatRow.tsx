import { Link } from '@tanstack/react-router'
import { ChevronDown, ChevronRight, Swords } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  ELEMENT_COLOR,
  ELEMENT_ICON,
  ELEMENT_LABELS,
} from '../../constants/card.constant.ts'
import {
  type CombatEntry,
  formatCampaignProgress,
} from '../../constants/leaderboard.constant'
import { currentLocale } from '../../i18n/index.ts'
import { cn, formatNumber } from '../../libs/utils'
import { TcgCardFace } from '../shared/tcg-card/TcgCardFace.tsx'
import { Button } from '../ui/button.tsx'
import { Tooltip } from '../ui/tooltip.tsx'
import { ProgressBar } from './ProgressBar'
import { leaderRowSurface, RowIdentity } from './RowIdentity'

const LABEL_CLASS =
  'font-mono text-[10px] tracking-[0.12em] text-[rgba(27,23,38,0.6)]'

/**
 * Ligne du classement Combats : la campagne et la force, ce qui fait le rang.
 * Un clic déplie le reste : les quatre tours et l'équipe de campagne.
 */
export function CombatRow({
  entry,
  isMe,
}: {
  entry: CombatEntry
  isMe: boolean
}) {
  const { t } = useTranslation('leaderboard')
  const [open, setOpen] = useState(false)
  const detailsId = useId()

  return (
    <div className={leaderRowSurface(isMe)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? detailsId : undefined}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'grid w-full cursor-pointer items-center gap-x-3 gap-y-3 rounded-[15px] p-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-info sm:gap-x-5 sm:p-[16px_22px]',
          'grid-cols-[40px_minmax(0,1fr)_18px] md:grid-cols-[48px_minmax(190px,1fr)_minmax(180px,320px)_150px_18px]',
        )}
      >
        <RowIdentity entry={entry} isMe={isMe} />
        {/* Au téléphone, campagne et force passent sous le joueur : son nom garde
            la place. Au-delà, chacune a sa colonne. */}
        <span className="flex items-end gap-5 max-md:order-last max-md:col-span-full md:contents">
          <span className="block min-w-0 flex-1">
            <ProgressBar
              variant="combat"
              value={
                entry.maxPalier > 0 ? (entry.palier / entry.maxPalier) * 100 : 0
              }
              label={t('leaderRow.tierReachedLabel')}
              displayValue={formatCampaignProgress(entry)}
            />
          </span>
          <span className="flex flex-col items-end gap-[2px]">
            <span className="inline-flex items-center gap-[5px] whitespace-nowrap font-display text-[20px] font-extrabold leading-none tabular-nums text-[#ea580c] sm:text-[26px]">
              <Swords className="h-4 w-4 text-[#f59e0b] sm:h-[18px] sm:w-[18px]" />
              {formatNumber(entry.combatPower, currentLocale())}
            </span>
            <span className="font-mono text-[9px] tracking-[0.12em] text-[rgba(27,23,38,0.5)] max-sm:sr-only">
              {t('leaderRow.teamPowerLabel')}
            </span>
          </span>
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            'h-[18px] w-[18px] text-[rgba(27,23,38,0.5)] transition-transform duration-200 motion-reduce:transition-none',
            open && 'rotate-180',
          )}
        />
      </button>
      {open && <CombatDetails id={detailsId} entry={entry} />}
    </div>
  )
}

function CombatDetails({ id, entry }: { id: string; entry: CombatEntry }) {
  const { t } = useTranslation('leaderboard')
  const floors = entry.towers.reduce((n, x) => n + x.highestFloor, 0)
  const maxFloors = entry.towers.reduce((n, x) => n + x.totalFloors, 0)
  return (
    <div
      id={id}
      className="grid gap-x-8 gap-y-5 border-t border-[rgba(27,23,38,0.08)] p-4 md:grid-cols-[1fr_auto] md:p-[18px_22px_18px_90px]"
    >
      <div className="flex flex-col gap-3">
        <div className={cn(LABEL_CLASS, 'flex justify-between')}>
          <span>{t('leaderRow.towersLabel')}</span>
          <span className="tabular-nums">
            {floors}/{maxFloors}
          </span>
        </div>
        <ul className="grid grid-cols-4 gap-3">
          {entry.towers.map((tower) => (
            <TowerGauge key={tower.element} tower={tower} />
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-3 md:col-start-2 md:row-span-2 md:row-start-1">
        <span className={LABEL_CLASS}>{t('leaderRow.campaignTeamLabel')}</span>
        {entry.teamCards.length === 0 ? (
          <span className="text-sm text-[rgba(27,23,38,0.6)]">
            {t('leaderRow.noTeam')}
          </span>
        ) : (
          <ul className="flex gap-2">
            {entry.teamCards.map((card) => {
              const label = t('leaderRow.cardTooltip', {
                name: card.name,
                level: card.level,
              })
              return (
                <Tooltip key={card.userCardId} content={label} side="top">
                  <li className="relative aspect-[2/3] w-full max-w-[64px] md:w-[64px]">
                    <span className="sr-only">{label}</span>
                    <TcgCardFace
                      rarity={card.rarity}
                      name={card.name}
                      setName=""
                      imageUrl={card.imageUrl}
                      variant={card.variant}
                      isOwned
                      compact
                      showName={false}
                    />
                  </li>
                </Tooltip>
              )
            })}
          </ul>
        )}
      </div>

      <Button
        asChild
        variant="outline"
        size="sm"
        className="self-end justify-self-start"
      >
        <Link
          to="/profile/$username"
          params={{ username: entry.user.username }}
        >
          {t('leaderRow.viewProfile')}
          <ChevronRight className="h-4 w-4" />
        </Link>
      </Button>
    </div>
  )
}

function TowerGauge({ tower }: { tower: CombatEntry['towers'][number] }) {
  const Icon = ELEMENT_ICON[tower.element]
  const element = ELEMENT_LABELS[tower.element]
  const started = tower.highestFloor > 0
  return (
    <Tooltip content={element} side="top">
      <li>
        <span className="flex items-center gap-1.5">
          <Icon
            aria-hidden
            className={cn(
              'h-4 w-4 shrink-0',
              !started && 'text-[rgba(27,23,38,0.35)]',
            )}
            style={
              started ? { color: ELEMENT_COLOR[tower.element] } : undefined
            }
          />
          <span className="sr-only">{element}</span>
          <span
            className={cn(
              'font-display text-[16px] font-extrabold leading-none tabular-nums',
              started ? 'text-[#1b1726]' : 'text-[rgba(27,23,38,0.6)]',
            )}
          >
            {tower.highestFloor}
          </span>
        </span>
        <span
          aria-hidden
          className="mt-[7px] block h-1.5 overflow-hidden rounded bg-[rgba(27,23,38,0.07)]"
        >
          <span
            className="block h-full rounded"
            style={{
              width: `${(tower.highestFloor / tower.totalFloors) * 100}%`,
              background: ELEMENT_COLOR[tower.element],
            }}
          />
        </span>
      </li>
    </Tooltip>
  )
}
