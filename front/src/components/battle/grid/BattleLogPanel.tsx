import { ScrollText, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { GridLogEntry, GridUnit } from '../../../api/combat.api.ts'
import { cn } from '../../../libs/utils.ts'
import { Button } from '../../ui/button.tsx'
import { battleLogLines, type LogLine } from './battleLog.ts'

const SIDE_TEXT = { A: 'text-emerald-600', B: 'text-rose-500' } as const

/** 83 400 ms → « 1:23 ». */
const clock = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function Name({ who }: { who: NonNullable<LogLine['actor']> }) {
  return <b className={SIDE_TEXT[who.side]}>{who.name}</b>
}

function Line({ line }: { line: LogLine }) {
  const { t } = useTranslation('combat')
  if (line.kind === 'win' || line.kind === 'timeout') {
    return (
      <b className="text-text">
        {line.kind === 'timeout'
          ? t('grid.log.timeout')
          : t(`grid.log.win.${line.side ?? 'A'}`)}
      </b>
    )
  }
  return (
    <>
      {line.actor && <Name who={line.actor} />}{' '}
      {/* Un sort sans nom connu : « lance son sort ». */}
      {t(
        line.kind === 'cast' && !line.spell
          ? 'grid.log.castPlain'
          : `grid.log.${line.kind}`,
      )}{' '}
      {line.spell && <i>{line.spell}</i>}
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
    </>
  )
}

type Props = {
  log: GridLogEntry[]
  teamA: GridUnit[]
  teamB: GridUnit[]
  elapsedMs: number
}

/** Le journal du combat : replié par défaut, il s'ouvre sur la droite du plateau. */
export function BattleLogPanel({ log, teamA, teamB, elapsedMs }: Props) {
  const { t } = useTranslation('combat')
  const [open, setOpen] = useState(false)
  const lines = useMemo(
    () => (open ? battleLogLines(log, teamA, teamB, elapsedMs) : []),
    [open, log, teamA, teamB, elapsedMs],
  )
  // La dernière ligne reste visible à mesure que le combat avance.
  const list = useRef<HTMLOListElement>(null)
  const count = lines.length
  useEffect(() => {
    if (count > 0) {
      list.current?.scrollTo({ top: list.current.scrollHeight })
    }
  }, [count])

  if (!open) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="absolute right-3 bottom-3 z-40 gap-1.5"
      >
        <ScrollText className="h-4 w-4" />
        {t('grid.log.title')}
      </Button>
    )
  }
  return (
    <aside className="absolute inset-y-3 right-3 z-40 flex w-64 max-w-[70%] flex-col overflow-hidden rounded-xl border border-border bg-card/95 shadow-lg">
      <div className="flex items-center justify-between border-b border-border py-1.5 pr-1.5 pl-3">
        <span className="font-display text-sm font-bold text-text">
          {t('grid.log.title')}
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setOpen(false)}
          aria-label={t('grid.log.close')}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
      <ol
        ref={list}
        className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-2 text-xs text-text-light"
      >
        {lines.length === 0 && <li>{t('grid.log.empty')}</li>}
        {lines.map((line) => (
          <li key={line.id} className="flex gap-2">
            <span className="shrink-0 tabular-nums text-text-light/60">
              {clock(line.t)}
            </span>
            <span>
              <Line line={line} />
            </span>
          </li>
        ))}
      </ol>
    </aside>
  )
}
