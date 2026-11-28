// Écran de mise au point du combat à placement (façon AFK Journey), avec des
// cartes à la place de modèles 3D. Le combat est calculé par le moteur sur
// grille côté serveur (POST /combat/grid/debug, réservé aux administrateurs) ;
// la page place les équipes puis rejoue le journal.
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import {
  HeartPulse,
  Play,
  RotateCcw,
  Shield,
  Swords,
  Users,
  Zap,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { CollectionApi } from '../api/collection.api.ts'
import type { GridBattleBase, GridUnit } from '../api/combat.api.ts'
import { GridBattle } from '../components/battle/gridProto/GridBattle.tsx'
import { GridBattleScene } from '../components/battle/gridProto/GridBattleScene.tsx'
import { GridTeamPopup } from '../components/battle/gridProto/GridTeamPopup.tsx'
import {
  type Cell,
  cell,
  type Fighter,
  makeFighter,
  type Side,
  toAxial,
  type Unit,
} from '../components/battle/gridProto/replay.ts'
import { PageHeader } from '../components/shared/PageHeader.tsx'
import { PageShell } from '../components/shared/PageShell.tsx'
import { TcgCardFace } from '../components/shared/tcg-card/TcgCardFace.tsx'
import { Button } from '../components/ui/button.tsx'
import { SegmentedControl } from '../components/ui/segmentedControl.tsx'
import type { CardArchetype } from '../constants/card.constant.ts'
import { currentLocale } from '../i18n/index.ts'
import { cn } from '../libs/utils.ts'
import { useGridDebugBattle } from '../queries/useGridDebugBattle.ts'
import { useAuthStore } from '../stores/auth.store.ts'

export const Route = createFileRoute('/dev-combat-grid')({
  component: DevCombatGrid,
})

const ALLY_ARCHETYPES: CardArchetype[] = [
  'TANK',
  'FIGHTER',
  'MAGE',
  'RANGER',
  'SUPPORT',
]
const ENEMY_ARCHETYPES: CardArchetype[] = [
  'TANK',
  'FIGHTER',
  'ASSASSIN',
  'MAGE',
  'RANGER',
]
const DEFAULT_ALLY_CELLS = [
  cell(2, 2),
  cell(2, 4),
  cell(1, 3),
  cell(0, 2),
  cell(0, 4),
]
const ENEMY_FORMATIONS = {
  wall: {
    cells: [cell(4, 2), cell(4, 4), cell(5, 3), cell(6, 2), cell(6, 4)],
  },
  spear: {
    cells: [cell(4, 3), cell(5, 2), cell(5, 4), cell(6, 3), cell(6, 5)],
  },
  ambush: {
    cells: [cell(4, 1), cell(4, 6), cell(5, 1), cell(5, 5), cell(6, 3)],
  },
  // Le boss (BOSS_INDEX) devant, deux sbires derrière.
  boss: {
    cells: [cell(5, 2), cell(4, 3), cell(5, 4)],
  },
} as const
type Formation = keyof typeof ENEMY_FORMATIONS
const BOSS_INDEX = 1

type Phase = 'placement' | 'fight' | 'done'

const IDLE_FRAME = { tick: 0, fx: null }

const LEGEND = [
  { icon: Swords, key: 'damage', color: '#be123c' },
  { icon: Zap, key: 'crit', color: '#b45309' },
  { icon: HeartPulse, key: 'heal', color: '#047857' },
  { icon: Shield, key: 'shield', color: '#0369a1' },
]

function DevCombatGrid() {
  const { t } = useTranslation('combat')
  // La liste des cartes exige une session : sans elle, la démo garde ses
  // cartes factices plutôt que de lever un toast d'erreur.
  const user = useAuthStore((s) => s.user)
  const cards = useQuery({
    queryKey: ['cards', undefined],
    queryFn: () => CollectionApi.getCards(),
    enabled: !!user,
  }).data?.cards

  const [formation, setFormation] = useState<Formation>('wall')
  const [selected, setSelected] = useState<string | null>(null)
  const [allyCells, setAllyCells] = useState<Record<string, Cell>>({})
  const [phase, setPhase] = useState<Phase>('placement')
  const battle = useGridDebugBattle()
  const result = battle.data
  const [replayed, setReplayed] = useState<GridBattleBase | null>(null)

  // Cartes choisies par camp ; `null` tant qu'on garde l'équipe par défaut.
  const [chosen, setChosen] = useState<Record<Side, string[] | null>>({
    A: null,
    B: null,
  })
  const { allies, enemies, teamIds } = useMemo(() => {
    const playable = (cards ?? []).filter((c) => c.code)
    // Par défaut : la première carte de chaque archétype voulu.
    const used = new Set<string>()
    const byArchetype = (archetypes: CardArchetype[]) =>
      archetypes.flatMap((archetype) => {
        const card = playable.find(
          (c) => c.archetype === archetype && !used.has(c.id),
        )
        if (!card) {
          return []
        }
        used.add(card.id)
        return [card.id]
      })
    const ids: Record<Side, string[]> = {
      A: chosen.A ?? byArchetype(ALLY_ARCHETYPES),
      B: chosen.B ?? byArchetype(ENEMY_ARCHETYPES),
    }
    const team = (side: Side) =>
      ids[side].flatMap((id, i): Unit[] => {
        const card = playable.find((c) => c.id === id)
        return card
          ? [
              {
                id: `${side}${i}`,
                code: card.code ?? undefined,
                name: card.name,
                imageUrl: card.imageUrl,
                rarity: card.rarity,
                element: card.element,
                archetype: card.archetype,
                // Niveaux arbitraires : le catalogue n'en porte pas.
                level: 60 - i * 3 - (side === 'B' ? 2 : 0),
              },
            ]
          : []
      })
    return { allies: team('A'), enemies: team('B'), teamIds: ids }
  }, [cards, chosen])
  const [editing, setEditing] = useState<Side | null>(null)
  const pickerCards = useMemo(
    () =>
      (cards ?? [])
        .filter((c) => c.code)
        .map((c) => ({ ...c, setName: c.set.name })),
    [cards],
  )

  // Mémoïsé : la scène 3D s'appuie sur l'identité du tableau.
  const lineup = useMemo(
    (): Fighter[] => [
      ...allies.map((u, i) =>
        makeFighter(
          u,
          'A',
          allyCells[u.id] ?? DEFAULT_ALLY_CELLS[i] ?? cell(0, 0),
        ),
      ),
      ...ENEMY_FORMATIONS[formation].cells.flatMap((at, i) => {
        const unit = enemies[i]
        const boss = formation === 'boss' && i === BOSS_INDEX
        return unit ? [makeFighter({ ...unit, boss }, 'B', at)] : []
      }),
    ],
    [allies, enemies, allyCells, formation],
  )
  const fighters = lineup
  const outcome =
    phase !== 'done'
      ? null
      : result?.won === 'A'
        ? t('gridDev.outcome.win')
        : result?.won === 'B'
          ? t('gridDev.outcome.loss')
          : t('gridDev.outcome.timeout')

  const start = () => {
    const entrants = (side: Side) =>
      lineup
        .filter((f) => f.side === side)
        .map((f) => ({
          code: f.code ?? '',
          cell: toAxial(f),
          level: f.level,
          ...(f.boss && { boss: true }),
        }))
    battle.mutate(
      {
        teamA: entrants('A'),
        teamB: entrants('B'),
        seed: String(Date.now()),
      },
      {
        onSuccess: (data) => {
          // La réponse de mise au point devient un combat comme les autres.
          const side = (wanted: Side) =>
            data.units
              .filter((u) => u.side === wanted)
              .map((u): GridUnit => {
                const placed = lineup.find((f) => f.id === u.id)
                return {
                  id: u.id,
                  cell: u.cell,
                  hp: u.hp,
                  atk: 0,
                  def: 0,
                  spd: 100,
                  critRate: 0,
                  critDmg: 100,
                  armorPen: 0,
                  lifesteal: 0,
                  range: u.range,
                  mobile: true,
                  element: u.element,
                  spell: {
                    id: u.code,
                    cost: u.spellCost,
                    startEnergy: u.startEnergy,
                  },
                  spellName:
                    currentLocale() === 'fr' ? u.spell.nameFr : u.spell.nameEn,
                  boss: u.boss,
                  name: placed?.name,
                  imageUrl: placed?.imageUrl,
                  rarity: u.rarity,
                  level: u.level,
                  archetype: u.archetype,
                }
              })
          setReplayed({
            durationMs: data.durationMs,
            log: data.log,
            teamA: side('A'),
            teamB: side('B'),
          })
          setSelected(null)
          setPhase('fight')
        },
      },
    )
  }
  const reset = () => setPhase('placement')

  const clickCell = (at: Cell) => {
    const occupant = fighters.find(
      (f) => f.side === 'A' && f.c === at.c && f.r === at.r,
    )
    const mover = fighters.find((f) => f.id === selected)
    if (!mover || occupant?.id === mover.id) {
      setSelected(occupant && occupant.id !== mover?.id ? occupant.id : null)
      return
    }
    // Déplace la carte choisie ; la case occupée échange sa carte avec elle.
    setAllyCells((prev) => ({
      ...prev,
      ...(occupant && { [occupant.id]: cell(mover.c, mover.r) }),
      [mover.id]: at,
    }))
    setSelected(null)
  }

  return (
    <PageShell>
      <PageHeader
        title={t('gridDev.title')}
        subtitle={t('gridDev.subtitle')}
        right={
          phase !== 'placement' && (
            <Button variant="outline" className="gap-2" onClick={reset}>
              <RotateCcw className="h-4 w-4" />
              {t('gridDev.replace')}
            </Button>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <SegmentedControl<Formation>
          value={formation}
          onChange={(f) => {
            setFormation(f)
            reset()
          }}
          options={Object.keys(ENEMY_FORMATIONS).map((value) => ({
            value: value as Formation,
            label: t(`gridDev.formation.${value as Formation}`),
          }))}
        />
        {(['A', 'B'] as const).map((side) => (
          <Button
            key={side}
            variant="outline"
            className="gap-2"
            onClick={() => setEditing(side)}
          >
            <Users className="h-4 w-4" />
            {t(side === 'A' ? 'gridDev.teamA' : 'gridDev.teamB')}
          </Button>
        ))}
        <GridTeamPopup
          open={editing !== null}
          onOpenChange={(open) => !open && setEditing(null)}
          title={t(editing === 'B' ? 'gridDev.teamB' : 'gridDev.teamA')}
          cards={pickerCards}
          value={teamIds[editing ?? 'A']}
          onValidate={(ids) => {
            setChosen((prev) => ({ ...prev, [editing ?? 'A']: ids }))
            reset()
          }}
        />
        <ul className="ml-auto flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-light">
          {LEGEND.map(({ icon: Icon, key, color }) => (
            <li key={key} className="inline-flex items-center gap-1.5">
              <Icon className="h-4 w-4" style={{ color }} />
              {t(`gridDev.legend.${key}`)}
            </li>
          ))}
        </ul>
      </div>

      {phase !== 'placement' && replayed && (
        <GridBattle {...replayed} onComplete={() => setPhase('done')} />
      )}
      <div
        className={cn(
          'relative aspect-[4/3] w-full sm:aspect-[3/2]',
          phase !== 'placement' && 'hidden',
        )}
      >
        <GridBattleScene
          fighters={fighters}
          frame={IDLE_FRAME}
          tickMs={250}
          placing
          selected={selected}
          casting={null}
          onCellClick={clickCell}
        />

        {phase === 'placement' && (
          <div className="absolute inset-x-0 bottom-0 z-40 flex flex-wrap items-end justify-between gap-3">
            <div className="flex items-end gap-2 rounded-2xl border border-border bg-white/90 p-2">
              {fighters
                .filter((f) => f.side === 'A')
                .map((f) => (
                  <Button
                    key={f.id}
                    variant="ghost"
                    aria-label={t('gridDev.cardLabel', {
                      name: f.name,
                      level: f.level,
                    })}
                    aria-pressed={f.id === selected}
                    onClick={() => setSelected(f.id === selected ? null : f.id)}
                    className={cn(
                      'relative aspect-[2/3] h-auto w-12 rounded-md p-0 transition-transform sm:w-14',
                      f.id === selected &&
                        '-translate-y-2 ring-2 ring-primary ring-offset-2',
                    )}
                  >
                    <TcgCardFace
                      rarity={f.rarity}
                      name={f.name}
                      setName=""
                      imageUrl={f.imageUrl}
                      isOwned
                      compact
                      showName={false}
                      level={f.level}
                      element={f.element}
                    />
                  </Button>
                ))}
            </div>
            <Button
              variant="gradient"
              size="lg"
              className="gap-2"
              onClick={start}
              disabled={
                battle.isPending || allies.length === 0 || enemies.length === 0
              }
            >
              <Play className="h-4 w-4" />
              {t('gridDev.start')}
            </Button>
          </div>
        )}
      </div>
      {outcome && (
        <div className="flex flex-wrap items-center justify-center gap-4">
          <div className="font-display text-2xl font-extrabold text-text">
            {outcome}
          </div>
          <Button variant="outline" onClick={reset}>
            {t('gridDev.replace')}
          </Button>
        </div>
      )}
    </PageShell>
  )
}
