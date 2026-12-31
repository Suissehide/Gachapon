import type { Spell } from '../../main/domain/combat/grid/spell'

/**
 * Les sorts du joueur de référence, tels qu'ils étaient quand les ennemis ont
 * été réglés. Le jeu a renforcé ces cartes ensuite, sans nouveau réglage :
 * même raison que `CALIBRATION_RARITY_MULT` (`grid-calibration.ts`). Une carte
 * absente d'ici joue son sort du catalogue.
 */
export const CALIBRATION_SPELLS: Readonly<Record<string, Spell>> = {
  'CEN-033': {
    id: 'cen-033',
    cost: 100,
    startEnergy: 50,
    shape: { type: 'TARGET' },
    effects: [
      { type: 'DAMAGE', atkPct: 200 },
      { type: 'PUSH', cells: 2 },
      { type: 'STATUS', status: 'DEF_DOWN', pct: 30, durationMs: 3000 },
    ],
  },
  'ANG-028': {
    id: 'ang-028',
    cost: 100,
    shape: { type: 'CONE', length: 4 },
    effects: [
      { type: 'DAMAGE', atkPct: 60 },
      { type: 'DOT', atkPct: 20, durationMs: 3000 },
    ],
  },
  'DRY-030': {
    id: 'dry-030',
    cost: 100,
    shape: { type: 'ALL_ALLIES' },
    effects: [
      { type: 'HEAL', maxHpPct: 12 },
      { type: 'STATUS', status: 'REGEN', pct: 3, durationMs: 4000 },
      { type: 'CLEANSE' },
    ],
  },
  'DEM-027': {
    id: 'dem-027',
    cost: 120,
    shape: { type: 'RING', radius: 1 },
    effects: [
      { type: 'DAMAGE', defPct: 40 },
      { type: 'STATUS', status: 'TAUNT', durationMs: 2000 },
      {
        type: 'STATUS',
        status: 'REFLECT',
        pct: 30,
        durationMs: 3000,
        to: 'SELF',
      },
    ],
  },
  'CEN-034': {
    id: 'cen-034',
    cost: 100,
    shape: { type: 'FARTHEST_ENEMY' },
    effects: [
      { type: 'DAMAGE', atkPct: 220 },
      { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 4000 },
    ],
  },
  'ANG-030': {
    id: 'ang-030',
    cost: 100,
    startEnergy: 50,
    shape: { type: 'RING', radius: 1 },
    effects: [
      { type: 'DAMAGE', atkPct: 55 },
      { type: 'DOT', atkPct: 25, durationMs: 3000 },
      { type: 'HEAL', maxHpPct: 5, to: 'ALL_ALLIES' },
    ],
  },
  'DRE-033': {
    id: 'dre-033',
    cost: 120,
    shape: { type: 'TARGET' },
    effects: [
      { type: 'DAMAGE', atkPct: 80 },
      { type: 'BOMB', atkPct: 115, delayMs: 2000 },
      { type: 'STATUS', status: 'MARK', pct: 15, durationMs: 3000 },
    ],
  },
  'CEN-035': {
    id: 'cen-035',
    cost: 100,
    shape: { type: 'ALL_ALLIES' },
    effects: [
      { type: 'HEAL', maxHpPct: 11 },
      { type: 'STATUS', status: 'ATK_UP', pct: 15, durationMs: 3000 },
      { type: 'CLEANSE' },
    ],
  },
  'DEM-031': {
    id: 'dem-031',
    cost: 120,
    shape: { type: 'RING', radius: 2 },
    effects: [
      { type: 'DAMAGE_MAX_HP', pct: 6 },
      { type: 'ENERGY_DRAIN', pct: 15 },
      { type: 'SHIELD', casterHpPct: 8, durationMs: 4000, to: 'SELF' },
    ],
  },
  'FEE-036': {
    id: 'fee-036',
    cost: 100,
    shape: { type: 'LINE', length: 5 },
    effects: [
      { type: 'DAMAGE', atkPct: 95 },
      { type: 'DOT', casterHpPct: 2, durationMs: 4000 },
      { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 3000 },
    ],
  },
}
