/** Résumé lisible d'une simulation, en médianes. */
import type { Run } from '../progression-sim'
import { NORMAL_POOL, RARITIES } from './catalog'
import { DAY } from './clock'
import { PROFILES, type ProfileKey } from './profiles'

export const quantile = (values: number[], q: number): number => {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(q * (sorted.length - 1))] ?? Number.NaN
}
const median = (values: number[]) => quantile(values, 0.5)
const stageName = (s: number) =>
  s === 0 ? '-' : `${Math.ceil(s / 10)}-${((s - 1) % 10) + 1}`

/** Poste du journal qui n'est ni un gain ni une dépense. */
const LOST = '(perdus, stock plein)'

function shares(book: Record<string, number>, sign: 1 | -1): string {
  const rows = Object.entries(book).filter(
    ([k, v]) => v * sign > 0 && k !== LOST,
  )
  const total = rows.reduce((s, [, v]) => s + v, 0)
  return rows
    .sort((a, b) => sign * (b[1] - a[1]))
    .map(([k, v]) => `${k} ${Math.round((100 * v) / total)} %`)
    .join(', ')
}

function sumBooks(books: Record<string, number>[]): Record<string, number> {
  const total: Record<string, number> = {}
  for (const book of books) {
    for (const [k, v] of Object.entries(book)) {
      total[k] = (total[k] ?? 0) + v / books.length
    }
  }
  return total
}

function printDays(runs: Run[], days: number): void {
  console.table(
    [1, 7, 14, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300, 365]
      .filter((d) => d <= days)
      .map((d) => {
        const at = (f: (r: Run['days'][number]) => number, q = 0.5) =>
          quantile(
            runs.map((r) => f(r.days[d - 1] as Run['days'][number])),
            q,
          )
        return {
          jour: d,
          étage: stageName(at((x) => x.stage)),
          'étage p10-p90': `${stageName(at((x) => x.stage, 0.1))} / ${stageName(at((x) => x.stage, 0.9))}`,
          tours: at((x) => x.towers),
          niveau: at((x) => x.level),
          équipe: Math.round(at((x) => x.teamLevel)),
          or: Math.round(at((x) => x.gold)),
          poussière: Math.round(at((x) => x.dust)),
          tirages: at((x) => x.pulls),
          cartes: at((x) => x.unique),
          'C/U/R/E/L': RARITIES.map((_, i) => at((x) => x.owned[i] ?? 0)).join(
            '/',
          ),
          astrales: at((x) => x.astral),
        }
      }),
  )
}

function printCollection(runs: Run[]): void {
  for (const [i, r] of RARITIES.entries()) {
    const goal = NORMAL_POOL.of[r].length
    const done = runs
      .map((run) => run.days.findIndex((d) => (d.owned[i] ?? 0) >= goal) + 1)
      .filter((d) => d > 0)
    console.info(
      `${r} complète : ${Math.round((100 * done.length) / runs.length)} % des joueurs${done.length ? `, jour médian ${median(done)}` : ''}`,
    )
  }
}

function printWalls(runs: Run[], days: number): void {
  const walls = new Map<
    number,
    { wait: number[]; tries: number; won: number }
  >()
  for (const run of runs) {
    for (const [stage, first, won, tries] of run.attempts) {
      const row = walls.get(stage) ?? { wait: [], tries: 0, won: 0 }
      const end = run.attempts[0] ? run.attempts[0][1] + days * DAY : 0
      row.wait.push(((won ?? end) - first) / DAY)
      row.tries += tries
      row.won += won === null ? 0 : 1
      walls.set(stage, row)
    }
  }
  const worst = [...walls]
    .filter(([, w]) => w.wait.length >= runs.length / 10)
    .map(([stage, w]) => ({
      étage: stageName(stage),
      'joueurs arrivés': w.wait.length,
      'jours bloqués (moyenne)':
        Math.round((10 * w.wait.reduce((a, b) => a + b, 0)) / w.wait.length) /
        10,
      'victoires par essai': `${Math.round((100 * w.won) / w.tries)} %`,
    }))
    .sort((a, b) => b['jours bloqués (moyenne)'] - a['jours bloqués (moyenne)'])
    .slice(0, 8)
  console.info('Étages qui bloquent le plus :')
  console.table(worst)
}

function printLedger(runs: Run[]): void {
  for (const currency of ['gold', 'dust', 'tokens'] as const) {
    const last = sumBooks(runs.map((r) => r.months.at(-1)?.[currency] ?? {}))
    console.info(`${currency} gagné : ${shares(last, 1)}`)
    console.info(`${currency} dépensé : ${shares(last, -1)}`)
    if (last[LOST]) {
      console.info(`Jetons perdus, stock plein : ${Math.round(last[LOST])}`)
    }
  }
}

function printTeams(runs: Run[]): void {
  const team = runs.flatMap((r) => r.team)
  const count = (f: (t: (typeof team)[number]) => string) =>
    sumBooks(team.map((t) => ({ [f(t)]: 1 })))
  console.info(
    `Équipe finale, raretés : ${shares(
      count((t) => t.rarity),
      1,
    )}`,
  )
  console.info(
    `Équipe finale, rôles : ${shares(
      count((t) => t.archetype),
      1,
    )}`,
  )
}

export function report(all: Run[], days: number): void {
  for (const key of Object.keys(PROFILES) as ProfileKey[]) {
    const runs = all.filter((r) => r.profile === key)
    if (runs.length === 0) {
      continue
    }
    console.info(`\n### ${PROFILES[key].label} (${runs.length} joueurs)`)
    printDays(runs, days)
    printCollection(runs)
    printWalls(runs, days)
    printLedger(runs)
    printTeams(runs)
  }
}
