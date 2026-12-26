// Écrit les cas qui tiennent la puissance affichée par le front d'accord avec
// celle que le serveur calcule.
//   npx tsx scripts/grid-card-power-fixture.ts
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { STAT_GROWTH_PER_LEVEL } from '../src/main/domain/card-leveling/card-leveling.domain'
import { FINISH_MULT } from '../src/main/domain/collection/finishes'
import { ASCENSION_STAT_BONUS } from '../src/main/domain/combat/combat-stats.domain'
import type { EquippedPiece } from '../src/main/domain/combat/equipped-card-stats'
import {
  cardBaseStats,
  gridCardPower,
  gridCardStats,
} from '../src/main/domain/combat/grid/grid-card-power'
import { effectiveEquipmentBonuses } from '../src/main/domain/equipment/equipment-progression'
import {
  computeSetBonuses,
  setBonusesFromConfig,
} from '../src/main/domain/equipment/set-bonuses'
import { DEFAULTS } from '../src/main/infra/config/config.service'
import type { CardVariant } from '../src/main/types/domain/gacha/gacha.types'

const setDefs = setBonusesFromConfig(DEFAULTS)
const baseStats = { critRate: 5, critDmg: 150, armorPen: 0, lifesteal: 0 }
const piece = (
  bonuses: Record<string, number>,
  setKey: string,
  level = 0,
  substats: { key: string; value: number }[] = [],
): EquippedPiece =>
  ({ bonuses, level, substats, baseBoost: 0, setKey }) as EquippedPiece

const FLAT = [piece({ hpFlat: 120 }, 'COLOSSE', 6), piece({ atkFlat: 30 }, 'ASSAUT', 3)]
const PCT = [
  piece({ atkPct: 12 }, 'ASSAUT', 9, [{ key: 'spdPct', value: 6 }]),
  piece({ defPct: 8 }, 'COLOSSE', 0, [{ key: 'hpPct', value: 5 }]),
]
// Assez de pièces d'un même set pour déclencher son bonus.
const SET = Array.from({ length: 4 }, (_, i) =>
  piece(i % 2 ? { atkFlat: 20 } : { spdFlat: 4 }, 'ASSAUT', 12),
)
// Critique, pénétration (deux sources, qui se cumulent en décroissant), vol de vie.
const STUFF_GEAR = [
  piece({ critRatePct: 12 }, 'AFFUT', 6, [{ key: 'critDmgPct', value: 14 }]),
  piece({ armorPenPct: 10 }, 'AFFUT', 0, [{ key: 'lifestealPct', value: 3 }]),
  piece({ atkPct: 8 }, 'ASSAUT', 3, [{ key: 'armorPenPct', value: 6 }]),
]
const CODES = ['ANG-001', 'CEN-020', 'CEN-027', 'TAB-030', 'DRY-030', 'DRE-033']
const LEVELS: [number, number][] = [
  [1, 1],
  [35, 4],
  [70, 7],
]
const GEAR: [string, EquippedPiece[]][] = [
  ['nue', []],
  ['plat', FLAT],
  ['pct', PCT],
  ['set', SET],
  ['stuff', STUFF_GEAR],
]
const FINISHES: CardVariant[][] = [[], ['BRILLIANT', 'HOLOGRAPHIC']]

const STATS = ['hp', 'atk', 'def', 'spd'] as const
const STUFF = ['critRate', 'critDmg', 'armorPen', 'lifesteal'] as const
const cases = CODES.flatMap((code, c) =>
  LEVELS.flatMap(([level, palier], l) =>
    GEAR.filter((_g, g) => (c + l + g) % 2 === 0).map(([gear, pieces]) => {
      const finishes = FINISHES[(c + l) % 2] as CardVariant[]
      const all = [
        ...pieces.map((p) =>
          effectiveEquipmentBonuses(p.bonuses, p.level, p.substats, p.baseBoost),
        ),
        computeSetBonuses(
          pieces.map((p) => p.setKey),
          setDefs,
        ) as Record<string, number>,
      ]
      const total = (key: string) =>
        all.reduce((sum, b) => sum + (b[key] ?? 0), 0)
      const stats = gridCardStats({
        code,
        level,
        palier,
        finishes,
        pieces,
        setDefs,
        baseStats,
      })
      if (!stats) {
        throw new Error(`Carte hors roster : ${code}`)
      }
      return {
        name: `${code} niv. ${level} palier ${palier} ${gear}`,
        base: cardBaseStats(code),
        level,
        palier,
        finishes,
        bonuses: Object.fromEntries(
          STATS.map((s) => [
            s,
            { flat: total(`${s}Flat`), pct: total(`${s}Pct`) },
          ]),
        ),
        stats: Object.fromEntries(STATS.map((s) => [s, Math.round(stats[s])])),
        stuff: Object.fromEntries(STUFF.map((s) => [s, stats[s]])),
        power: gridCardPower(stats),
      }
    }),
  ),
)
const out = resolve(
  process.cwd(),
  '../front/src/utils/__fixtures__/card-power.json',
)
writeFileSync(
  out,
  `${JSON.stringify({
    curve: {
      statGrowthPerLevel: STAT_GROWTH_PER_LEVEL,
      ascensionStatBonus: ASCENSION_STAT_BONUS,
      finishMult: {
        BRILLIANT: FINISH_MULT.BRILLIANT,
        HOLOGRAPHIC: FINISH_MULT.HOLOGRAPHIC,
      },
    },
    cases,
  })}\n`,
)
console.log(`${out} : ${cases.length} cas`)
