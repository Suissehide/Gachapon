import {
  ChevronsDown,
  ChevronsUp,
  CircleHelp,
  Flag,
  HeartPulse,
  Hourglass,
  type LucideIcon,
  Skull,
  Sparkles,
  Swords,
  UserPlus,
  WandSparkles,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import type { GridLogEntry, GridUnit } from '../../../api/combat.api.ts'
import {
  type CardElement,
  ELEMENT_COLOR,
} from '../../../constants/card.constant.ts'
import { cn } from '../../../libs/utils.ts'
import { Button } from '../../ui/button.tsx'
import {
  battleLogLines,
  type LogLine,
  roundPct,
  type Who,
} from './battleLog.ts'
import { STATUS_ICON } from './statusIcons.ts'

const SIDE_TEXT = { A: 'text-emerald-600', B: 'text-rose-500' } as const

const KIND_ICON: Record<LogLine['kind'], LucideIcon> = {
  attack: Swords,
  damage: Sparkles,
  cast: WandSparkles,
  heal: HeartPulse,
  status: CircleHelp,
  death: Skull,
  summon: UserPlus,
  revive: HeartPulse,
  win: Flag,
  timeout: Hourglass,
}

/** 83 400 ms → « 1:23 ». */
const clock = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Le nom d'une unité, à la couleur de son camp, précédé de son élément. */
function Name({ who }: { who: Who }) {
  const color = who.element
    ? ELEMENT_COLOR[who.element as CardElement]
    : undefined
  return (
    <b className={SIDE_TEXT[who.side]}>
      {color && (
        <span
          aria-hidden
          className="mr-1 inline-block h-2 w-2 rounded-full align-middle"
          style={{ backgroundColor: color }}
        />
      )}
      {who.name}
    </b>
  )
}

/** Ce qu'une ligne raconte, après son icône. */
function Line({ line }: { line: LogLine }) {
  const { t, i18n } = useTranslation('combat')
  if (line.kind === 'win' || line.kind === 'timeout') {
    return (
      <b className="text-text">
        {line.kind === 'timeout'
          ? t('grid.log.timeout')
          : t(`grid.log.win.${line.side ?? 'A'}`)}
      </b>
    )
  }
  if (line.kind === 'status' && line.target) {
    const key = `combat:grid.status.${line.status}`
    const label = i18n.exists(key) ? t(key) : line.status
    return (
      <>
        <Name who={line.target} />{' '}
        <span
          className={cn(
            'rounded bg-border/60 px-1 py-px font-bold text-text',
            line.resisted && 'line-through opacity-60',
          )}
        >
          {label}
          {line.pct !== undefined && ` ${roundPct(line.pct)} %`}
          {line.amount !== undefined && ` ${line.amount}`}
        </span>
        {line.resisted && ` ${t('grid.log.resisted')}`}
      </>
    )
  }
  // Un dégât de brûlure, de renvoi ou de bombe se nomme par ce qui l'inflige.
  const verb =
    line.kind === 'cast' && !line.spell
      ? 'grid.log.castPlain'
      : line.kind === 'damage' && line.via && line.via !== 'SPELL'
        ? `grid.log.via.${line.via}`
        : `grid.log.${line.kind}`
  const Edge = line.edge === 'strong' ? ChevronsUp : ChevronsDown
  return (
    <>
      {line.actor && <Name who={line.actor} />} {t(verb)}{' '}
      {line.spell && <i className="font-semibold text-text">{line.spell}</i>}
      {line.target && <Name who={line.target} />}
      {line.amount !== undefined && (
        <b
          className={cn(
            'ml-1 tabular-nums',
            line.kind === 'heal' ? 'text-emerald-600' : 'text-text',
          )}
        >
          {line.kind === 'heal' ? '+' : '−'}
          {line.amount}
          {line.crit && ` ${t('grid.log.crit')}`}
        </b>
      )}
      {line.edge && (
        <Edge
          role="img"
          aria-label={t(`grid.log.edge.${line.edge}`)}
          className={cn(
            'ml-0.5 inline h-3 w-3',
            line.edge === 'strong' ? 'text-emerald-600' : 'text-rose-500',
          )}
        />
      )}
    </>
  )
}

function LineIcon({ line }: { line: LogLine }) {
  const Icon =
    (line.kind === 'status' && STATUS_ICON[line.status ?? '']?.[0]) ||
    (line.kind === 'damage' && line.via && STATUS_ICON[line.via]?.[0]) ||
    KIND_ICON[line.kind]
  return <Icon aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0 text-text" />
}

type Props = {
  log: GridLogEntry[]
  teamA: GridUnit[]
  teamB: GridUnit[]
  elapsedMs: number
  onClose: () => void
  className?: string
}

/** Le journal du combat, à côté du plateau : il suit la lecture du combat. */
export function BattleLogPanel({
  log,
  teamA,
  teamB,
  elapsedMs,
  onClose,
  className,
}: Props) {
  const { t } = useTranslation('combat')
  const lines = useMemo(
    () => battleLogLines(log, teamA, teamB, elapsedMs),
    [log, teamA, teamB, elapsedMs],
  )
  // La dernière ligne reste visible à mesure que le combat avance.
  const list = useRef<HTMLOListElement>(null)
  const count = lines.length
  useEffect(() => {
    if (count > 0) {
      list.current?.scrollTo({ top: list.current.scrollHeight })
    }
  }, [count])

  return (
    <aside
      className={cn(
        'flex flex-col overflow-hidden rounded-2xl border border-border bg-card',
        className,
      )}
    >
      <div className="flex items-center justify-between border-b border-border py-1.5 pr-1.5 pl-3">
        <span className="font-display text-sm font-bold text-text">
          {t('grid.log.title')}
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onClose}
          aria-label={t('grid.log.close')}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
      <ol
        ref={list}
        className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-3 py-2 text-xs text-text-light"
      >
        {lines.length === 0 && <li>{t('grid.log.empty')}</li>}
        {lines.map((line) => (
          <li key={line.id} className="flex gap-1.5">
            <span className="w-7 shrink-0 tabular-nums text-text-light/60">
              {clock(line.t)}
            </span>
            <LineIcon line={line} />
            <span className="min-w-0">
              <Line line={line} />
            </span>
          </li>
        ))}
      </ol>
    </aside>
  )
}
