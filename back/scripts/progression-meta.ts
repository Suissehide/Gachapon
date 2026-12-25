/**
 * Quels sets et quelles cartes dominent, à rareté, niveau et équipement égaux.
 *
 *   npx tsx scripts/progression-meta.ts sets [combats] [scénario]
 *   npx tsx scripts/progression-meta.ts cartes [combats] [codes…]
 *
 * `sets` : cinq cartes tirées au hasard affrontent les mêmes cartes, mêmes
 * pièces, sans bonus de set. `cartes` : chaque carte prend la même place dans
 * les mêmes équipes tirées au hasard ; toutes sont jouées comme épiques.
 * Chaque duel se joue des deux côtés du plateau.
 */
import {
  BASE_STATS,
  campaignProfile,
  mulberry32,
  referencePieces,
} from '../prisma/seed/balance-calibration'
import { DEFAULT_BOARD } from '../src/main/domain/combat/grid/board'
import {
  defaultFormation,
  seatUnits,
} from '../src/main/domain/combat/grid/formation'
import { DEFAULT_GRID_RULES } from '../src/main/domain/combat/grid/grid-rules'
import {
  type GridUnit,
  simulateGridBattle,
} from '../src/main/domain/combat/grid/grid-simulator'
import { toGridUnit } from '../src/main/domain/combat/grid/grid-unit-builder'
import { CARD_ROSTER } from '../src/main/domain/content/card-roster'
import { cardSpell } from '../src/main/domain/content/spells/catalog'
import {
  SET_KEYS,
  type SetKey,
  setBonusesFromConfig,
} from '../src/main/domain/equipment/set-bonuses'
import { CARDS } from './progression/catalog'
import { distribute, isWorker, serve } from './progression/pool'
import { configOf } from './progression/scenario'
import { SCENARIOS } from './progression/scenarios'

type Outfit = readonly SetKey[]
type Job = { kind: string; subject: string; stage: number }
type Score = Job & { won: number; played: number }

const [mode = 'sets', battles = '400', ...only] = process.argv.slice(2)
const SCENARIO = SCENARIOS[(mode === 'sets' && only[0]) || 'actuel']
if (!SCENARIO) {
  throw new Error(`Scénario inconnu : ${only[0]}`)
}
const SET_DEFS = setBonusesFromConfig(configOf(SCENARIO))
const TEAM_SIZE = 5
const SLOTS = 7
const MAX_LEVEL = 70
/** Équipement de référence en milieu puis en fin de campagne. */
const STAGES = [8, 15]

const codes = CARDS.map((c) => c.id)
const roleOf = (code: string) => CARD_ROSTER[code]?.archetype ?? 'BALANCED'

const drawTeam = (rng: () => number): string[] => {
  const team = new Set<string>()
  while (team.size < TEAM_SIZE) {
    team.add(codes[Math.floor(rng() * codes.length)] as string)
  }
  return [...team]
}

/** Toutes les tenues qui tiennent dans sept emplacements, un set une fois. */
function outfits(): Outfit[] {
  const all: Outfit[] = []
  const add = (from: number, worn: SetKey[], left: number) => {
    if (worn.length > 0) {
      all.push(worn)
    }
    for (let i = from; i < SET_KEYS.length; i++) {
      const key = SET_KEYS[i] as SetKey
      if (SET_DEFS[key].pieces <= left) {
        add(i + 1, [...worn, key], left - SET_DEFS[key].pieces)
      }
    }
  }
  add(0, [], SLOTS)
  return all
}

/** L'équipe, avec les pièces de référence recousues dans les sets demandés. */
function units(
  team: readonly string[],
  chapter: number,
  gearSeed: number,
  outfit: Outfit,
): GridUnit[] {
  const profile = campaignProfile(chapter, 10)
  const rng = mulberry32(gearSeed)
  const cells = defaultFormation(team.map(roleOf))
  const keys = outfit.flatMap((k) => Array(SET_DEFS[k].pieces).fill(k))
  return team.map((code, i) =>
    toGridUnit(
      {
        id: String(i),
        cell: cells[i] as GridUnit['cell'],
        code,
        level: Math.min(MAX_LEVEL, profile.level),
        palier: Math.ceil(Math.min(MAX_LEVEL, profile.level) / 10),
        finishes: [],
        pieces: referencePieces(profile, rng).map((p, slot) => ({
          ...p,
          setKey: keys[slot] ?? '',
        })),
        setDefs: SET_DEFS,
        baseStats: BASE_STATS,
        spell: cardSpell(code).spell,
      },
      DEFAULT_GRID_RULES,
    ),
  )
}

/** Victoires de `mine` sur deux duels, un de chaque côté. */
function duel(mine: GridUnit[], theirs: GridUnit[], seed: string): number {
  const seat = (team: GridUnit[], side: 'A' | 'B') =>
    seatUnits(
      team.map((u) => ({ ...u, id: `${side}${u.id}` })),
      side === 'A' ? DEFAULT_BOARD.deployA : DEFAULT_BOARD.deployB,
    )
  const play = (a: GridUnit[], b: GridUnit[]) =>
    simulateGridBattle({
      board: DEFAULT_BOARD,
      teamA: seat(a, 'A'),
      teamB: seat(b, 'B'),
      seed,
    }).won
  const half = (won: 'A' | 'B' | null, side: 'A' | 'B') =>
    won === side ? 1 : won === null ? 0.5 : 0
  return half(play(mine, theirs), 'A') + half(play(theirs, mine), 'B')
}

function score(job: Job): Score {
  let won = 0
  const pairs = Number(battles) / 2
  for (let n = 0; n < pairs; n++) {
    const rng = mulberry32(n + 1)
    const team = drawTeam(rng)
    const rivals = job.kind === 'sets' ? team : drawTeam(rng)
    const outfit =
      job.kind === 'sets' ? (job.subject.split(' + ') as SetKey[]) : []
    if (job.kind === 'cartes') {
      const place = n % TEAM_SIZE
      if (team.includes(job.subject)) {
        team[team.indexOf(job.subject)] = team[place] as string
      }
      team[place] = job.subject
    }
    won += duel(
      units(team, job.stage, n, outfit),
      units(rivals, job.stage, n, []),
      `${n}`,
    )
  }
  return { ...job, won, played: 2 * pairs }
}

const pct = (s: Score) => Math.round((1000 * s.won) / s.played) / 10

async function main(): Promise<void> {
  // Comparer des cartes, pas des raretés.
  if (mode === 'cartes') {
    for (const card of Object.values(CARD_ROSTER)) {
      Object.assign(card, { rarity: 'EPIC' })
    }
  }
  if (isWorker()) {
    serve(score)
    return
  }
  const subjects =
    mode === 'sets'
      ? outfits().map((o) => o.join(' + '))
      : only.length > 0
        ? only
        : codes
  const stages = mode === 'sets' ? STAGES : STAGES.slice(1)
  const scores = await distribute<Job, Score>(
    __filename,
    stages.flatMap((stage) =>
      subjects.map((subject) => ({ kind: mode, subject, stage })),
    ),
  )
  for (const stage of stages) {
    console.info(`\nÉquipement du chapitre ${stage}, ${battles} combats chacun`)
    for (const s of scores
      .filter((x) => x.stage === stage)
      .sort((a, b) => b.won - a.won)) {
      const role = mode === 'cartes' ? ` ${roleOf(s.subject)}` : ''
      console.info(`${String(pct(s)).padStart(5)} %  ${s.subject}${role}`)
    }
  }
}

void main()
