import type { CardSpell } from './card-spell'

export const ORCS_SPELLS: Record<string, CardSpell> = {
  // Grôm la Brute — COMMON FIGHTER NATURE
  'ORC-001': {
    nameFr: 'Coup de venin',
    nameEn: 'Venom Blow',
    spell: {
      id: 'orc-001',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 175 },
        {
          type: 'DAMAGE',
          atkPct: 90,
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
        },
        { type: 'DOT', casterHpPct: 3, durationMs: 4000 },
      ],
    },
  },
  // Sharga Œil-Borgne — COMMON RANGER FIRE
  'ORC-002': {
    nameFr: 'Tempête du foyer',
    nameEn: 'Hearth Storm',
    spell: {
      id: 'orc-002',
      cost: 100,
      shape: { type: 'LINE', length: 5 },
      effects: [
        { type: 'DAMAGE', atkPct: 30, hits: 3 },
        {
          type: 'DAMAGE',
          atkPct: 30,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 40, durationMs: 4000 },
      ],
    },
  },
  // Brak le Tambour — COMMON BALANCED FIRE
  'ORC-003': {
    nameFr: 'Tempête de suie',
    nameEn: 'Soot Storm',
    spell: {
      id: 'orc-003',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', defPct: 165 },
        { type: 'HEAL', defPct: 165, to: 'SELF' },
        { type: 'STATUS', status: 'IMMUNITY', durationMs: 3000, to: 'SELF' },
      ],
    },
  },
  // Gor — COMMON FIGHTER FIRE
  'ORC-004': {
    nameFr: 'Baume de braise',
    nameEn: 'Ember Balm',
    spell: {
      id: 'orc-004',
      cost: 100,
      shape: { type: 'SELF' },
      effects: [
        { type: 'HEAL', casterHpPct: 29 },
        { type: 'STATUS', status: 'SPD_UP', pct: 20, durationMs: 4000 },
      ],
    },
  },
  // Sharga — COMMON FIGHTER EARTH
  'ORC-005': {
    nameFr: 'Onde de poussière',
    nameEn: 'Dust Pulse',
    spell: {
      id: 'orc-005',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 55 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
      ],
    },
  },
  // Ghaz — COMMON FIGHTER FIRE
  'ORC-006': {
    nameFr: 'Frappe de suie',
    nameEn: 'Soot Strike',
    spell: {
      id: 'orc-006',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 26 },
        { type: 'DOT', casterHpPct: 2, durationMs: 5000 },
        { type: 'PUSH', cells: 2 },
      ],
    },
  },
  // Urza — COMMON FIGHTER DARK
  'ORC-007': {
    nameFr: 'Onde de minuit',
    nameEn: 'Midnight Pulse',
    spell: {
      id: 'orc-007',
      cost: 120,
      shape: { type: 'RING', radius: 1 },
      effects: [{ type: 'DAMAGE', atkPct: 170 }, { type: 'DISPEL' }],
    },
  },
  // Rok — COMMON FIGHTER NATURE
  'ORC-008': {
    nameFr: 'Déferlante de ronces',
    nameEn: 'Bramble Surge',
    spell: {
      id: 'orc-008',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 45 },
        { type: 'DOT', casterHpPct: 2, durationMs: 4000 },
        { type: 'STATUS', status: 'COUNTER', durationMs: 4000, to: 'SELF' },
      ],
    },
  },
  // Thok — COMMON BALANCED EARTH
  'ORC-009': {
    nameFr: 'Souffle de poussière',
    nameEn: 'Dust Breath',
    spell: {
      id: 'orc-009',
      cost: 90,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 90 },
        {
          type: 'DAMAGE',
          atkPct: 45,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        { type: 'SHIELD', defPct: 90, durationMs: 5000, to: 'SELF' },
      ],
    },
  },
  // Murz — COMMON RANGER FIRE
  'ORC-010': {
    nameFr: 'Coup de lave',
    nameEn: 'Lava Blow',
    spell: {
      id: 'orc-010',
      cost: 90,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 220 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 20, durationMs: 4000 },
      ],
    },
  },
  // Drak — COMMON MAGE WATER
  'ORC-011': {
    nameFr: 'Nuée des marées',
    nameEn: 'Tide Swarm',
    spell: {
      id: 'orc-011',
      cost: 100,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 80 },
        { type: 'STATUS', status: 'FREEZE', durationMs: 1500 },
      ],
    },
  },
  // Karg — COMMON TANK WATER
  'ORC-012': {
    nameFr: 'Frappe de grêle',
    nameEn: 'Hail Strike',
    spell: {
      id: 'orc-012',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 11 },
        {
          type: 'DAMAGE',
          atkPct: 55,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
        { type: 'STATUS', status: 'MARK', pct: 15, durationMs: 4000 },
      ],
    },
  },
  // Ushka — COMMON TANK FIRE
  'ORC-013': {
    nameFr: 'Déferlante de fournaise',
    nameEn: 'Furnace Surge',
    spell: {
      id: 'orc-013',
      cost: 100,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 75 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 15,
          durationMs: 5000,
          to: 'SELF',
        },
      ],
    },
  },
  // Mogra — COMMON FIGHTER LIGHT
  'ORC-014': {
    nameFr: 'Lame de lumière',
    nameEn: 'Light Blade',
    spell: {
      id: 'orc-014',
      cost: 90,
      startEnergy: 60,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 20 },
        { type: 'CLEANSE', to: 'SELF' },
      ],
    },
  },
  // Brug — COMMON FIGHTER NATURE
  'ORC-015': {
    nameFr: 'Onde de pollen',
    nameEn: 'Pollen Pulse',
    spell: {
      id: 'orc-015',
      cost: 90,
      shape: { type: 'LINE', length: 2 },
      effects: [
        { type: 'DAMAGE', casterHpPct: 13 },
        { type: 'DOT', casterHpPct: 2, durationMs: 4000 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 20,
          durationMs: 3000,
          to: 'SELF',
        },
      ],
    },
  },
  // Snaga — UNCOMMON FIGHTER DARK
  'ORC-016': {
    nameFr: 'Griffe de tourment',
    nameEn: 'Torment Claw',
    spell: {
      id: 'orc-016',
      cost: 90,
      startEnergy: 60,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 40, hits: 3 },
        { type: 'STATUS', status: 'SILENCE', durationMs: 2000 },
      ],
    },
  },
  // Vrok — UNCOMMON FIGHTER NATURE
  'ORC-017': {
    nameFr: 'Garde de lierre',
    nameEn: 'Ivy Guard',
    spell: {
      id: 'orc-017',
      cost: 110,
      shape: { type: 'SELF' },
      effects: [
        { type: 'SHIELD', casterHpPct: 38, durationMs: 5000 },
        { type: 'STATUS', status: 'REGEN', pct: 3, durationMs: 3000 },
      ],
    },
  },
  // Hagga — UNCOMMON FIGHTER EARTH
  'ORC-018': {
    nameFr: 'Griffe de fer',
    nameEn: 'Iron Claw',
    spell: {
      id: 'orc-018',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 95, hits: 2 },
        {
          type: 'SHIELD',
          defPct: 190,
          durationMs: 5000,
          to: 'ALL_ALLIES',
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
        },
      ],
    },
  },
  // Gorbag — UNCOMMON BALANCED NATURE
  'ORC-019': {
    nameFr: 'Nuée de venin',
    nameEn: 'Venom Swarm',
    spell: {
      id: 'orc-019',
      cost: 80,
      startEnergy: 60,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', defPct: 130 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 2,
          durationMs: 4000,
          to: 'SELF',
        },
      ],
    },
  },
  // Shakka — UNCOMMON RANGER EARTH
  'ORC-020': {
    nameFr: 'Morsure d’ardoise',
    nameEn: 'Slate Bite',
    spell: {
      id: 'orc-020',
      cost: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 115, hits: 2 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 30,
          durationMs: 4000,
          to: 'SELF',
        },
      ],
    },
  },
  // Ghazruk — UNCOMMON MAGE NATURE
  'ORC-021': {
    nameFr: 'Tourbillon de pollen',
    nameEn: 'Pollen Whirl',
    spell: {
      id: 'orc-021',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 85 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 2,
          durationMs: 4000,
          to: 'SELF',
        },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 20,
          durationMs: 5000,
          to: 'LOWEST_ALLY',
        },
      ],
    },
  },
  // Grosh Griffes-de-Fer — UNCOMMON BALANCED EARTH
  'ORC-022': {
    nameFr: 'Assaut du séisme',
    nameEn: 'Quake Assault',
    spell: {
      id: 'orc-022',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 80 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 15,
          durationMs: 4000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Ghazûl le Boucher — RARE FIGHTER FIRE
  'ORC-023': {
    nameFr: 'Tempête de cendre',
    nameEn: 'Ash Storm',
    spell: {
      id: 'orc-023',
      cost: 90,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 140 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 15,
          durationMs: 3000,
          to: 'SELF',
        },
      ],
    },
  },
  // Urza la Guerrière — RARE BALANCED FIRE
  'ORC-024': {
    nameFr: 'Estoc de lave',
    nameEn: 'Lava Thrust',
    spell: {
      id: 'orc-024',
      cost: 80,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 40, hits: 3 },
        { type: 'DAMAGE_MAX_HP', pct: 4 },
        { type: 'STATUS', status: 'COUNTER', durationMs: 3000, to: 'SELF' },
      ],
    },
  },
  // Dûrz le Chaman — RARE MAGE EARTH
  'ORC-025': {
    nameFr: 'Lame de fer',
    nameEn: 'Iron Blade',
    spell: {
      id: 'orc-025',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 30, hits: 3 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 20,
          durationMs: 5000,
          to: 'SELF',
        },
        { type: 'STATUS', status: 'FREEZE', durationMs: 1500 },
      ],
    },
  },
  // Urgash — RARE TANK FIRE
  'ORC-026': {
    nameFr: 'Onde de braise',
    nameEn: 'Ember Pulse',
    spell: {
      id: 'orc-026',
      cost: 120,
      startEnergy: 60,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 65 },
        {
          type: 'ENERGY_DRAIN',
          pct: 30,
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
        },
      ],
    },
  },
  // Rokthar — RARE TANK FIRE
  'ORC-027': {
    nameFr: 'Onde du foyer',
    nameEn: 'Hearth Pulse',
    spell: {
      id: 'orc-027',
      cost: 120,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 25, hits: 3 },
        {
          type: 'STATUS',
          status: 'IMMUNITY',
          durationMs: 2000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Maugrim Chef-de-Guerre — EPIC FIGHTER WATER
  'ORC-028': {
    nameFr: 'Hurlement de Maugrim',
    nameEn: 'Maugrim’s Howl',
    spell: {
      id: 'orc-028',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 40 },
        { type: 'STATUS', status: 'ATK_DOWN', pct: 25, durationMs: 4000 },
        { type: 'STATUS', status: 'COUNTER', durationMs: 4000, to: 'SELF' },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 30,
          durationMs: 5000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Mok'Tara la Cheffe — EPIC BALANCED WATER
  'ORC-029': {
    nameFr: 'Marque de Mok’Tara',
    nameEn: 'Mok’Tara’s Mark',
    spell: {
      id: 'orc-029',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 125 },
        { type: 'STATUS', status: 'MARK', pct: 25, durationMs: 5000 },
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
  // Rok'na la Berserkeuse — EPIC FIGHTER FIRE
  'ORC-030': {
    nameFr: 'Rage de Rok’na',
    nameEn: 'Rok’na’s Rage',
    spell: {
      id: 'orc-030',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'SELF' },
      effects: [
        { type: 'HEAL', casterHpPct: 5 },
        { type: 'STATUS', status: 'ATK_UP', pct: 40, durationMs: 5000 },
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
  // Thogg — EPIC FIGHTER WATER
  'ORC-031': {
    nameFr: 'Écrasement de Thogg',
    nameEn: 'Thogg’s Smash',
    spell: {
      id: 'orc-031',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 9 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 3000 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 25,
          durationMs: 5000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Gor'Thak le Dévastateur — LEGENDARY FIGHTER FIRE
  'ORC-032': {
    nameFr: 'Dévastation',
    nameEn: 'Devastation',
    spell: {
      id: 'orc-032',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 120 },
        { type: 'EXECUTE', belowPct: 20 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 40, durationMs: 6000 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 35,
          durationMs: 6000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
}
