import {
  Bomb,
  CircleHelp,
  Flame,
  HeartPulse,
  type LucideIcon,
  Move,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Target,
  Users,
  Zap,
} from 'lucide-react'

import { cn } from '../../../libs/utils.ts'
import { spellLineParts } from './spellLines.ts'
import { STATUS_ICON } from './statusIcons.ts'

type Tone = 'damage' | 'care' | 'buff' | 'debuff' | 'neutral'

const TONE: Record<Tone, string> = {
  damage: 'bg-rose-600',
  care: 'bg-emerald-600',
  buff: 'bg-sky-600',
  debuff: 'bg-violet-600',
  neutral: 'bg-foreground/55',
}

const LOOK: Record<string, [LucideIcon, Tone]> = {
  READY: [Zap, 'buff'],
  SHAPE: [Target, 'neutral'],
  DAMAGE: [Swords, 'damage'],
  DAMAGE_MAX_HP: [Swords, 'damage'],
  DOT: [Flame, 'damage'],
  BOMB: [Bomb, 'damage'],
  EXECUTE: [Skull, 'damage'],
  HEAL: [HeartPulse, 'care'],
  REVIVE: [HeartPulse, 'care'],
  SHIELD: [Shield, 'buff'],
  CLEANSE: [Sparkles, 'care'],
  DISPEL: [Sparkles, 'debuff'],
  STEAL_BUFFS: [Sparkles, 'debuff'],
  LEAP: [Move, 'neutral'],
  SWAP: [Move, 'neutral'],
  PUSH: [Move, 'debuff'],
  PULL: [Move, 'debuff'],
  ENERGY_GIVE: [Zap, 'buff'],
  ENERGY_DRAIN: [Zap, 'debuff'],
  SUMMON: [Users, 'neutral'],
}

const BUFF_STATUSES = new Set([
  'ATK_UP',
  'DEF_UP',
  'SPD_UP',
  'IMMUNITY',
  'INVINCIBLE',
  'ENDURE',
  'REGEN',
  'COUNTER',
  'REFLECT',
])

function lookOf(kind: string): [LucideIcon, Tone] {
  if (kind.startsWith('STATUS:')) {
    const status = kind.slice('STATUS:'.length)
    return [
      STATUS_ICON[status]?.[0] ?? CircleHelp,
      BUFF_STATUSES.has(status) ? 'buff' : 'debuff',
    ]
  }
  return LOOK[kind] ?? [CircleHelp, 'neutral']
}

type Props = {
  lines: string[]
  /** Nature de chaque ligne, dans le même ordre. */
  kinds?: string[]
  /** Natures dont l'effet se joue en ce moment : leur ligne s'allume. */
  active?: ReadonlySet<string>
  /** Posé sur une scène sombre : texte clair. */
  dark?: boolean
  className?: string
}

/**
 * Ce que fait un sort, une ligne par effet : une pastille dit sa nature
 * (dégâts, soin, bonus, malus), les chiffres ressortent, le destinataire est
 * mis à part.
 */
export function SpellLines({ lines, kinds, active, dark, className }: Props) {
  return (
    <ul className={cn('flex flex-col gap-1', className)}>
      {lines.map((line, i) => {
        const kind = kinds?.[i] ?? ''
        const [Icon, tone] = lookOf(kind)
        const parts = spellLineParts(line)
        return (
          <li
            key={line}
            className={cn(
              '-mx-1.5 flex items-start gap-2 rounded-lg px-1.5 py-1 transition-colors duration-200',
              active?.has(kind) && (dark ? 'bg-white/20' : 'bg-primary/15'),
            )}
          >
            <span
              className={cn(
                'mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-white',
                TONE[tone],
              )}
            >
              <Icon className="h-3 w-3" strokeWidth={2.5} />
            </span>
            <span
              className={cn(
                'min-w-0 text-[13px] leading-snug',
                dark ? 'text-white/80' : 'text-text-light',
              )}
            >
              {parts.condition && (
                <span className="italic">{parts.condition} </span>
              )}
              {parts.body.map((part) =>
                part.strong ? (
                  <b
                    key={part.text}
                    className={cn(
                      'font-bold whitespace-nowrap tabular-nums',
                      dark ? 'text-white' : 'text-text',
                    )}
                  >
                    {part.text}
                  </b>
                ) : (
                  part.text
                ),
              )}
              {parts.recipient && (
                <span
                  className={cn(
                    'ml-1.5 rounded px-1 py-px text-[11px] font-semibold whitespace-nowrap',
                    dark ? 'bg-white/20 text-white' : 'bg-border/60 text-text',
                  )}
                >
                  {parts.recipient}
                </span>
              )}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
