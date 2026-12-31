import type { CardSpell } from './card-spell'

export const DWARFS_SPELLS: Record<string, CardSpell> = {
  // Borin le Mineur — COMMON BALANCED FIRE
  'NAI-001': {
    nameFr: 'Déferlante du foyer',
    nameEn: 'Hearth Surge',
    spell: {
      id: 'nai-001',
      cost: 110,
      startEnergy: 50,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 160 },
        {
          type: 'DOT',
          atkPct: 20,
          durationMs: 3000,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
      ],
    },
  },
  // Durga le Guerrier — COMMON TANK FIRE
  'NAI-002': {
    nameFr: 'Déferlante de lave',
    nameEn: 'Lava Surge',
    spell: {
      id: 'nai-002',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 60 },
        {
          type: 'STATUS',
          status: 'DEF_DOWN',
          pct: 30,
          durationMs: 3000,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Torvald l'Arbalétrier — COMMON BALANCED EARTH
  'NAI-003': {
    nameFr: 'Salve de granit',
    nameEn: 'Granite Volley',
    spell: {
      id: 'nai-003',
      cost: 100,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 95 },
        { type: 'DAMAGE_MAX_HP', pct: 8 },
        { type: 'DISPEL' },
      ],
    },
  },
  // Astrid l'Exploratrice — COMMON FIGHTER EARTH
  'NAI-004': {
    nameFr: 'Tourbillon de roche',
    nameEn: 'Rock Whirl',
    spell: {
      id: 'nai-004',
      cost: 90,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 95 },
        { type: 'DAMAGE', atkPct: 45, when: { if: 'TARGET_HAS_DEBUFF' } },
        { type: 'SHIELD', defPct: 95, durationMs: 3000, to: 'SELF' },
      ],
    },
  },
  // Borin — COMMON TANK FIRE
  'NAI-005': {
    nameFr: 'Morsure de suie',
    nameEn: 'Soot Bite',
    spell: {
      id: 'nai-005',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', defPct: 80 },
        { type: 'DOT', atkPct: 20, durationMs: 3000 },
        {
          type: 'STATUS',
          status: 'REFLECT',
          pct: 20,
          durationMs: 3000,
          to: 'SELF',
        },
      ],
    },
  },
  // Durin — COMMON TANK EARTH
  'NAI-006': {
    nameFr: 'Onde de fer',
    nameEn: 'Iron Pulse',
    spell: {
      id: 'nai-006',
      cost: 100,
      shape: { type: 'RING', radius: 2 },
      effects: [
        { type: 'DAMAGE', casterHpPct: 5 },
        { type: 'SHIELD', casterHpPct: 5, durationMs: 4000, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Thraina — COMMON TANK NATURE
  'NAI-007': {
    nameFr: 'Serment de mousse',
    nameEn: 'Moss Oath',
    spell: {
      id: 'nai-007',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'SELF' },
      effects: [
        { type: 'SHIELD', casterHpPct: 10, durationMs: 5000 },
        { type: 'STATUS', status: 'REGEN', pct: 2, durationMs: 3000 },
        { type: 'STATUS', status: 'REFLECT', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Balin — COMMON TANK FIRE
  'NAI-008': {
    nameFr: 'Salve de cendre',
    nameEn: 'Ash Volley',
    spell: {
      id: 'nai-008',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', defPct: 45 },
        { type: 'STATUS', status: 'ATK_DOWN', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Brokk — COMMON TANK NATURE
  'NAI-009': {
    nameFr: 'Tourbillon de ronces',
    nameEn: 'Bramble Whirl',
    spell: {
      id: 'nai-009',
      cost: 100,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 15, hits: 3 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 3,
          durationMs: 4000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Dvalin — COMMON BALANCED EARTH
  'NAI-010': {
    nameFr: 'Coup de silex',
    nameEn: 'Flint Blow',
    spell: {
      id: 'nai-010',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 70 },
        {
          type: 'DAMAGE',
          atkPct: 35,
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
        },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 40,
          durationMs: 3000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Onar — COMMON TANK DARK
  'NAI-011': {
    nameFr: 'Griffe de minuit',
    nameEn: 'Midnight Claw',
    spell: {
      id: 'nai-011',
      cost: 90,
      startEnergy: 60,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 20, hits: 2 },
        { type: 'ENERGY_DRAIN', pct: 30 },
        { type: 'SHIELD', casterHpPct: 4, durationMs: 5000, to: 'LOWEST_ALLY' },
      ],
    },
  },
  // Helgi — COMMON BALANCED EARTH
  'NAI-012': {
    nameFr: 'Vague de fer',
    nameEn: 'Iron Wave',
    spell: {
      id: 'nai-012',
      cost: 120,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', defPct: 270 },
        { type: 'STATUS', status: 'FREEZE', durationMs: 2000 },
      ],
    },
  },
  // Brunulf — COMMON TANK EARTH
  'NAI-013': {
    nameFr: 'Tempête de roche',
    nameEn: 'Rock Storm',
    spell: {
      id: 'nai-013',
      cost: 120,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 75 },
        { type: 'ENERGY_DRAIN', pct: 30 },
      ],
    },
  },
  // Sigurd — COMMON BALANCED FIRE
  'NAI-014': {
    nameFr: 'Assaut de cendre',
    nameEn: 'Ash Assault',
    spell: {
      id: 'nai-014',
      cost: 120,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 12, hits: 2 },
        { type: 'DOT', atkPct: 25, durationMs: 4000 },
        {
          type: 'STATUS',
          status: 'REFLECT',
          pct: 20,
          durationMs: 3000,
          to: 'SELF',
        },
      ],
    },
  },
  // Dagfinn — COMMON TANK EARTH
  'NAI-015': {
    nameFr: 'Souffle de fer',
    nameEn: 'Iron Breath',
    spell: {
      id: 'nai-015',
      cost: 120,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', defPct: 65 },
        {
          type: 'STATUS',
          status: 'STUN',
          durationMs: 1000,
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
        },
      ],
    },
  },
  // Hildir — COMMON TANK LIGHT
  'NAI-016': {
    nameFr: 'Tempête de l’aurore',
    nameEn: 'Aurora Storm',
    spell: {
      id: 'nai-016',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 4 },
        { type: 'CLEANSE', to: 'SELF' },
        { type: 'STATUS', status: 'COUNTER', durationMs: 4000, to: 'SELF' },
      ],
    },
  },
  // Greta — UNCOMMON TANK EARTH
  'NAI-017': {
    nameFr: 'Frappe de fer',
    nameEn: 'Iron Strike',
    spell: {
      id: 'nai-017',
      cost: 110,
      startEnergy: 60,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', defPct: 65 },
        { type: 'SHIELD', defPct: 65, durationMs: 3000, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Torgar — UNCOMMON TANK FIRE
  'NAI-018': {
    nameFr: 'Nuée de suie',
    nameEn: 'Soot Swarm',
    spell: {
      id: 'nai-018',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 45 },
        {
          type: 'STATUS',
          status: 'DEF_DOWN',
          pct: 40,
          durationMs: 4000,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
        {
          type: 'STATUS',
          status: 'REFLECT',
          pct: 20,
          durationMs: 3000,
          to: 'SELF',
        },
      ],
    },
  },
  // Haldor le Marteleur — UNCOMMON TANK FIRE
  'NAI-019': {
    nameFr: 'Déferlante du brasier',
    nameEn: 'Blaze Surge',
    spell: {
      id: 'nai-019',
      cost: 110,
      startEnergy: 60,
      shape: { type: 'RING', radius: 2 },
      effects: [
        { type: 'DAMAGE', atkPct: 80 },
        {
          type: 'STATUS',
          status: 'DEF_DOWN',
          pct: 20,
          durationMs: 4000,
          when: { if: 'TARGET_HAS_DEBUFF' },
        },
      ],
    },
  },
  // Borin le Lanceur de Haches — UNCOMMON BALANCED EARTH
  'NAI-020': {
    nameFr: 'Onde du séisme',
    nameEn: 'Quake Pulse',
    spell: {
      id: 'nai-020',
      cost: 80,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 75 },
        { type: 'SHIELD', maxHpPct: 8, durationMs: 5000, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Durina Double-Hache — UNCOMMON TANK EARTH
  'NAI-021': {
    nameFr: 'Salve de roche',
    nameEn: 'Rock Volley',
    spell: {
      id: 'nai-021',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 4 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 20,
          durationMs: 4000,
          to: 'SELF',
        },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 3,
          durationMs: 3000,
          to: 'SELF',
        },
      ],
    },
  },
  // Thrain le Mineur — UNCOMMON BALANCED FIRE
  'NAI-022': {
    nameFr: 'Vague de fournaise',
    nameEn: 'Furnace Wave',
    spell: {
      id: 'nai-022',
      cost: 120,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 185 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 2,
          durationMs: 4000,
          to: 'SELF',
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
  // Forgemaître Brokk — RARE FIGHTER FIRE
  'NAI-023': {
    nameFr: 'Tourbillon de fournaise',
    nameEn: 'Furnace Whirl',
    spell: {
      id: 'nai-023',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', casterHpPct: 12 },
        { type: 'STATUS', status: 'MARK', pct: 15, durationMs: 4000 },
      ],
    },
  },
  // Helga Marteau-de-Fer — RARE TANK EARTH
  'NAI-024': {
    nameFr: 'Tourbillon de poussière',
    nameEn: 'Dust Whirl',
    spell: {
      id: 'nai-024',
      cost: 110,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', defPct: 25, hits: 3 },
        {
          type: 'STATUS',
          status: 'SPD_UP',
          pct: 20,
          durationMs: 3000,
          to: 'SELF',
          when: { if: 'TARGET_HAS_DEBUFF' },
        },
        { type: 'SHIELD', defPct: 40, durationMs: 5000, to: 'SELF' },
      ],
    },
  },
  // Dvalin le Runiste — RARE BALANCED NATURE
  'NAI-025': {
    nameFr: 'Griffe de pollen',
    nameEn: 'Pollen Claw',
    spell: {
      id: 'nai-025',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 145 },
        { type: 'DAMAGE', atkPct: 75, when: { if: 'TARGET_HAS_DEBUFF' } },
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
  // Sigrid la Prêtresse — RARE TANK EARTH
  'NAI-026': {
    nameFr: 'Vague de granit',
    nameEn: 'Granite Wave',
    spell: {
      id: 'nai-026',
      cost: 100,
      shape: { type: 'RING', radius: 2 },
      effects: [
        { type: 'DAMAGE', defPct: 55 },
        { type: 'SHIELD', defPct: 55, durationMs: 3000, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Balin le Garde — RARE SUPPORT WATER
  'NAI-027': {
    nameFr: 'Égide des marées',
    nameEn: 'Tide Aegis',
    spell: {
      id: 'nai-027',
      cost: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'SHIELD', defPct: 130, durationMs: 5000 },
        { type: 'HEAL', defPct: 130 },
      ],
    },
  },
  // Brokk Frappe-Enclume — RARE FIGHTER FIRE
  'NAI-028': {
    nameFr: 'Onde du brasier',
    nameEn: 'Blaze Pulse',
    spell: {
      id: 'nai-028',
      cost: 100,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 100 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
      ],
    },
  },
  // Thrain Briseroc — EPIC TANK FIRE
  'NAI-029': {
    nameFr: 'Briseroc',
    nameEn: 'Rockbreaker',
    spell: {
      id: 'nai-029',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', defPct: 95 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 40, durationMs: 5000 },
        { type: 'PUSH', cells: 1 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 35,
          durationMs: 5000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Dvalin Grande-Hache — EPIC TANK WATER
  'NAI-030': {
    nameFr: 'Forge de Dvalin',
    nameEn: 'Dvalin’s Forge',
    spell: {
      id: 'nai-030',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'SHIELD', defPct: 80, durationMs: 5000 },
        { type: 'STATUS', status: 'DEF_UP', pct: 20, durationMs: 5000 },
        { type: 'STATUS', status: 'ATK_UP', pct: 15, durationMs: 5000 },
      ],
    },
  },
  // Roi Khazadûm — LEGENDARY TANK LIGHT
  'NAI-031': {
    nameFr: 'Serment de la montagne',
    nameEn: 'Oath of the Mountain',
    spell: {
      id: 'nai-031',
      cost: 120,
      startEnergy: 120,
      shape: { type: 'RING', radius: 2 },
      effects: [
        { type: 'DAMAGE', defPct: 50 },
        { type: 'STATUS', status: 'TAUNT', durationMs: 3000 },
        { type: 'STATUS', status: 'ENDURE', durationMs: 3000, to: 'SELF' },
        { type: 'SHIELD', maxHpPct: 12, durationMs: 6000, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Reine Brunhilde — LEGENDARY FIGHTER FIRE
  'NAI-032': {
    nameFr: 'Poudre noire',
    nameEn: 'Black Powder',
    spell: {
      id: 'nai-032',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 60 },
        { type: 'BOMB', atkPct: 100, delayMs: 2000 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 40, durationMs: 6000 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 25,
          durationMs: 6000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
}
