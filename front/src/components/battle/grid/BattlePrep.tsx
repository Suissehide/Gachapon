import type { TFunction } from 'i18next'
import { ArrowLeft, Swords, Users, Zap } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { BattlePrepView, GridUnit } from '../../../api/combat.api.ts'
import { useBattlePrep } from '../../../queries/useBattlePrep.ts'
import {
  useCombatTeam,
  useSetCombatTeam,
} from '../../../queries/useCombatTeam.ts'
import { ArcadeCard } from '../../shared/ArcadeCard.tsx'
import { TeamEditorPopup } from '../../team/TeamEditorPopup.tsx'
import { draftPayload, moveCard, type TeamDraft } from '../../team/teamDraft.ts'
import { Button } from '../../ui/button.tsx'
import { BattleStage } from './BattleStage.tsx'
import { GridBattleScene } from './GridBattleScene.tsx'
import { boardCells, type Cell, initialFighters, toAxial } from './replay.ts'
import { SpellLines } from './SpellLines.tsx'
import { type SpellShape, spellZone } from './spellZone.ts'

const IDLE_FRAME = { tick: 0, fx: null }

/**
 * Sous le titre du sort : le nom de la carte. Une unité sans nom de sort
 * (un totem) n'a que son nom en titre : on dit à la place à quel rythme son
 * sort revient, puisqu'il ne fait rien d'autre.
 */
function spellSubtitle(unit: GridUnit, t: TFunction<'combat'>): string | null {
  if (unit.spellName) {
    return unit.name ?? null
  }
  if (unit.spell && unit.energyPerSec) {
    const seconds = Math.round(unit.spell.cost / unit.energyPerSec)
    return t('combat:grid.prep.cadence', { count: seconds })
  }
  return null
}

type Props = {
  /** Route de préparation du combat, ex. `/campaign/stages/<id>/prep`. */
  path: string
  /** L'équipe du mode : ses déplacements y sont enregistrés. */
  teamKey: string
  modeLabel: string
  /** Coût du combat en énergie ; omis pour un combat gratuit. */
  energyCost?: number
  /** Pourquoi le combat ne peut pas partir ; `null` s'il le peut. */
  blocked: string | null
  onStart: () => void
  onBack: () => void
}

/**
 * Avant le combat : le vrai plateau, les adversaires posés, et l'équipe du
 * joueur qu'il déplace sur place. Rien n'est débité tant qu'il ne lance pas.
 */
export function BattlePrep({
  path,
  teamKey,
  modeLabel,
  energyCost,
  blocked,
  onStart,
  onBack,
}: Props) {
  const { t } = useTranslation('combat')
  const prep = useBattlePrep(path)
  const team = useCombatTeam(teamKey)
  const save = useSetCombatTeam(teamKey)
  const [selected, setSelected] = useState<string | null>(null)
  // Adversaire touché : on montre son sort, il ne se déplace pas.
  const [inspected, setInspected] = useState<string | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  // Le déplacement en cours d'enregistrement, affiché sans attendre le
  // serveur. Il ne vaut que pour la réponse sur laquelle il a été fait.
  const [moved, setMoved] = useState<{
    on: BattlePrepView
    draft: TeamDraft
  } | null>(null)

  const data = prep.data
  const ids = useMemo(
    () => team.data?.team.map((u) => u.userCardId),
    [team.data],
  )
  const fighters = useMemo(() => {
    if (!data) {
      return []
    }
    const cells = moved?.on === data ? moved.draft.cells : {}
    const teamA = data.teamA.map((unit, i) => {
      const cell = cells[ids?.[i] ?? '']
      return cell ? { ...unit, cell } : unit
    })
    return initialFighters(teamA, data.teamB)
  }, [data, moved, ids])

  if (prep.isError) {
    return (
      <ArcadeCard className="py-10 text-center">
        <p className="text-sm text-text-light">{prep.error.message}</p>
        <Button variant="outline" onClick={onBack} className="mt-4">
          {t('combat:battle.defeat.back')}
        </Button>
      </ArcadeCard>
    )
  }
  if (!(data && ids)) {
    return (
      <ArcadeCard className="text-center">
        <p className="text-text-light">{t('combat:battle.loading')}</p>
      </ArcadeCard>
    )
  }

  const clickCell = (at: Cell) => {
    const occupant = fighters.find((f) => f.c === at.c && f.r === at.r)
    const enemy = occupant?.side === 'A' ? null : occupant
    setInspected(enemy && enemy.id !== inspected ? enemy.id : null)
    if (enemy) {
      setSelected(null)
    } else {
      placeCard(at, occupant?.id)
    }
  }

  const placeCard = (at: Cell, occupantId: string | undefined) => {
    if (!selected || occupantId === selected) {
      setSelected(occupantId && occupantId !== selected ? occupantId : null)
      return
    }
    const mine = fighters.filter((f) => f.side === 'A')
    const draft: TeamDraft = {
      ids,
      cells: Object.fromEntries(
        mine.map((f, i) => [ids[i], toAxial({ c: f.c, r: f.r })]),
      ),
    }
    const id = ids[mine.findIndex((f) => f.id === selected)]
    // Le camp est celui de CE plateau : la scène ne rend cliquables que ses
    // cases de départ.
    const to = toAxial(at)
    const next = id
      ? moveCard(draft, id, to, new Set([`${to.q},${to.r}`]))
      : draft
    setSelected(null)
    if (next !== draft) {
      setMoved({ on: data, draft: next })
      save.mutate(draftPayload(next))
    }
  }

  const shownId = inspected ?? selected
  const shown = [...data.teamA, ...data.teamB].find((u) => u.id === shownId)
  const caster = fighters.find((f) => f.id === shownId)
  const shape = (shown?.spell as { shape?: SpellShape } | undefined)?.shape
  const marks =
    caster && shape
      ? spellZone(caster, caster.range, shape, fighters, boardCells(data.board))
      : undefined

  return (
    <BattleStage>
      <GridBattleScene
        board={data.board}
        fighters={fighters}
        frame={IDLE_FRAME}
        tickMs={250}
        placing
        selected={shownId}
        casting={null}
        onCellClick={clickCell}
        marks={marks}
      />
      <p className="pointer-events-none absolute inset-x-3 top-3 z-40 mx-auto w-fit rounded-full bg-foreground/60 px-3 py-1 text-center text-xs text-white backdrop-blur-sm sm:text-sm">
        {t('combat:grid.prep.hint')}
      </p>
      {shown?.spellLines && (
        <div className="pointer-events-none absolute top-12 left-3 z-40 w-[min(20rem,calc(100%-1.5rem))] rounded-2xl bg-foreground/70 px-3.5 py-3 backdrop-blur-sm">
          <p className="font-display text-base font-extrabold text-white">
            {shown.spellName ?? shown.name}
          </p>
          <p className="text-xs font-semibold text-white/60">
            {spellSubtitle(shown, t)}
          </p>
          <SpellLines
            dark
            className="mt-2"
            lines={shown.spellLines}
            kinds={shown.spellKinds}
          />
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 z-40 flex flex-wrap items-center justify-center gap-2 px-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button variant="glass" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
          {t('combat:battle.defeat.back')}
        </Button>
        <Button variant="glass" onClick={() => setEditorOpen(true)}>
          <Users className="h-4 w-4" />
          {t('combat:grid.prep.changeCards')}
        </Button>
        <Button
          size="lg"
          onClick={onStart}
          disabled={blocked !== null || save.isPending}
          className="gap-2 shadow-lg disabled:opacity-80"
        >
          <Swords className="h-4 w-4" />
          {blocked ?? t('combat:grid.prep.start')}
          {blocked === null && energyCost !== undefined && (
            <span className="inline-flex items-center gap-0.5 rounded bg-white/25 px-1.5 py-0.5 font-mono text-[12px] font-bold tabular-nums">
              <Zap className="h-3 w-3" />
              {energyCost}
            </span>
          )}
        </Button>
      </div>
      <TeamEditorPopup
        open={editorOpen}
        onOpenChange={setEditorOpen}
        teamKey={teamKey}
        modeLabel={modeLabel}
        enemies={data.teamB.map((u) => ({ element: u.element ?? null }))}
      />
    </BattleStage>
  )
}
