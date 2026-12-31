import type { CardSpell } from './card-spell'

export const FAIRIES_SPELLS: Record<string, CardSpell> = {
  // Sylvain — COMMON MAGE NATURE
  'FEE-001': {
    nameFr: 'Onde de ronces',
    nameEn: 'Bramble Pulse',
    spell: {
      id: 'fee-001',
      cost: 110,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 100 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 3,
          durationMs: 3000,
          to: 'SELF',
        },
        { type: 'STATUS', status: 'IMMUNITY', durationMs: 2000, to: 'SELF' },
      ],
    },
  },
  // Lys — COMMON SUPPORT NATURE
  'FEE-002': {
    nameFr: 'Prière de venin',
    nameEn: 'Venom Prayer',
    spell: {
      id: 'fee-002',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'LOWEST_ALLY' },
      effects: [
        { type: 'HEAL', casterHpPct: 19 },
        { type: 'STATUS', status: 'REGEN', pct: 3, durationMs: 3000 },
      ],
    },
  },
  // Aubépin — COMMON RANGER EARTH
  'FEE-003': {
    nameFr: 'Estoc de poussière',
    nameEn: 'Dust Thrust',
    spell: {
      id: 'fee-003',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 225 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 20,
          durationMs: 3000,
          to: 'LOWEST_ALLY',
        },
      ],
    },
  },
  // Rosée la Bretteuse — COMMON ASSASSIN WATER
  'FEE-004': {
    nameFr: 'Bond de givre',
    nameEn: 'Frost Leap',
    spell: {
      id: 'fee-004',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 85 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 4000 },
        { type: 'STATUS', status: 'MARK', pct: 15, durationMs: 4000 },
      ],
    },
  },
  // Genêt — COMMON TANK FIRE
  'FEE-005': {
    nameFr: 'Tourbillon de braise',
    nameEn: 'Ember Whirl',
    spell: {
      id: 'fee-005',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', casterHpPct: 3, hits: 2 },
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
  // Fougère Perle-de-Rosée — COMMON SUPPORT NATURE
  'FEE-006': {
    nameFr: 'Rosée de ronces',
    nameEn: 'Bramble Dew',
    spell: {
      id: 'fee-006',
      cost: 120,
      shape: { type: 'LOWEST_ALLY' },
      effects: [
        { type: 'HEAL', maxHpPct: 30 },
        { type: 'STATUS', status: 'REGEN', pct: 2, durationMs: 4000 },
        { type: 'STATUS', status: 'SPD_UP', pct: 20, durationMs: 4000 },
      ],
    },
  },
  // Houx — COMMON MAGE WATER
  'FEE-007': {
    nameFr: 'Onde des marées',
    nameEn: 'Tide Pulse',
    spell: {
      id: 'fee-007',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 55 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 3,
          durationMs: 4000,
          to: 'LOWEST_ALLY',
        },
        {
          type: 'DOT',
          atkPct: 35,
          durationMs: 4000,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
      ],
    },
  },
  // Iris — COMMON FIGHTER NATURE
  'FEE-008': {
    nameFr: 'Tempête de pollen',
    nameEn: 'Pollen Storm',
    spell: {
      id: 'fee-008',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 40, hits: 2 },
        {
          type: 'DOT',
          casterHpPct: 2,
          durationMs: 4000,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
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
  // Cyprès — COMMON MAGE DARK
  'FEE-009': {
    nameFr: 'Nuée d’ombre',
    nameEn: 'Shadow Swarm',
    spell: {
      id: 'fee-009',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 40, hits: 2 },
        {
          type: 'DAMAGE',
          atkPct: 40,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        { type: 'DISPEL', when: { if: 'ALLY_DEAD' } },
      ],
    },
  },
  // Chardon la Tisseuse de Sorts — COMMON MAGE FIRE
  'FEE-010': {
    nameFr: 'Tourbillon du foyer',
    nameEn: 'Hearth Whirl',
    spell: {
      id: 'fee-010',
      cost: 90,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 40 },
        { type: 'DOT', atkPct: 30, durationMs: 3000 },
        {
          type: 'STATUS',
          status: 'SPD_UP',
          pct: 15,
          durationMs: 3000,
          to: 'SELF',
        },
      ],
    },
  },
  // Osmond — COMMON SUPPORT NATURE
  'FEE-011': {
    nameFr: 'Veille de pollen',
    nameEn: 'Pollen Vigil',
    spell: {
      id: 'fee-011',
      cost: 100,
      shape: { type: 'LOWEST_ALLY' },
      effects: [
        { type: 'HEAL', defPct: 330 },
        { type: 'STATUS', status: 'REGEN', pct: 3, durationMs: 3000 },
      ],
    },
  },
  // Astérie — COMMON RANGER DARK
  'FEE-012': {
    nameFr: 'Nuée de minuit',
    nameEn: 'Midnight Swarm',
    spell: {
      id: 'fee-012',
      cost: 100,
      shape: { type: 'LINE', length: 4 },
      effects: [{ type: 'DAMAGE', atkPct: 125 }, { type: 'DISPEL' }],
    },
  },
  // Mélilot — COMMON ASSASSIN NATURE
  'FEE-013': {
    nameFr: 'Lame de pollen',
    nameEn: 'Pollen Blade',
    spell: {
      id: 'fee-013',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 115, hits: 2 },
        {
          type: 'STATUS',
          status: 'ANTI_HEAL',
          pct: 60,
          durationMs: 4000,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
      ],
    },
  },
  // Flora — COMMON TANK NATURE
  'FEE-014': {
    nameFr: 'Rempart de venin',
    nameEn: 'Venom Rampart',
    spell: {
      id: 'fee-014',
      cost: 90,
      startEnergy: 50,
      shape: { type: 'SELF' },
      effects: [
        { type: 'SHIELD', defPct: 70, durationMs: 4000 },
        { type: 'STATUS', status: 'REGEN', pct: 2, durationMs: 4000 },
        { type: 'STATUS', status: 'IMMUNITY', durationMs: 3000 },
      ],
    },
  },
  // Lilas — COMMON SUPPORT NATURE
  'FEE-015': {
    nameFr: 'Carapace de venin',
    nameEn: 'Venom Shell',
    spell: {
      id: 'fee-015',
      cost: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'SHIELD', maxHpPct: 8, durationMs: 4000 },
        { type: 'STATUS', status: 'REGEN', pct: 3, durationMs: 4000 },
        { type: 'STATUS', status: 'DEF_UP', pct: 30, durationMs: 3000 },
      ],
    },
  },
  // Aubépine la Porte-Lanterne — COMMON SUPPORT FIRE
  'FEE-016': {
    nameFr: 'Égide de lave',
    nameEn: 'Lava Aegis',
    spell: {
      id: 'fee-016',
      cost: 100,
      shape: { type: 'LOWEST_ALLY' },
      effects: [
        { type: 'SHIELD', atkPct: 325, durationMs: 5000 },
        { type: 'STATUS', status: 'SPD_UP', pct: 15, durationMs: 4000 },
      ],
    },
  },
  // Nébule — COMMON ASSASSIN WATER
  'FEE-017': {
    nameFr: 'Ruée d’averse',
    nameEn: 'Downpour Rush',
    spell: {
      id: 'fee-017',
      cost: 110,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 195 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 4000 },
      ],
    },
  },
  // Sorbe — COMMON MAGE FIRE
  'FEE-018': {
    nameFr: 'Tempête de braise',
    nameEn: 'Ember Storm',
    spell: {
      id: 'fee-018',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 55 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 30, durationMs: 3000 },
        {
          type: 'STATUS',
          status: 'SPD_UP',
          pct: 20,
          durationMs: 3000,
          to: 'SELF',
        },
      ],
    },
  },
  // Nard — UNCOMMON MAGE NATURE
  'FEE-019': {
    nameFr: 'Lame de venin',
    nameEn: 'Venom Blade',
    spell: {
      id: 'fee-019',
      cost: 80,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 115 },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 60, durationMs: 4000 },
      ],
    },
  },
  // Sylphine — UNCOMMON FIGHTER EARTH
  'FEE-020': {
    nameFr: 'Tempête de silex',
    nameEn: 'Flint Storm',
    spell: {
      id: 'fee-020',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 40, hits: 3 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 30,
          durationMs: 3000,
          to: 'SELF',
        },
      ],
    },
  },
  // Nyssa — UNCOMMON MAGE LIGHT
  'FEE-021': {
    nameFr: 'Salve de halo',
    nameEn: 'Halo Volley',
    spell: {
      id: 'fee-021',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 85 },
        { type: 'CLEANSE', to: 'SELF' },
      ],
    },
  },
  // Thymel — UNCOMMON MAGE NATURE
  'FEE-022': {
    nameFr: 'Onde de sève',
    nameEn: 'Sap Pulse',
    spell: {
      id: 'fee-022',
      cost: 80,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 60 },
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
  // Amaryllis — UNCOMMON SUPPORT NATURE
  'FEE-023': {
    nameFr: 'Source de venin',
    nameEn: 'Venom Spring',
    spell: {
      id: 'fee-023',
      cost: 100,
      shape: { type: 'LOWEST_ALLY' },
      effects: [
        { type: 'HEAL', maxHpPct: 28 },
        { type: 'STATUS', status: 'REGEN', pct: 2, durationMs: 4000 },
      ],
    },
  },
  // Trèfle — UNCOMMON RANGER NATURE
  'FEE-024': {
    nameFr: 'Lame d’épines',
    nameEn: 'Thorn Blade',
    spell: {
      id: 'fee-024',
      cost: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 245 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 2,
          durationMs: 3000,
          to: 'SELF',
        },
      ],
    },
  },
  // Gwenn — UNCOMMON MAGE WATER
  'FEE-025': {
    nameFr: 'Déferlante de brume',
    nameEn: 'Mist Surge',
    spell: {
      id: 'fee-025',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 25, hits: 2 },
        { type: 'STATUS', status: 'FREEZE', durationMs: 1500 },
      ],
    },
  },
  // Sorbin — RARE ASSASSIN WATER
  'FEE-026': {
    nameFr: 'Estoc des marées',
    nameEn: 'Tide Thrust',
    spell: {
      id: 'fee-026',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 50, hits: 2 },
        { type: 'HEAL', atkPct: 105, to: 'SELF' },
      ],
    },
  },
  // Glycine la Gardienne — RARE TANK NATURE
  'FEE-027': {
    nameFr: 'Onde de venin',
    nameEn: 'Venom Pulse',
    spell: {
      id: 'fee-027',
      cost: 100,
      shape: { type: 'RING', radius: 2 },
      effects: [
        { type: 'DAMAGE', defPct: 25, hits: 3 },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 50, durationMs: 4000 },
      ],
    },
  },
  // Primevère la Fée — RARE SUPPORT NATURE
  'FEE-028': {
    nameFr: 'Carapace de racines',
    nameEn: 'Root Shell',
    spell: {
      id: 'fee-028',
      cost: 80,
      shape: { type: 'LOWEST_ALLY' },
      effects: [
        { type: 'SHIELD', maxHpPct: 22, durationMs: 3000 },
        { type: 'STATUS', status: 'REGEN', pct: 3, durationMs: 3000 },
        { type: 'STATUS', status: 'ATK_UP', pct: 15, durationMs: 3000 },
      ],
    },
  },
  // Vernal — RARE MAGE NATURE
  'FEE-029': {
    nameFr: 'Vague de ronces',
    nameEn: 'Bramble Wave',
    spell: {
      id: 'fee-029',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 30 },
        { type: 'DOT', casterHpPct: 2, durationMs: 5000 },
        { type: 'DAMAGE_MAX_HP', pct: 4 },
      ],
    },
  },
  // Genièvre la Ronce — RARE FIGHTER NATURE
  'FEE-030': {
    nameFr: 'Tourbillon de sève',
    nameEn: 'Sap Whirl',
    spell: {
      id: 'fee-030',
      cost: 90,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 120 },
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
  // Ombrelle — RARE ASSASSIN WATER
  'FEE-031': {
    nameFr: 'Bond du torrent',
    nameEn: 'Torrent Leap',
    spell: {
      id: 'fee-031',
      cost: 80,
      startEnergy: 50,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 15, hits: 2 },
        { type: 'HEAL', atkPct: 35, to: 'SELF' },
        { type: 'STATUS', status: 'ATK_DOWN', pct: 25, durationMs: 3000 },
      ],
    },
  },
  // Aubran — EPIC MAGE EARTH
  'FEE-032': {
    nameFr: 'Poussière d’Aubran',
    nameEn: 'Aubran’s Dust',
    spell: {
      id: 'fee-032',
      cost: 130,
      startEnergy: 130,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 65 },
        { type: 'STATUS', status: 'ATK_DOWN', pct: 20, durationMs: 5000 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 15, durationMs: 5000 },
        { type: 'STATUS', status: 'MARK', pct: 10, durationMs: 5000 },
      ],
    },
  },
  // Muguet la Tisseuse de Sorts — EPIC MAGE FIRE
  'FEE-033': {
    nameFr: 'Trame de sorts',
    nameEn: 'Spellweave',
    spell: {
      id: 'fee-033',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 90 },
        { type: 'STATUS', status: 'SILENCE', durationMs: 2500 },
        { type: 'DISPEL' },
        { type: 'ENERGY_GIVE', pct: 30, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Estrel — EPIC SUPPORT NATURE
  'FEE-034': {
    nameFr: 'Rosée d’Estrel',
    nameEn: 'Estrel’s Dew',
    spell: {
      id: 'fee-034',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'LOWEST_ALLY' },
      effects: [
        { type: 'HEAL', maxHpPct: 19 },
        { type: 'STATUS', status: 'REGEN', pct: 3, durationMs: 4000 },
        {
          type: 'STATUS',
          status: 'SPD_UP',
          pct: 10,
          durationMs: 5000,
          to: 'ALL_ALLIES',
        },
        { type: 'CLEANSE' },
      ],
    },
  },
  // Solène l'Aube — EPIC SUPPORT LIGHT
  'FEE-035': {
    nameFr: 'Premier rayon',
    nameEn: 'First Ray',
    spell: {
      id: 'fee-035',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'HEAL', atkPct: 100 },
        { type: 'CLEANSE' },
        { type: 'ENERGY_GIVE', pct: 20 },
        { type: 'STATUS', status: 'ATK_UP', pct: 10, durationMs: 5000 },
      ],
    },
  },
  // Bruyère l'Archère — LEGENDARY RANGER NATURE
  'FEE-036': {
    nameFr: 'Volée de bruyère',
    nameEn: 'Heather Volley',
    spell: {
      id: 'fee-036',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'ALL_ENEMIES' },
      effects: [
        { type: 'DAMAGE', atkPct: 45 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 25, durationMs: 6000 },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 50, durationMs: 6000 },
      ],
    },
  },
}
