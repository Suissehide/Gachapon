import type { CSSProperties } from 'react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type {
  SkillBranch,
  SkillNode,
  SkillTreeState,
} from '../../../api/skills.api.ts'
import { levelCost } from '../../../constants/skills.constant.ts'
import { useElementSize } from '../../../hooks/useElementSize.ts'
import { SegmentedControl } from '../../ui/segmentedControl.tsx'
import { SkillIcon } from '../shared/SkillIcon.tsx'
import { SkillTile, type TileState } from './SkillTile.tsx'
import { type BranchLayout, layoutBranch } from './treeLayout.ts'

/** En dessous, une seule branche à la fois. */
const WIDE = 900
/** Écran tactile : pas de survol, la fiche s'ouvre d'un appui. */
const NO_HOVER = window.matchMedia('(hover: none)').matches
/** Écart entre deux rangées, et entre deux paires de branches. */
const ROW = 104
const PAIR_GAP = 40
/** Du milieu de la page au centre d'une pastille de branche. */
const MEDAL_AT = 58
/** De la dernière tuile au bord. */
const EDGE = 58

type Point = { x: number; y: number }
type PlacedBranch = {
  branch: SkillBranch
  /** Départ de la branche : sa pastille, ou le bord gauche sur téléphone. */
  root: Point
  spots: Map<string, Point>
}

function placeBranch(
  branch: SkillBranch,
  layout: BranchLayout,
  root: Point,
  step: number,
): PlacedBranch {
  const top = root.y - (layout.rows * ROW) / 2
  const spots = new Map<string, Point>()
  for (const [id, { depth, row }] of layout.spots) {
    spots.set(id, { x: root.x + depth * step, y: top + row * ROW + 40 })
  }
  return { branch, root: { x: root.x, y: root.y - 12 }, spots }
}

/** Les branches deux par deux, dos à dos autour de leurs pastilles. */
function placePairs(branches: SkillBranch[], width: number) {
  const placed: PlacedBranch[] = []
  let y = 0
  for (let i = 0; i < branches.length; i += 2) {
    const pair = branches
      .slice(i, i + 2)
      .map((branch) => ({ branch, layout: layoutBranch(branch.nodes) }))
    // Une branche tout juste créée dans l'admin est vide : sa pastille reste.
    const height = Math.max(2, ...pair.map((p) => p.layout.rows)) * ROW
    pair.forEach(({ branch, layout }, side) => {
      const dir = side === 0 ? -1 : 1
      const step = (width / 2 - MEDAL_AT - EDGE) / Math.max(1, layout.depth)
      const root = { x: width / 2 + dir * MEDAL_AT, y: y + height / 2 }
      placed.push(placeBranch(branch, layout, root, dir * step))
    })
    y += height + PAIR_GAP
  }
  return { placed, height: Math.max(0, y - PAIR_GAP) }
}

/** Une seule branche, de gauche à droite sur toute la largeur. */
function placeOne(branch: SkillBranch, width: number) {
  const layout = layoutBranch(branch.nodes)
  const height = layout.rows * ROW
  const step =
    layout.depth > 1 ? Math.min(130, (width - 80) / (layout.depth - 1)) : 100
  // La racine est hors du cadre : seul son trait entre par la gauche.
  const root = { x: 38 - step, y: height / 2 }
  return { placed: [placeBranch(branch, layout, root, step)], height }
}

function curve(from: Point, to: Point): string {
  const mid = (from.x + to.x) / 2
  return `M${from.x},${from.y}C${mid},${from.y} ${mid},${to.y} ${to.x},${to.y}`
}

function branchPoints(branch: SkillBranch, levelOf: (id: string) => number) {
  let got = 0
  let all = 0
  for (const node of branch.nodes) {
    for (let level = 1; level <= node.maxLevel; level++) {
      const cost = levelCost(node, level)
      all += cost
      got += level <= levelOf(node.id) ? cost : 0
    }
  }
  return { got, all }
}

const RING = 2 * Math.PI * 35

/** Pastille d'où part une branche, cerclée des points déjà investis. */
function BranchMedal({
  branch,
  points,
  at,
}: {
  branch: SkillBranch
  points: { got: number; all: number }
  at: Point
}) {
  const { t } = useTranslation('skills')
  const share = points.all > 0 ? points.got / points.all : 0
  return (
    <div
      className="absolute z-1 grid h-19 w-19 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-background"
      style={{ left: at.x, top: at.y, '--c': branch.color } as CSSProperties}
    >
      <svg
        viewBox="0 0 76 76"
        aria-hidden="true"
        className="absolute inset-0 -rotate-90 fill-none"
        strokeWidth={5}
      >
        <circle cx={38} cy={38} r={35} className="stroke-border" />
        {share > 0 && (
          <circle
            cx={38}
            cy={38}
            r={35}
            strokeLinecap="round"
            strokeDasharray={RING}
            strokeDashoffset={RING * (1 - share)}
            className="stroke-(--c) transition-[stroke-dashoffset] duration-300 motion-reduce:transition-none"
          />
        )}
      </svg>
      <span className="grid h-14.5 w-14.5 place-items-center rounded-full bg-(--c) text-white shadow-[0_10px_20px_-8px_var(--c)]">
        <SkillIcon name={branch.icon} size={26} />
      </span>
      <h2 className="absolute top-20.5 text-center font-display text-[17px] leading-tight font-extrabold text-text">
        {branch.name}
        <span
          role="img"
          aria-label={t('skills:page.branchPoints', points)}
          className="block font-body text-[12.5px] font-normal text-text-light tabular-nums"
        >
          {points.got}/{points.all}
        </span>
      </h2>
    </div>
  )
}

/** Trait plein une fois les deux bouts pris, pâle si on peut avancer, pointillé sinon. */
function linkStyle(open: boolean, taken: boolean) {
  if (!open) {
    return {
      className: 'stroke-text/20',
      strokeWidth: 3,
      strokeDasharray: '1 8',
    }
  }
  return taken
    ? { className: 'stroke-(--c)', strokeWidth: 5 }
    : {
        className: 'stroke-[color-mix(in_srgb,var(--c)_42%,var(--background))]',
        strokeWidth: 3,
      }
}

/** Les liens d'une branche : de sa pastille aux racines, puis de nœud en nœud. */
function BranchLinks({
  placed: { branch, root, spots },
  levelOf,
}: {
  placed: PlacedBranch
  levelOf: (id: string) => number
}) {
  const links = branch.nodes.flatMap((node) => {
    const to = spots.get(node.id) ?? root
    const taken = levelOf(node.id) > 0
    const above = node.edgesTo.flatMap((e) => {
      const from = spots.get(e.fromNodeId)
      const open = levelOf(e.fromNodeId) >= e.minLevel
      return from ? [{ key: `${e.fromNodeId}-${node.id}`, from, open }] : []
    })
    const from =
      above.length > 0 ? above : [{ key: node.id, from: root, open: true }]
    return from.map((link) => ({ ...link, to, taken }))
  })
  return (
    <g style={{ '--c': branch.color } as CSSProperties}>
      {links.map(({ key, from, to, open, taken }) => (
        <path key={key} d={curve(from, to)} {...linkStyle(open, taken)} />
      ))}
    </g>
  )
}

/** L'arbre de compétences du joueur, posé sur le fond de la page. */
export function SkillTree({
  state,
  pending,
  onInvest,
  onUninvest,
}: {
  /** Points non sauvegardés compris. */
  state: SkillTreeState
  pending: Record<string, number>
  onInvest: (nodeId: string) => void
  onUninvest: (nodeId: string) => void
}) {
  const { t } = useTranslation('skills')
  const { ref, size } = useElementSize()
  const width = size?.width ?? 0
  const wide = width >= WIDE

  const branches = useMemo(
    () => [...state.branches].sort((a, b) => a.order - b.order),
    [state.branches],
  )
  const [tab, setTab] = useState<string>()
  const shown = branches.find((b) => b.id === tab) ?? branches[0]

  const { placed, height } = useMemo(() => {
    if (width === 0 || !shown) {
      return { placed: [], height: 0 }
    }
    return wide ? placePairs(branches, width) : placeOne(shown, width)
  }, [branches, shown, wide, width])

  const levels = useMemo(
    () => new Map(state.userSkills.map((s) => [s.nodeId, s.level])),
    [state.userSkills],
  )
  const names = useMemo(
    () =>
      new Map(
        state.branches.flatMap((b) => b.nodes.map((n) => [n.id, n.name])),
      ),
    [state.branches],
  )
  const levelOf = (id: string) => levels.get(id) ?? 0

  const tileOf = (node: SkillNode): TileState => {
    const level = levelOf(node.id)
    const isMaxed = level >= node.maxLevel
    const lacking = node.edgesTo.filter(
      (e) => levelOf(e.fromNodeId) < e.minLevel,
    )
    const cost = levelCost(node, level + 1)
    return {
      level,
      pending: pending[node.id] ?? 0,
      isLocked: lacking.length > 0,
      isMaxed,
      missingPrereqs: lacking.map((e) =>
        t('skills:nodeTooltip.prereq', {
          name: names.get(e.fromNodeId) ?? '',
          level: e.minLevel,
        }),
      ),
      cost,
      missing: isMaxed ? 0 : Math.max(0, cost - state.skillPoints),
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {width > 0 && !wide && shown && (
        <SegmentedControl
          stretch
          value={shown.id}
          onChange={setTab}
          options={branches.map((b) => ({
            value: b.id,
            label: b.name,
            color: b.color,
          }))}
          className="w-full"
          optionClassName="h-10 px-1"
        />
      )}
      <div ref={ref} className="relative w-full" style={{ height }}>
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible fill-none"
          strokeLinecap="round"
        >
          {placed.map((p) => (
            <BranchLinks key={p.branch.id} placed={p} levelOf={levelOf} />
          ))}
        </svg>
        {placed.map(({ branch, root, spots }) => (
          <div key={branch.id}>
            {wide && (
              <BranchMedal
                branch={branch}
                points={branchPoints(branch, levelOf)}
                at={root}
              />
            )}
            {branch.nodes.map((node) => {
              const at = spots.get(node.id)
              return (
                at && (
                  <SkillTile
                    key={node.id}
                    node={node}
                    tile={tileOf(node)}
                    branchColor={branch.color}
                    style={{ left: at.x, top: at.y }}
                    asSheet={!wide || NO_HOVER}
                    onInvest={() => onInvest(node.id)}
                    onUninvest={() => onUninvest(node.id)}
                  />
                )
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
