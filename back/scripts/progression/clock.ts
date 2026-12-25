/**
 * Horloge et hasard du simulateur. Les règles du jeu lisent `Date.now()`,
 * `new Date()` et `Math.random()` : on les remplace pour le temps du
 * programme, ce qui permet d'appeler le vrai code sans le recopier.
 */
import { mulberry32 } from '../../prisma/seed/balance-calibration'

const RealDate = Date
let nowMs = RealDate.UTC(2026, 0, 5)

class SimDate extends RealDate {
  constructor(...args: unknown[]) {
    if (args.length === 0) {
      super(nowMs)
    } else {
      super(...(args as [number]))
    }
  }

  static override now(): number {
    return nowMs
  }
}

export const MINUTE = 60_000
export const DAY = 86_400_000
/** Lundi 5 janvier 2026, minuit UTC : premier jour de chaque partie. */
export const START = RealDate.UTC(2026, 0, 5)

export function installClock(): void {
  globalThis.Date = SimDate as unknown as DateConstructor
}

export function setNow(ms: number): void {
  nowMs = ms
}

/** Une graine par joueur : la même partie se rejoue à l'identique. */
export function seedRandom(seed: number): void {
  Math.random = mulberry32(seed)
}

/** Temps réel, pour chronométrer le programme lui-même. */
export const realNow = (): number => RealDate.now()
