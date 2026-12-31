import type { CardSpell } from './card-spell'

export const TABAXIS_SPELLS: Record<string, CardSpell> = {
  // Raksha la Rôdeuse — COMMON ASSASSIN EARTH
  'TAB-001': {
    nameFr: 'Plongeon de silex',
    nameEn: 'Flint Dive',
    spell: {
      id: 'tab-001',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 85 },
        { type: 'SHIELD', atkPct: 85, durationMs: 3000, to: 'SELF' },
      ],
    },
  },
  // Kiro — COMMON FIGHTER EARTH
  'TAB-002': {
    nameFr: 'Griffe de silex',
    nameEn: 'Flint Claw',
    spell: {
      id: 'tab-002',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 280 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 20,
          durationMs: 4000,
          to: 'SELF',
        },
      ],
    },
  },
  // Mirri — COMMON RANGER DARK
  'TAB-003': {
    nameFr: 'Assaut du crépuscule',
    nameEn: 'Dusk Assault',
    spell: {
      id: 'tab-003',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [{ type: 'DAMAGE', atkPct: 165 }, { type: 'DISPEL' }],
    },
  },
  // Rael le Duelliste — COMMON ASSASSIN LIGHT
  'TAB-004': {
    nameFr: 'Traque de l’aurore',
    nameEn: 'Aurora Hunt',
    spell: {
      id: 'tab-004',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 55 },
        { type: 'CLEANSE', to: 'SELF' },
        { type: 'DAMAGE_MAX_HP', pct: 6 },
      ],
    },
  },
  // Tavi — COMMON TANK FIRE
  'TAB-005': {
    nameFr: 'Déferlante de cendre',
    nameEn: 'Ash Surge',
    spell: {
      id: 'tab-005',
      cost: 100,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 70 },
        {
          type: 'DOT',
          atkPct: 25,
          durationMs: 4000,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Sylas — COMMON MAGE NATURE
  'TAB-006': {
    nameFr: 'Nuée de pollen',
    nameEn: 'Pollen Swarm',
    spell: {
      id: 'tab-006',
      cost: 80,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 50 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 2,
          durationMs: 4000,
          to: 'LOWEST_ALLY',
        },
        {
          type: 'STATUS',
          status: 'COUNTER',
          durationMs: 4000,
          to: 'SELF',
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
        },
      ],
    },
  },
  // Nala la Nomade — COMMON BALANCED NATURE
  'TAB-007': {
    nameFr: 'Chant de mousse',
    nameEn: 'Moss Song',
    spell: {
      id: 'tab-007',
      cost: 110,
      shape: { type: 'SELF' },
      effects: [
        { type: 'HEAL', atkPct: 275 },
        { type: 'STATUS', status: 'REGEN', pct: 3, durationMs: 4000 },
      ],
    },
  },
  // Leontis — COMMON ASSASSIN NATURE
  'TAB-008': {
    nameFr: 'Bond de venin',
    nameEn: 'Venom Leap',
    spell: {
      id: 'tab-008',
      cost: 120,
      startEnergy: 50,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 60 },
        { type: 'DOT', casterHpPct: 2, durationMs: 5000 },
        { type: 'STATUS', status: 'SILENCE', durationMs: 3000 },
      ],
    },
  },
  // Sabra — COMMON RANGER NATURE
  'TAB-009': {
    nameFr: 'Onde de racines',
    nameEn: 'Root Pulse',
    spell: {
      id: 'tab-009',
      cost: 100,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 110 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 20,
          durationMs: 3000,
          to: 'SELF',
        },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Pardus le Rôdeur — COMMON ASSASSIN WATER
  'TAB-010': {
    nameFr: 'Plongeon d’écume',
    nameEn: 'Foam Dive',
    spell: {
      id: 'tab-010',
      cost: 120,
      startEnergy: 40,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 105 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 25, durationMs: 3000 },
      ],
    },
  },
  // Nima — COMMON FIGHTER FIRE
  'TAB-011': {
    nameFr: 'Morsure d’étincelles',
    nameEn: 'Spark Bite',
    spell: {
      id: 'tab-011',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 115, hits: 2 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 20, durationMs: 4000 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 25, durationMs: 3000 },
      ],
    },
  },
  // Kaelen — COMMON RANGER EARTH
  'TAB-012': {
    nameFr: 'Salve du séisme',
    nameEn: 'Quake Volley',
    spell: {
      id: 'tab-012',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 75 },
        { type: 'SHIELD', maxHpPct: 8, durationMs: 5000, to: 'LOWEST_ALLY' },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 20,
          durationMs: 4000,
          to: 'SELF',
        },
      ],
    },
  },
  // Tamsin la Duelliste — COMMON ASSASSIN EARTH
  'TAB-013': {
    nameFr: 'Percée de fer',
    nameEn: 'Iron Breach',
    spell: {
      id: 'tab-013',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 110 },
        { type: 'SHIELD', atkPct: 110, durationMs: 3000, to: 'SELF' },
      ],
    },
  },
  // Sabal — COMMON TANK WATER
  'TAB-014': {
    nameFr: 'Déferlante d’averse',
    nameEn: 'Downpour Surge',
    spell: {
      id: 'tab-014',
      cost: 90,
      startEnergy: 60,
      shape: { type: 'RING', radius: 2 },
      effects: [
        { type: 'DAMAGE', casterHpPct: 4 },
        { type: 'HEAL', maxHpPct: 4, to: 'SELF' },
      ],
    },
  },
  // Sekha — COMMON MAGE EARTH
  'TAB-015': {
    nameFr: 'Tourbillon d’ardoise',
    nameEn: 'Slate Whirl',
    spell: {
      id: 'tab-015',
      cost: 100,
      shape: { type: 'ALL_ENEMIES' },
      effects: [
        { type: 'DAMAGE', atkPct: 30 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 40,
          durationMs: 5000,
          to: 'LOWEST_ALLY',
        },
        {
          type: 'STATUS',
          status: 'SPD_UP',
          pct: 15,
          durationMs: 4000,
          to: 'LOWEST_ALLY',
          when: { if: 'ALLY_DEAD' },
        },
      ],
    },
  },
  // Ashira — COMMON RANGER EARTH
  'TAB-016': {
    nameFr: 'Morsure de silex',
    nameEn: 'Flint Bite',
    spell: {
      id: 'tab-016',
      cost: 80,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 45, hits: 3 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 20,
          durationMs: 5000,
          to: 'SELF',
        },
        {
          type: 'STATUS',
          status: 'SPD_UP',
          pct: 20,
          durationMs: 3000,
          to: 'LOWEST_ALLY',
        },
      ],
    },
  },
  // Ravan le Nomade — UNCOMMON BALANCED WATER
  'TAB-017': {
    nameFr: 'Assaut d’écume',
    nameEn: 'Foam Assault',
    spell: {
      id: 'tab-017',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 9 },
        {
          type: 'DAMAGE',
          atkPct: 45,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
        { type: 'HEAL', maxHpPct: 9, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Bastet — UNCOMMON ASSASSIN EARTH
  'TAB-018': {
    nameFr: 'Morsure de roche',
    nameEn: 'Rock Bite',
    spell: {
      id: 'tab-018',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 105 },
        {
          type: 'DAMAGE',
          atkPct: 50,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        { type: 'SHIELD', maxHpPct: 10, durationMs: 5000, to: 'SELF' },
      ],
    },
  },
  // Mizu — UNCOMMON RANGER EARTH
  'TAB-019': {
    nameFr: 'Vague de silex',
    nameEn: 'Flint Wave',
    spell: {
      id: 'tab-019',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 75 },
        { type: 'SHIELD', atkPct: 75, durationMs: 3000, to: 'SELF' },
        { type: 'PULL', cells: 2 },
      ],
    },
  },
  // Nefer la Rôdeuse — UNCOMMON ASSASSIN EARTH
  'TAB-020': {
    nameFr: 'Plongeon de roche',
    nameEn: 'Rock Dive',
    spell: {
      id: 'tab-020',
      cost: 110,
      startEnergy: 60,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 135 },
        { type: 'ENERGY_DRAIN', pct: 30 },
      ],
    },
  },
  // Tigris — UNCOMMON FIGHTER NATURE
  'TAB-021': {
    nameFr: 'Déferlante de mousse',
    nameEn: 'Moss Surge',
    spell: {
      id: 'tab-021',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 5 },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 50, durationMs: 4000 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 40, durationMs: 4000 },
      ],
    },
  },
  // Korat — UNCOMMON RANGER EARTH
  'TAB-022': {
    nameFr: 'Griffe du séisme',
    nameEn: 'Quake Claw',
    spell: {
      id: 'tab-022',
      cost: 110,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 150 },
        { type: 'SHIELD', atkPct: 150, durationMs: 3000, to: 'LOWEST_ALLY' },
      ],
    },
  },
  // Karrol — UNCOMMON SUPPORT EARTH
  'TAB-023': {
    nameFr: 'Chant de silex',
    nameEn: 'Flint Song',
    spell: {
      id: 'tab-023',
      cost: 110,
      shape: { type: 'LOWEST_ALLY' },
      effects: [
        { type: 'HEAL', casterHpPct: 27 },
        { type: 'STATUS', status: 'DEF_UP', pct: 40, durationMs: 5000 },
      ],
    },
  },
  // Zephyr le Duelliste — RARE ASSASSIN NATURE
  'TAB-024': {
    nameFr: 'Plongeon d’épines',
    nameEn: 'Thorn Dive',
    spell: {
      id: 'tab-024',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 50 },
        { type: 'DOT', casterHpPct: 3, durationMs: 5000 },
      ],
    },
  },
  // Suri la Gardienne — RARE TANK NATURE
  'TAB-025': {
    nameFr: 'Salve de pollen',
    nameEn: 'Pollen Volley',
    spell: {
      id: 'tab-025',
      cost: 100,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 40 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 3,
          durationMs: 3000,
          to: 'ALL_ALLIES',
        },
        {
          type: 'STATUS',
          status: 'SPD_UP',
          pct: 25,
          durationMs: 4000,
          to: 'SELF',
        },
      ],
    },
  },
  // Rhazan le Chaman — RARE MAGE DARK
  'TAB-026': {
    nameFr: 'Lame d’ombre',
    nameEn: 'Shadow Blade',
    spell: {
      id: 'tab-026',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 105 },
        { type: 'ENERGY_DRAIN', pct: 30 },
      ],
    },
  },
  // Ocelia la Nomade — RARE BALANCED NATURE
  'TAB-027': {
    nameFr: 'Griffe de mousse',
    nameEn: 'Moss Claw',
    spell: {
      id: 'tab-027',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 220 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 3,
          durationMs: 3000,
          to: 'SELF',
        },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Tibbar le Voleur — RARE ASSASSIN FIRE
  'TAB-028': {
    nameFr: 'Bond de suie',
    nameEn: 'Soot Leap',
    spell: {
      id: 'tab-028',
      cost: 90,
      startEnergy: 60,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 100 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 20,
          durationMs: 4000,
          to: 'SELF',
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Suria la Chasseresse — EPIC RANGER EARTH
  'TAB-029': {
    nameFr: 'Piste de Suria',
    nameEn: 'Suria’s Trail',
    spell: {
      id: 'tab-029',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 105 },
        { type: 'STATUS', status: 'MARK', pct: 30, durationMs: 5000 },
        {
          type: 'STATUS',
          status: 'SPD_UP',
          pct: 15,
          durationMs: 5000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Keshin le Rôdeur — EPIC ASSASSIN EARTH
  'TAB-030': {
    nameFr: 'Griffes de Keshin',
    nameEn: 'Keshin’s Claws',
    spell: {
      id: 'tab-030',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 30, hits: 3 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
        {
          type: 'STATUS',
          status: 'SPD_UP',
          pct: 35,
          durationMs: 5000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Keshari la Bondissante — EPIC FIGHTER WATER
  'TAB-031': {
    nameFr: 'Bond de Keshari',
    nameEn: 'Keshari’s Pounce',
    spell: {
      id: 'tab-031',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 75 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 40,
          durationMs: 5000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Mauro l'Archer — LEGENDARY RANGER EARTH
  'TAB-032': {
    nameFr: 'Flèche de grâce',
    nameEn: 'Mercy Arrow',
    spell: {
      id: 'tab-032',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 100 },
        { type: 'EXECUTE', belowPct: 20 },
        { type: 'STATUS', status: 'MARK', pct: 40, durationMs: 6000 },
        {
          type: 'STATUS',
          status: 'SPD_UP',
          pct: 25,
          durationMs: 6000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
}
