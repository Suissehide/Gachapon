import {
  Crosshair,
  type LucideIcon,
  ShieldHalf,
  SlidersHorizontal,
  Swords,
  Wand2,
  Wind,
  Zap,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { archetypeName } from '../../../constants/archetypes.constant.ts'
import type { CardArchetype } from '../../../constants/card.constant.ts'
import { cn } from '../../../libs/utils.ts'
import { statColorVar } from '../../../utils/cardStats.ts'
import {
  BUILD_IDS,
  type BuildId,
  LAB_STATS,
  type LabStat,
  MAX_TARGETS,
} from '../../../utils/equipWorkshop.ts'
import { Button } from '../../ui/button.tsx'
import { Card } from '../../ui/card.tsx'
import { SegmentedControl } from '../../ui/segmentedControl.tsx'
import { KICKER, PANEL, STAT_LABEL } from './workshopShared.ts'

const BUILD_ICONS: Record<BuildId, LucideIcon> = {
  advised: Zap,
  damage: Swords,
  crit: Crosshair,
  survival: ShieldHalf,
  speed: Wind,
  custom: SlidersHorizontal,
}

const CHIP =
  'inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-semibold'

const dotStyle = (k: LabStat) =>
  ({ '--c': statColorVar(k) }) as React.CSSProperties

/** Stats du build : lues seules, ou à choisir pour le build personnalisé. */
function BuildStats({
  build,
  useful,
  targets,
  onToggleTarget,
}: {
  build: BuildId
  useful: LabStat[]
  targets: LabStat[]
  onToggleTarget: (k: LabStat) => void
}) {
  if (build !== 'custom') {
    return useful.map((k) => (
      <span
        key={k}
        style={dotStyle(k)}
        className={cn(
          CHIP,
          'border-transparent bg-[color-mix(in_oklab,var(--c)_10%,white)] text-text',
        )}
      >
        <i className="h-1.5 w-1.5 rounded-full bg-[var(--c)]" />
        {STAT_LABEL[k]}
      </span>
    ))
  }
  return LAB_STATS.map((k) => {
    const rank = targets.indexOf(k)
    return (
      <Button
        key={k}
        variant="transparent"
        size="bare"
        aria-pressed={rank >= 0}
        style={dotStyle(k)}
        onClick={() => onToggleTarget(k)}
        className={cn(
          CHIP,
          'max-sm:h-9',
          rank >= 0
            ? 'border-[var(--c)] bg-[color-mix(in_oklab,var(--c)_10%,white)] text-text'
            : 'bg-[rgba(27,23,38,0.05)] text-text-light hover:bg-[rgba(27,23,38,0.09)] hover:text-text',
        )}
      >
        {rank >= 0 ? (
          <em className="grid h-4 w-4 place-items-center rounded-full bg-[var(--c)] font-mono text-[10px] font-bold not-italic text-white">
            {rank + 1}
          </em>
        ) : (
          <i className="h-1.5 w-1.5 rounded-full bg-[var(--c)]" />
        )}
        {STAT_LABEL[k]}
      </Button>
    )
  })
}

/**
 * Le build que l'on cherche. Il décide seul du tri « Gain », du gain affiché
 * sur chaque pièce et de l'équipement conseillé.
 */
export function BuildBar({
  archetype,
  build,
  useful,
  targets,
  busy,
  onBuild,
  onToggleTarget,
  onAdvice,
}: {
  archetype: CardArchetype
  build: BuildId
  useful: LabStat[]
  targets: LabStat[]
  busy: boolean
  onBuild: (build: BuildId) => void
  onToggleTarget: (k: LabStat) => void
  onAdvice: () => void
}) {
  const { t } = useTranslation('collection')
  return (
    <Card className={cn(PANEL, 'flex flex-col gap-3 p-4')}>
      <div className="flex flex-wrap items-center gap-3">
        <span className={KICKER}>{t('collection:workshop.build.title')}</span>
        <SegmentedControl
          options={BUILD_IDS.map((id) => {
            const Icon = BUILD_ICONS[id]
            return {
              value: id,
              label: t(`collection:workshop.build.name.${id}`),
              icon: <Icon className="h-4 w-4 shrink-0" />,
            }
          })}
          value={build}
          onChange={onBuild}
          className="max-sm:order-last max-sm:flex max-sm:w-full max-sm:overflow-x-auto"
          optionClassName="shrink-0 whitespace-nowrap max-sm:h-10"
        />
        <Button
          variant="amberSoft"
          size="sm"
          disabled={busy}
          onClick={onAdvice}
          className="ml-auto"
        >
          <Wand2 className="h-4 w-4" />
          {t('collection:workshop.adviceTitle')}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p
          className={cn(
            'text-[13px] text-text-light',
            build !== 'custom' && 'max-sm:hidden',
          )}
        >
          {t(`collection:workshop.build.hint.${build}`, {
            max: MAX_TARGETS,
            role: archetypeName(archetype),
          })}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <BuildStats
            build={build}
            useful={useful}
            targets={targets}
            onToggleTarget={onToggleTarget}
          />
        </div>
      </div>
    </Card>
  )
}
