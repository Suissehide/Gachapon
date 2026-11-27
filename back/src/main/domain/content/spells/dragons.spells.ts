import type { CardSpell } from './card-spell'

export const DRAGONS_SPELLS: Record<string, CardSpell> = {
  // Vipereau — COMMON FIGHTER FIRE
  'DRA-001': {
    nameFr: 'Nuée de lave',
    nameEn: 'Lava Swarm',
    spell: {
      id: 'dra-001',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 25, hits: 3 },
        { type: 'DOT', atkPct: 30, durationMs: 3000 },
      ],
    },
  },
  // Verdoyant — COMMON RANGER FIRE
  'DRA-002': {
    nameFr: 'Assaut de fournaise',
    nameEn: 'Furnace Assault',
    spell: {
      id: 'dra-002',
      cost: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 245 },
        { type: 'STATUS', status: 'ATK_DOWN', pct: 15, durationMs: 3000 },
      ],
    },
  },
  // Pyrax — COMMON FIGHTER WATER
  'DRA-003': {
    nameFr: 'Assaut du torrent',
    nameEn: 'Torrent Assault',
    spell: {
      id: 'dra-003',
      cost: 80,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 55, hits: 3 },
        { type: 'DISPEL' },
        {
          type: 'DOT',
          atkPct: 30,
          durationMs: 4000,
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
        },
      ],
    },
  },
  // Frosti — COMMON MAGE NATURE
  'DRA-004': {
    nameFr: 'Tourbillon de racines',
    nameEn: 'Root Whirl',
    spell: {
      id: 'dra-004',
      cost: 90,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 50, hits: 2 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 2,
          durationMs: 3000,
          to: 'LOWEST_ALLY',
          when: { if: 'TARGET_HAS_DEBUFF' },
        },
        {
          type: 'STATUS',
          status: 'SPD_UP',
          pct: 25,
          durationMs: 3000,
          to: 'LOWEST_ALLY',
        },
      ],
    },
  },
  // Verdax — COMMON FIGHTER FIRE
  'DRA-005': {
    nameFr: 'Assaut de lave',
    nameEn: 'Lava Assault',
    spell: {
      id: 'dra-005',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 24 },
        {
          type: 'DAMAGE',
          atkPct: 120,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 30, durationMs: 3000 },
      ],
    },
  },
  // Skarn — COMMON TANK NATURE
  'DRA-006': {
    nameFr: 'Coup de pollen',
    nameEn: 'Pollen Blow',
    spell: {
      id: 'dra-006',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', defPct: 105 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 3,
          durationMs: 3000,
          to: 'LOWEST_ALLY',
        },
      ],
    },
  },
  // Noxis — COMMON FIGHTER EARTH
  'DRA-007': {
    nameFr: 'Vague d’argile',
    nameEn: 'Clay Wave',
    spell: {
      id: 'dra-007',
      cost: 100,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', casterHpPct: 14 },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 60, durationMs: 4000 },
      ],
    },
  },
  // Bronz — COMMON MAGE LIGHT
  'DRA-008': {
    nameFr: 'Tourbillon d’étoile',
    nameEn: 'Star Whirl',
    spell: {
      id: 'dra-008',
      cost: 120,
      shape: { type: 'CONE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 50, hits: 2 },
        { type: 'STATUS', status: 'COUNTER', durationMs: 3000, to: 'SELF' },
      ],
    },
  },
  // Glacis — COMMON BALANCED DARK
  'DRA-009': {
    nameFr: 'Percée du crépuscule',
    nameEn: 'Dusk Breach',
    spell: {
      id: 'dra-009',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 50 },
        { type: 'STATUS', status: 'SILENCE', durationMs: 3000 },
        {
          type: 'DOT',
          atkPct: 30,
          durationMs: 3000,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
      ],
    },
  },
  // Venn — COMMON BALANCED WATER
  'DRA-010': {
    nameFr: 'Morsure du torrent',
    nameEn: 'Torrent Bite',
    spell: {
      id: 'dra-010',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 225 },
        {
          type: 'STATUS',
          status: 'SPD_DOWN',
          pct: 15,
          durationMs: 4000,
          when: { if: 'ALLY_DEAD' },
        },
      ],
    },
  },
  // Aurex — COMMON BALANCED NATURE
  'DRA-011': {
    nameFr: 'Coup de lierre',
    nameEn: 'Ivy Blow',
    spell: {
      id: 'dra-011',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 295 },
        { type: 'PUSH', cells: 2 },
      ],
    },
  },
  // Sylvax — COMMON MAGE FIRE
  'DRA-012': {
    nameFr: 'Vague du brasier',
    nameEn: 'Blaze Wave',
    spell: {
      id: 'dra-012',
      cost: 110,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 90 },
        { type: 'DOT', atkPct: 20, durationMs: 3000 },
        { type: 'PUSH', cells: 1, when: { if: 'TARGET_HP_BELOW', pct: 30 } },
      ],
    },
  },
  // Ignis — COMMON FIGHTER WATER
  'DRA-013': {
    nameFr: 'Coup de grêle',
    nameEn: 'Hail Blow',
    spell: {
      id: 'dra-013',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 18 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 25, durationMs: 4000 },
      ],
    },
  },
  // Cindra — COMMON MAGE FIRE
  'DRA-014': {
    nameFr: 'Tempête du brasier',
    nameEn: 'Blaze Storm',
    spell: {
      id: 'dra-014',
      cost: 110,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 120 },
        { type: 'DOT', atkPct: 25, durationMs: 3000 },
      ],
    },
  },
  // Vextra — UNCOMMON RANGER FIRE
  'DRA-015': {
    nameFr: 'Lame de lave',
    nameEn: 'Lava Blade',
    spell: {
      id: 'dra-015',
      cost: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 105 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 20,
          durationMs: 4000,
          to: 'ALL_ALLIES',
        },
        {
          type: 'STATUS',
          status: 'REFLECT',
          pct: 30,
          durationMs: 3000,
          to: 'SELF',
        },
      ],
    },
  },
  // Drakon — UNCOMMON TANK FIRE
  'DRA-016': {
    nameFr: 'Prière d’étincelles',
    nameEn: 'Spark Prayer',
    spell: {
      id: 'dra-016',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'SELF' },
      effects: [
        { type: 'HEAL', casterHpPct: 11 },
        { type: 'STATUS', status: 'ATK_UP', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Myrr — UNCOMMON FIGHTER FIRE
  'DRA-017': {
    nameFr: 'Souffle de braise',
    nameEn: 'Ember Breath',
    spell: {
      id: 'dra-017',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 105 },
        { type: 'DAMAGE', atkPct: 55, when: { if: 'TARGET_HAS_DEBUFF' } },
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
  // Pyrax — UNCOMMON MAGE LIGHT
  'DRA-018': {
    nameFr: 'Tempête d’aube',
    nameEn: 'Dawn Storm',
    spell: {
      id: 'dra-018',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 80 },
        { type: 'ENERGY_GIVE', pct: 15, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Frosti — UNCOMMON BALANCED FIRE
  'DRA-019': {
    nameFr: 'Tourbillon d’étincelles',
    nameEn: 'Spark Whirl',
    spell: {
      id: 'dra-019',
      cost: 110,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 120 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 40, durationMs: 3000 },
        { type: 'PUSH', cells: 1, when: { if: 'TARGET_HP_BELOW', pct: 30 } },
      ],
    },
  },
  // Verdax — UNCOMMON BALANCED FIRE
  'DRA-020': {
    nameFr: 'Onde de lave',
    nameEn: 'Lava Pulse',
    spell: {
      id: 'dra-020',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 145 },
        {
          type: 'STATUS',
          status: 'IMMUNITY',
          durationMs: 3000,
          to: 'LOWEST_ALLY',
        },
      ],
    },
  },
  // Cendrefeu — RARE MAGE FIRE
  'DRA-021': {
    nameFr: 'Nuée d’étincelles',
    nameEn: 'Spark Swarm',
    spell: {
      id: 'dra-021',
      cost: 80,
      shape: { type: 'CONE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 35 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 30,
          durationMs: 3000,
          to: 'SELF',
        },
        { type: 'DAMAGE_MAX_HP', pct: 4 },
      ],
    },
  },
  // Maredrak — RARE FIGHTER FIRE
  'DRA-022': {
    nameFr: 'Tourbillon de braise',
    nameEn: 'Ember Whirl',
    spell: {
      id: 'dra-022',
      cost: 110,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 165 },
        { type: 'PULL', cells: 1 },
      ],
    },
  },
  // Skarn — RARE BALANCED NATURE
  'DRA-023': {
    nameFr: 'Déferlante de venin',
    nameEn: 'Venom Surge',
    spell: {
      id: 'dra-023',
      cost: 120,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 230 },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 40, durationMs: 4000 },
      ],
    },
  },
  // Noxis — RARE MAGE NATURE
  'DRA-024': {
    nameFr: 'Tempête de mousse',
    nameEn: 'Moss Storm',
    spell: {
      id: 'dra-024',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 85 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 3,
          durationMs: 3000,
          to: 'LOWEST_ALLY',
        },
      ],
    },
  },
  // Givrebise — EPIC TANK FIRE
  'DRA-025': {
    nameFr: 'Souffle de Givrebise',
    nameEn: 'Givrebise’s Breath',
    spell: {
      id: 'dra-025',
      cost: 110,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', defPct: 60 },
        { type: 'STATUS', status: 'ATK_DOWN', pct: 20, durationMs: 3000 },
        { type: 'PUSH', cells: 1 },
      ],
    },
  },
  // Ombrelaile — EPIC FIGHTER EARTH
  'DRA-026': {
    nameFr: 'Piqué d’Ombrelaile',
    nameEn: 'Ombrelaile’s Dive',
    spell: {
      id: 'dra-026',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 40 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
        { type: 'PUSH', cells: 1 },
      ],
    },
  },
  // Foudrelame — EPIC BALANCED FIRE
  'DRA-027': {
    nameFr: 'Éclair de Foudrelame',
    nameEn: 'Foudrelame’s Bolt',
    spell: {
      id: 'dra-027',
      cost: 100,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 60, hits: 3 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Bronz — EPIC FIGHTER EARTH
  'DRA-028': {
    nameFr: 'Écailles de bronze',
    nameEn: 'Bronze Scales',
    spell: {
      id: 'dra-028',
      cost: 100,
      shape: { type: 'SELF' },
      effects: [
        { type: 'SHIELD', defPct: 325, durationMs: 5000 },
        { type: 'STATUS', status: 'COUNTER', durationMs: 4000 },
        { type: 'STATUS', status: 'DEF_UP', pct: 30, durationMs: 5000 },
      ],
    },
  },
  // Pyraxis l'Ancien — LEGENDARY TANK FIRE
  'DRA-029': {
    nameFr: 'Souffle de l’Ancien',
    nameEn: 'Breath of the Ancient',
    spell: {
      id: 'dra-029',
      cost: 140,
      shape: { type: 'RING', radius: 2 },
      effects: [
        { type: 'DAMAGE', casterHpPct: 5 },
        { type: 'DOT', atkPct: 15, durationMs: 3000 },
        { type: 'STATUS', status: 'TAUNT', durationMs: 2000 },
      ],
    },
  },
  // Aurélion l'Astral — LEGENDARY TANK FIRE
  'DRA-030': {
    nameFr: 'Voûte astrale',
    nameEn: 'Astral Vault',
    spell: {
      id: 'dra-030',
      cost: 130,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'SHIELD', casterHpPct: 6, durationMs: 5000 },
        { type: 'STATUS', status: 'ATK_UP', pct: 20, durationMs: 4000 },
        { type: 'ENERGY_GIVE', pct: 15 },
      ],
    },
  },
}
