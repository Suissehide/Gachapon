// L'habillage d'une unité, en HTML par-dessus la scène pour rester net :
// jauges, pastilles de statut, nombres et annonces.
import {
  CircleHelp,
  HeartPulse,
  Megaphone,
  Shield,
  ShieldOff,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { ARCHETYPE_ICONS } from '../../../../constants/archetypes.constant.ts'
import { cn } from '../../../../libs/utils.ts'
import { STAT_DEFS } from '../../../shared/tcg-card/config.ts'
import {
  type CardStats,
  STAT_ICONS,
} from '../../../shared/tcg-card/TcgCardFace.tsx'
import type { Fighter, FxEvent } from '../replay.ts'
import { STATUS_ICON } from '../statusIcons.ts'
import {
  elementColor,
  type FloatFx,
  RESIST_COLOR,
  SHIELD_COLOR,
  statusColor,
  type TagFx,
} from './choreography.ts'
import { SIDE_COLOR } from './figure.tsx'

export const TAUNT_COLOR = '#f97316'

const FLOAT_STYLE: Record<FxEvent['kind'], { color: string; stroke: string }> =
  {
    damage: { color: '#ffffff', stroke: '#be123c' },
    absorb: { color: '#e0f2fe', stroke: '#0369a1' },
    heal: { color: '#d1fae5', stroke: '#047857' },
    shield: { color: '#e0f2fe', stroke: '#0369a1' },
  }
const FLOAT_ICON = { heal: HeartPulse, shield: Shield, absorb: ShieldOff }

function floatSize(fx: FloatFx): string {
  if (fx.big) {
    return 'text-[30px]'
  }
  return fx.crit ? 'text-[24px]' : 'text-[18px]'
}

function FloatLabel({ fx }: { fx: FloatFx }) {
  const style = fx.crit
    ? { color: '#fde68a', stroke: '#92400e' }
    : FLOAT_STYLE[fx.kind]
  const Icon = fx.kind === 'damage' ? null : FLOAT_ICON[fx.kind]
  const gains = fx.kind === 'heal' || fx.kind === 'shield'
  return (
    <span
      className={cn(
        'absolute bottom-full left-1/2 inline-flex items-center gap-0.5 whitespace-nowrap font-display font-extrabold tabular-nums',
        floatSize(fx),
      )}
      style={{
        color: style.color,
        WebkitTextStroke: `4px ${style.stroke}`,
        paintOrder: 'stroke fill',
        marginLeft: (fx.slot - 1) * 26,
        animation: `gridPop 1200ms ${fx.delayMs}ms ease-out both`,
      }}
    >
      {Icon && (
        <Icon
          className="h-[0.7em] w-[0.7em]"
          style={{ color: style.stroke }}
          strokeWidth={3}
        />
      )}
      {gains ? '+' : '-'}
      {fx.value}
      {fx.crit && '!'}
    </span>
  )
}

/**
 * Le statut posé s'annonce en tampon sur l'unité, puis descend se ranger dans
 * sa pastille, sous la jauge : on voit ce qui vient d'arriver, et où le retrouver.
 */
function StatusTag({ tag }: { tag: TagFx }) {
  const { t } = useTranslation('combat')
  const [Icon, Trend] = STATUS_ICON[tag.status] ?? [CircleHelp]
  const tone = tag.resisted ? RESIST_COLOR : statusColor(tag.status)
  const label = t(`grid.status.${tag.status}`, tag.status)
  return (
    <span
      className={cn(
        'grid-stamp absolute top-full left-1/2 flex items-center gap-1 whitespace-nowrap rounded-full border-2 border-white py-0.5 pr-2 pl-0.5 font-display text-[13px] leading-none font-extrabold text-white shadow-[0_3px_10px_rgba(27,23,38,0.45)]',
        tag.resisted && 'resisted',
      )}
      style={{
        backgroundColor: tone,
        marginTop: 26 + tag.stack * 25,
        animationDelay: `${tag.delayMs}ms`,
        animationDuration: `${tag.durMs}ms`,
      }}
    >
      <span
        className="flex h-[18px] items-center justify-center rounded-full bg-white px-[3px]"
        style={{ color: tone }}
      >
        <Icon className="h-3 w-3" strokeWidth={3} />
        {Trend && <Trend className="-ml-px h-3 w-3" strokeWidth={3.5} />}
      </span>
      {tag.resisted ? (
        <>
          <span className="line-through decoration-2 opacity-70">{label}</span>
          {t('grid.resisted')}
        </>
      ) : (
        label
      )}
    </span>
  )
}

/** Ce qui s'annonce au-dessus de l'unité : nombres et tampons de statut. */
export function UnitFx({ floats, tags }: { floats: FloatFx[]; tags: TagFx[] }) {
  return (
    <div className="relative h-4 w-[5.5rem]">
      {floats.map((fx) => (
        <FloatLabel key={fx.id} fx={fx} />
      ))}
      {tags.map((tag) => (
        <StatusTag key={tag.id} tag={tag} />
      ))}
    </div>
  )
}

/** La jauge de l'unité et ses pastilles, à ses pieds. */
export function UnitHud({
  fighter,
  floats,
  placing,
}: {
  fighter: Fighter
  floats: FloatFx[]
  placing: boolean
}) {
  const { t } = useTranslation('combat')
  // Archétype dans une pastille à la couleur de l'élément.
  const Icon = ARCHETYPE_ICONS[fighter.archetype]
  const badge = (
    <span
      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white text-white shadow-[0_2px_6px_rgba(27,23,38,0.35)]"
      style={{ backgroundColor: elementColor(fighter) }}
    >
      <Icon className="h-3 w-3" strokeWidth={2.5} />
    </span>
  )
  // Au placement, rien ne se joue encore : on montre le niveau, pas les PV.
  if (placing) {
    return (
      <div className="flex items-center gap-1">
        {badge}
        {/* Un monstre n'a pas de niveau : sa pastille suffit. */}
        {fighter.level !== undefined && (
          <div className="whitespace-nowrap rounded-full border border-white bg-[#1b1726] px-2 py-0.5 font-display text-[11px] font-extrabold text-white shadow-[0_2px_6px_rgba(27,23,38,0.35)]">
            {t('grid.level', { level: fighter.level })}
          </div>
        )}
      </div>
    )
  }
  // Le bouclier se lit déjà sur la barre de PV : pas de pastille pour lui.
  const chips = fighter.statuses.filter((st) => st.id !== 'SHIELD')
  // Le bouclier prolonge la barre : PV et bouclier partagent la même échelle.
  const scale = Math.max(fighter.maxHp, fighter.hp + fighter.shield)
  // Le journal est en avance sur l'image : la jauge attend que le coup porte.
  const wait = floats[floats.length - 1]?.delayMs ?? 0
  return (
    <div className="relative flex w-[5.5rem] items-center gap-1">
      {fighter.alive && chips.some((s) => s.id === 'TAUNT') && (
        // La provocation change la cible : elle se lit de loin, pas en pastille.
        <span
          className="absolute bottom-full left-1/2 mb-1 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-white px-1.5 py-px font-display text-[10px] font-extrabold whitespace-nowrap text-white shadow-[0_2px_6px_rgba(27,23,38,0.4)]"
          style={{ backgroundColor: TAUNT_COLOR }}
        >
          <Megaphone className="h-[10px] w-[10px]" strokeWidth={2.75} />
          {t('grid.status.TAUNT')}
        </span>
      )}
      {fighter.alive && chips.length > 0 && (
        <div className="absolute top-full left-0 mt-0.5 flex w-max max-w-[6rem] flex-wrap gap-0.5">
          {chips.map((s) => {
            const [StatusIcon, Trend] = STATUS_ICON[s.id] ?? [CircleHelp]
            return (
              // Clé par échéance : un statut reposé rejoue son entrée.
              <span
                key={`${s.id}:${s.until}`}
                role="img"
                aria-label={t(`grid.status.${s.id}`, s.id)}
                className="grid-chip flex h-[17px] items-center rounded-[5px] border border-white px-[2px] text-white shadow-[0_1px_3px_rgba(27,23,38,0.35)]"
                style={{ backgroundColor: statusColor(s.id) }}
              >
                <StatusIcon className="h-[11px] w-[11px]" strokeWidth={2.75} />
                {Trend && (
                  <Trend
                    className="-ml-px h-[10px] w-[10px]"
                    strokeWidth={3.5}
                  />
                )}
              </span>
            )
          })}
        </div>
      )}
      <div
        className="flex min-w-0 flex-1 items-center gap-1"
        // À la mort, la jauge se vide sous les yeux avant de s'effacer.
        style={
          fighter.alive
            ? undefined
            : { animation: `gridOut 250ms ${wait + 250}ms ease-in both` }
        }
      >
        {badge}
        <div className="flex min-w-0 flex-1 flex-col gap-px rounded-[5px] bg-[#1b1726] p-[2px] shadow-[0_2px_6px_rgba(27,23,38,0.35)]">
          <div className="flex h-[7px] overflow-hidden rounded-[3px] bg-white/15">
            <div
              className="h-full transition-[width] duration-300"
              style={{
                width: `${(fighter.hp / scale) * 100}%`,
                transitionDelay: `${wait}ms`,
                backgroundColor: SIDE_COLOR[fighter.side],
              }}
            />
            <div
              className="h-full transition-[width] duration-300"
              style={{
                width: `${(fighter.shield / scale) * 100}%`,
                transitionDelay: `${wait}ms`,
                backgroundColor: SHIELD_COLOR,
              }}
            />
          </div>
          <div className="h-[3px] overflow-hidden rounded-[2px] bg-white/15">
            <div
              className={cn(
                'h-full bg-primary transition-[width] duration-300',
                fighter.energy >= 100 && 'bg-white',
              )}
              style={{ width: `${fighter.energy}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export function UnitStats({ stats }: { stats: CardStats }) {
  return (
    <div className="absolute top-0 left-full ml-2 flex flex-col gap-0.5 rounded-md border border-border bg-card px-2 py-1 shadow-[0_2px_6px_rgba(27,23,38,0.35)]">
      {STAT_DEFS.map(({ key, color }) => {
        const Icon = STAT_ICONS[key]
        return (
          <span
            key={key}
            className="flex items-center gap-1 font-display text-[11px] font-extrabold whitespace-nowrap text-text tabular-nums"
          >
            <Icon
              className="h-3 w-3"
              style={{ color }}
              fill="currentColor"
              strokeWidth={2.5}
            />
            {stats[key].toLocaleString()}
          </span>
        )
      })}
    </div>
  )
}
