/**
 * Rejoue le parcours de milliers de joueurs avec les vraies règles du jeu.
 *
 *   npx tsx scripts/progression-sim.ts [joueurs] [jours] [scénario] [sortie.json]
 *
 * `joueurs` par profil (300 par défaut), `jours` (90), `scénario` : une clé de
 * `progression/scenarios.ts` (`actuel` par défaut). Chaque joueur a sa graine :
 * deux scénarios se comparent sur les mêmes joueurs. Les hypothèses de
 * comportement sont dans `progression/profiles.ts`, tout le reste vient du
 * domaine. Aucune base de données.
 */
import { writeFileSync } from 'node:fs'

import { collectSkillTree } from '../src/test/helpers/skill-tree-seed'
import { CARD_BY_ID } from './progression/catalog'
import { installClock, seedRandom } from './progression/clock'
import { Player } from './progression/player'
import { distribute, isWorker, serve } from './progression/pool'
import { PROFILES, type ProfileKey } from './progression/profiles'
import { report } from './progression/report'
import { SCENARIOS } from './progression/scenarios'

type Job = { profile: ProfileKey; seed: number }

export type Run = Job & {
  days: Player['days']
  /** Journal cumulé à 30, 60, 90… jours. */
  months: Player['ledger'][]
  attempts: [stage: number, first: number, won: number | null, tries: number][]
  battles: number
  sweeps: number
  team: {
    id: string
    rarity: string
    archetype: string
    level: number
    sets: string[]
  }[]
}

const [players = '300', days = '90', scenario = 'actuel', out] =
  process.argv.slice(2)
const PROFILE_KEYS = Object.keys(PROFILES) as ProfileKey[]

function toRun(job: Job, p: Player): Run {
  return {
    ...job,
    days: p.days,
    months: p.months.map((m) => JSON.parse(m)),
    attempts: [...p.attempts].map(([s, a]) => [s, a.first, a.won, a.tries]),
    battles: p.battles,
    sweeps: p.sweeps,
    team: p.team.map((o) => ({
      id: o.id,
      rarity: CARD_BY_ID.get(o.id)?.rarity ?? '',
      archetype: CARD_BY_ID.get(o.id)?.archetype ?? '',
      level: o.level,
      sets: o.gear.map((g) => g.row.setKey),
    })),
  }
}

async function work(): Promise<void> {
  const tuning = SCENARIOS[scenario]
  if (!tuning) {
    throw new Error(
      `Scénario inconnu : ${scenario} (${Object.keys(SCENARIOS).join(', ')})`,
    )
  }
  const tree = await collectSkillTree()
  installClock()
  serve((job: Job) => {
    seedRandom(job.seed)
    const player = new Player(PROFILES[job.profile], tuning, tree)
    return toRun(job, player.play(Number(days)))
  })
}

async function main(): Promise<void> {
  if (isWorker()) {
    await work()
    return
  }
  // Les plus longs d'abord, pour que les processus finissent ensemble.
  const jobs: Job[] = [...PROFILE_KEYS].reverse().flatMap((profile) =>
    Array.from({ length: Number(players) }, (_, i) => ({
      profile,
      seed: i + 1,
    })),
  )
  const runs = await distribute<Job, Run>(__filename, jobs)
  if (out) {
    writeFileSync(out, JSON.stringify(runs))
  }
  console.info(`Scénario « ${scenario} », ${players} joueurs par profil`)
  report(runs, Number(days))
}

void main()
