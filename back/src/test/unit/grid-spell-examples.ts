import type { Spell } from '../../main/domain/combat/grid/spell'

/**
 * Sorts d'exemple : à eux tous, ils passent par chaque forme et chaque type
 * d'effet. Les valeurs ne sont pas calibrées.
 */
export const EXAMPLE_SPELLS = {
  /** Mage : cône, deux fois plus fort sur les ennemis gelés. */
  coneGel: {
    id: 'cone-gel',
    cost: 100,
    shape: { type: 'CONE', length: 3 },
    effects: [
      { type: 'DAMAGE', atkPct: 150 },
      {
        type: 'DAMAGE',
        atkPct: 150,
        when: { if: 'TARGET_HAS', status: 'FREEZE' },
      },
    ],
  },
  /** Assassin : saute d'entrée sur l'ennemi le plus éloigné. */
  sautAssassin: {
    id: 'saut-assassin',
    cost: 100,
    startEnergy: 100,
    shape: { type: 'FARTHEST_ENEMY' },
    effects: [{ type: 'LEAP' }, { type: 'DAMAGE', atkPct: 220 }],
  },
  /** Tourelle : protège tout son camp. */
  tourelleBouclier: {
    id: 'tourelle-bouclier',
    cost: 100,
    shape: { type: 'ALL_ALLIES' },
    effects: [{ type: 'SHIELD', maxHpPct: 10, durationMs: 6000 }],
  },
  /** Tourelle : retire les bonus adverses et affaiblit. */
  tourelleMalus: {
    id: 'tourelle-malus',
    cost: 100,
    shape: { type: 'ALL_ENEMIES' },
    effects: [
      { type: 'DISPEL' },
      { type: 'STATUS', status: 'ATK_DOWN', pct: 25, durationMs: 5000 },
    ],
  },
  /** Soutien : nettoie et soigne l'allié le plus blessé. */
  soinNettoyage: {
    id: 'soin-nettoyage',
    cost: 90,
    shape: { type: 'LOWEST_ALLY' },
    effects: [{ type: 'CLEANSE' }, { type: 'HEAL', atkPct: 250 }],
  },
  /** Tank : provoque autour de lui et se renforce. */
  provocation: {
    id: 'provocation',
    cost: 80,
    shape: { type: 'RING', radius: 2 },
    effects: [
      { type: 'STATUS', status: 'TAUNT', durationMs: 4000 },
      {
        type: 'STATUS',
        status: 'DEF_UP',
        pct: 40,
        durationMs: 4000,
        to: 'SELF',
      },
    ],
  },
  /** Tireur : trait qui traverse et repousse. */
  lignePoussee: {
    id: 'ligne-poussee',
    cost: 100,
    shape: { type: 'LINE', length: 4 },
    effects: [
      { type: 'DAMAGE', atkPct: 130 },
      { type: 'PUSH', cells: 1 },
    ],
  },
  /** Empoisonne la cible et ses voisines, qui deviennent plus fragiles. */
  poison: {
    id: 'poison',
    cost: 90,
    shape: { type: 'TARGET_ADJACENT' },
    effects: [
      { type: 'DOT', atkPct: 40, durationMs: 4000 },
      { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 4000 },
    ],
  },
  /** Achève l'ennemi le plus faible. */
  execution: {
    id: 'execution',
    cost: 100,
    shape: { type: 'WEAKEST_ENEMY' },
    effects: [
      { type: 'DAMAGE_MAX_HP', pct: 12 },
      {
        type: 'DAMAGE',
        atkPct: 160,
        when: { if: 'TARGET_HP_BELOW', pct: 30 },
      },
    ],
  },
  /** Échange sa place avec la cible et l'étourdit. */
  echange: {
    id: 'echange',
    cost: 90,
    shape: { type: 'TARGET' },
    effects: [
      { type: 'SWAP' },
      { type: 'STATUS', status: 'STUN', durationMs: 1500 },
    ],
  },
  /** Se met en rage : frappe plus fort, plus vite, et se régénère. */
  rage: {
    id: 'rage',
    cost: 90,
    shape: { type: 'SELF' },
    effects: [
      { type: 'STATUS', status: 'ATK_UP', pct: 40, durationMs: 5000 },
      { type: 'STATUS', status: 'SPD_UP', pct: 30, durationMs: 5000 },
      { type: 'STATUS', status: 'REGEN', pct: 3, durationMs: 3000 },
    ],
  },
  /** Attire la cible et la gèle. */
  grappin: {
    id: 'grappin',
    cost: 100,
    shape: { type: 'TARGET' },
    effects: [
      { type: 'PULL', cells: 2 },
      { type: 'STATUS', status: 'FREEZE', durationMs: 2000 },
    ],
  },
} satisfies Record<string, Spell>
