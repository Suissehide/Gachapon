import type { CardSpell } from './card-spell'

export const DRYADS_SPELLS: Record<string, CardSpell> = {
  // Sylvane — COMMON SUPPORT NATURE
  'DRY-001': {
    nameFr: 'Prière de sève',
    nameEn: 'Sap Prayer',
    spell: {
      id: 'dry-001',
      cost: 90,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'HEAL', casterHpPct: 13 },
        { type: 'STATUS', status: 'REGEN', pct: 2, durationMs: 4000 },
      ],
    },
  },
  // Bruyère — COMMON SUPPORT NATURE
  'DRY-002': {
    nameFr: 'Rosée de pollen',
    nameEn: 'Pollen Dew',
    spell: {
      id: 'dry-002',
      cost: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'HEAL', casterHpPct: 8 },
        { type: 'SHIELD', maxHpPct: 8, durationMs: 3000 },
        { type: 'STATUS', status: 'REGEN', pct: 3, durationMs: 3000 },
      ],
    },
  },
  // Aubépine — COMMON FIGHTER NATURE
  'DRY-003': {
    nameFr: 'Griffe d’épines',
    nameEn: 'Thorn Claw',
    spell: {
      id: 'dry-003',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 185 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 3,
          durationMs: 4000,
          to: 'LOWEST_ALLY',
        },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
      ],
    },
  },
  // Fougère — COMMON SUPPORT WATER
  'DRY-004': {
    nameFr: 'Prière de givre',
    nameEn: 'Frost Prayer',
    spell: {
      id: 'dry-004',
      cost: 90,
      shape: { type: 'ALL_ALLIES' },
      effects: [{ type: 'HEAL', maxHpPct: 18 }],
    },
  },
  // Noisette — COMMON RANGER EARTH
  'DRY-005': {
    nameFr: 'Nuée d’ardoise',
    nameEn: 'Slate Swarm',
    spell: {
      id: 'dry-005',
      cost: 100,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 105 },
        { type: 'SHIELD', atkPct: 105, durationMs: 4000, to: 'SELF' },
      ],
    },
  },
  // Ronce — COMMON TANK EARTH
  'DRY-006': {
    nameFr: 'Baume du séisme',
    nameEn: 'Quake Balm',
    spell: {
      id: 'dry-006',
      cost: 90,
      shape: { type: 'ALL_ALLIES' },
      effects: [{ type: 'HEAL', casterHpPct: 7 }, { type: 'CLEANSE' }],
    },
  },
  // Mélisse — COMMON SUPPORT NATURE
  'DRY-007': {
    nameFr: 'Voile de ronces',
    nameEn: 'Bramble Veil',
    spell: {
      id: 'dry-007',
      cost: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'SHIELD', maxHpPct: 16, durationMs: 3000 },
        { type: 'STATUS', status: 'REGEN', pct: 3, durationMs: 4000 },
      ],
    },
  },
  // Aulne — COMMON MAGE WATER
  'DRY-008': {
    nameFr: 'Tempête des abysses',
    nameEn: 'Abyss Storm',
    spell: {
      id: 'dry-008',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 85 },
        { type: 'HEAL', maxHpPct: 8, to: 'LOWEST_ALLY' },
      ],
    },
  },
  // Garance — COMMON MAGE NATURE
  'DRY-009': {
    nameFr: 'Nuée de ronces',
    nameEn: 'Bramble Swarm',
    spell: {
      id: 'dry-009',
      cost: 100,
      shape: { type: 'ALL_ENEMIES' },
      effects: [
        { type: 'DAMAGE', atkPct: 40 },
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
  // Prunelle — COMMON ASSASSIN DARK
  'DRY-010': {
    nameFr: 'Coup de l’abîme',
    nameEn: 'Chasm Blow',
    spell: {
      id: 'dry-010',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 170 },
        { type: 'STATUS', status: 'SILENCE', durationMs: 2000 },
      ],
    },
  },
  // Verveine — COMMON SUPPORT LIGHT
  'DRY-011': {
    nameFr: 'Voile de clarté',
    nameEn: 'Radiance Veil',
    spell: {
      id: 'dry-011',
      cost: 100,
      shape: { type: 'LOWEST_ALLY' },
      effects: [{ type: 'SHIELD', atkPct: 365, durationMs: 4000 }],
    },
  },
  // Églantine — COMMON FIGHTER NATURE
  'DRY-012': {
    nameFr: 'Lame de mousse',
    nameEn: 'Moss Blade',
    spell: {
      id: 'dry-012',
      cost: 80,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 65, hits: 2 },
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
  // Myrte — COMMON TANK NATURE
  'DRY-013': {
    nameFr: 'Rosée de lierre',
    nameEn: 'Ivy Dew',
    spell: {
      id: 'dry-013',
      cost: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'HEAL', defPct: 70 },
        { type: 'STATUS', status: 'REGEN', pct: 3, durationMs: 3000 },
      ],
    },
  },
  // Sorbier — COMMON RANGER FIRE
  'DRY-014': {
    nameFr: 'Percée du foyer',
    nameEn: 'Hearth Breach',
    spell: {
      id: 'dry-014',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 55, hits: 3 },
        { type: 'DAMAGE_MAX_HP', pct: 6 },
        { type: 'STATUS', status: 'MARK', pct: 15, durationMs: 4000 },
      ],
    },
  },
  // Osier — COMMON MAGE WATER
  'DRY-015': {
    nameFr: 'Souffle des marées',
    nameEn: 'Tide Breath',
    spell: {
      id: 'dry-015',
      cost: 90,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 50 },
        { type: 'HEAL', atkPct: 50, to: 'LOWEST_ALLY' },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 3,
          durationMs: 4000,
          to: 'SELF',
        },
      ],
    },
  },
  // Camélia — COMMON SUPPORT WATER
  'DRY-016': {
    nameFr: 'Veille de grêle',
    nameEn: 'Hail Vigil',
    spell: {
      id: 'dry-016',
      cost: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [{ type: 'HEAL', defPct: 215 }, { type: 'CLEANSE' }],
    },
  },
  // Chardon — COMMON TANK EARTH
  'DRY-017': {
    nameFr: 'Tempête de granit',
    nameEn: 'Granite Storm',
    spell: {
      id: 'dry-017',
      cost: 100,
      shape: { type: 'RING', radius: 2 },
      effects: [
        { type: 'DAMAGE', defPct: 25, hits: 3 },
        {
          type: 'SHIELD',
          defPct: 55,
          durationMs: 5000,
          to: 'ALL_ALLIES',
          when: { if: 'CASTER_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Belladone — UNCOMMON MAGE DARK
  'DRY-018': {
    nameFr: 'Tempête de nuit',
    nameEn: 'Night Storm',
    spell: {
      id: 'dry-018',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [{ type: 'DAMAGE', atkPct: 55 }, { type: 'DISPEL' }],
    },
  },
  // Digitale — UNCOMMON SUPPORT NATURE
  'DRY-019': {
    nameFr: 'Coup d’épines',
    nameEn: 'Thorn Blow',
    spell: {
      id: 'dry-019',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 215 },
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
  // Angélique — UNCOMMON SUPPORT NATURE
  'DRY-020': {
    nameFr: 'Chant de lierre',
    nameEn: 'Ivy Song',
    spell: {
      id: 'dry-020',
      cost: 110,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'HEAL', maxHpPct: 18 },
        { type: 'STATUS', status: 'REGEN', pct: 2, durationMs: 4000 },
      ],
    },
  },
  // Cormier — UNCOMMON TANK EARTH
  'DRY-021': {
    nameFr: 'Tourbillon de silex',
    nameEn: 'Flint Whirl',
    spell: {
      id: 'dry-021',
      cost: 80,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', defPct: 40 },
        { type: 'SHIELD', defPct: 40, durationMs: 5000, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Viorne — UNCOMMON RANGER NATURE
  'DRY-022': {
    nameFr: 'Vague de racines',
    nameEn: 'Root Wave',
    spell: {
      id: 'dry-022',
      cost: 120,
      shape: { type: 'LINE', length: 5 },
      effects: [
        { type: 'DAMAGE', atkPct: 140 },
        {
          type: 'DAMAGE',
          atkPct: 70,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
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
  // Sureau — UNCOMMON MAGE NATURE
  'DRY-023': {
    nameFr: 'Tempête de racines',
    nameEn: 'Root Storm',
    spell: {
      id: 'dry-023',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 95 },
        {
          type: 'STATUS',
          status: 'ANTI_HEAL',
          pct: 60,
          durationMs: 4000,
          when: { if: 'TARGET_HAS_DEBUFF' },
        },
      ],
    },
  },
  // Amarante la Tisseuse — RARE MAGE NATURE
  'DRY-024': {
    nameFr: 'Tourbillon de venin',
    nameEn: 'Venom Whirl',
    spell: {
      id: 'dry-024',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 70 },
        {
          type: 'DAMAGE',
          atkPct: 35,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 50, durationMs: 4000 },
      ],
    },
  },
  // Hellébore — RARE FIGHTER WATER
  'DRY-025': {
    nameFr: 'Nuée des abysses',
    nameEn: 'Abyss Swarm',
    spell: {
      id: 'dry-025',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 110 },
        {
          type: 'STATUS',
          status: 'FREEZE',
          durationMs: 2000,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
      ],
    },
  },
  // Chênaie la Gardienne — RARE TANK EARTH
  'DRY-026': {
    nameFr: 'Lame d’argile',
    nameEn: 'Clay Blade',
    spell: {
      id: 'dry-026',
      cost: 120,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', defPct: 155 },
        { type: 'DOT', atkPct: 25, durationMs: 4000 },
      ],
    },
  },
  // Absinthe — RARE MAGE NATURE
  'DRY-027': {
    nameFr: 'Tempête d’épines',
    nameEn: 'Thorn Storm',
    spell: {
      id: 'dry-027',
      cost: 80,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 95 },
        { type: 'DOT', casterHpPct: 2, durationMs: 4000 },
      ],
    },
  },
  // Glycine — RARE SUPPORT NATURE
  'DRY-028': {
    nameFr: 'Lame de lierre',
    nameEn: 'Ivy Blade',
    spell: {
      id: 'dry-028',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 220 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 2,
          durationMs: 4000,
          to: 'LOWEST_ALLY',
        },
        { type: 'DOT', casterHpPct: 2, durationMs: 4000 },
      ],
    },
  },
  // Lierre la Rampante — RARE ASSASSIN NATURE
  'DRY-029': {
    nameFr: 'Bond de pollen',
    nameEn: 'Pollen Leap',
    spell: {
      id: 'dry-029',
      cost: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 50, hits: 2 },
        { type: 'STATUS', status: 'SILENCE', durationMs: 2000 },
        { type: 'STATUS', status: 'MARK', pct: 15, durationMs: 4000 },
      ],
    },
  },
  // Dryas la Sève-Ancienne — EPIC SUPPORT NATURE
  'DRY-030': {
    nameFr: 'Sève ancienne',
    nameEn: 'Elder Sap',
    spell: {
      id: 'dry-030',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'HEAL', maxHpPct: 7 },
        { type: 'STATUS', status: 'REGEN', pct: 2, durationMs: 4000 },
        { type: 'CLEANSE' },
      ],
    },
  },
  // Ormeval le Cœur-de-Bois — EPIC TANK EARTH
  'DRY-031': {
    nameFr: 'Cœur de bois',
    nameEn: 'Heartwood',
    spell: {
      id: 'dry-031',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'SELF' },
      effects: [
        { type: 'SHIELD', defPct: 55, durationMs: 4000 },
        { type: 'STATUS', status: 'REGEN', pct: 3, durationMs: 4000 },
        { type: 'STATUS', status: 'REFLECT', pct: 30, durationMs: 3000 },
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
  // Térébinthe la Floraison — EPIC RANGER NATURE
  'DRY-032': {
    nameFr: 'Floraison d’épines',
    nameEn: 'Thorn Bloom',
    spell: {
      id: 'dry-032',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 90 },
        { type: 'DOT', casterHpPct: 3, durationMs: 4000 },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 50, durationMs: 4000 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 20,
          durationMs: 5000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Ygdrane l'Arbre-Mère — LEGENDARY SUPPORT NATURE
  'DRY-033': {
    nameFr: 'Renaissance de l’Arbre-Mère',
    nameEn: 'Mother-Tree’s Rebirth',
    spell: {
      id: 'dry-033',
      cost: 200,
      startEnergy: 200,
      shape: { type: 'DEAD_ALLY' },
      effects: [
        { type: 'REVIVE', hpPct: 40 },
        { type: 'HEAL', maxHpPct: 10, to: 'ALL_ALLIES' },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 2,
          durationMs: 4000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Amalia — LEGENDARY MAGE NATURE
  'DRY-034': {
    nameFr: 'Jardin d’Amalia',
    nameEn: 'Amalia’s Garden',
    spell: {
      id: 'dry-034',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'ALL_ENEMIES' },
      effects: [
        { type: 'DOT', atkPct: 10, durationMs: 5000 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 10, durationMs: 5000 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 2,
          durationMs: 5000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
}
