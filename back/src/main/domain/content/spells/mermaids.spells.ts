import type { CardSpell } from './card-spell'

export const MERMAIDS_SPELLS: Record<string, CardSpell> = {
  // Nerissa la Gardienne des Récifs — COMMON TANK FIRE
  'SIR-001': {
    nameFr: 'Griffe de lave',
    nameEn: 'Lava Claw',
    spell: {
      id: 'sir-001',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 7 },
        {
          type: 'DAMAGE',
          atkPct: 34,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
        { type: 'STATUS', status: 'TAUNT', durationMs: 2000 },
      ],
    },
  },
  // Nérée — COMMON RANGER WATER
  'SIR-002': {
    nameFr: 'Salve d’écume',
    nameEn: 'Foam Volley',
    spell: {
      id: 'sir-002',
      cost: 100,
      shape: { type: 'LINE', length: 5 },
      effects: [
        { type: 'DAMAGE', atkPct: 75 },
        { type: 'HEAL', atkPct: 75, to: 'LOWEST_ALLY' },
      ],
    },
  },
  // Ondaline — COMMON MAGE WATER
  'SIR-003': {
    nameFr: 'Déferlante de givre',
    nameEn: 'Frost Surge',
    spell: {
      id: 'sir-003',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 75 },
        { type: 'HEAL', atkPct: 75, to: 'SELF' },
      ],
    },
  },
  // Thalassa l'Enchanteresse — COMMON MAGE WATER
  'SIR-004': {
    nameFr: 'Estoc des abysses',
    nameEn: 'Abyss Thrust',
    spell: {
      id: 'sir-004',
      cost: 90,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 85 },
        { type: 'HEAL', maxHpPct: 9, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Triton — COMMON FIGHTER NATURE
  'SIR-005': {
    nameFr: 'Salve de lierre',
    nameEn: 'Ivy Volley',
    spell: {
      id: 'sir-005',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 115 },
        { type: 'STATUS', status: 'MARK', pct: 15, durationMs: 4000 },
      ],
    },
  },
  // Delphin — COMMON ASSASSIN WATER
  'SIR-006': {
    nameFr: 'Bond d’écume',
    nameEn: 'Foam Leap',
    spell: {
      id: 'sir-006',
      cost: 120,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 110 },
        { type: 'STATUS', status: 'FREEZE', durationMs: 2000 },
      ],
    },
  },
  // Undyne la Prêtresse — COMMON SUPPORT LIGHT
  'SIR-007': {
    nameFr: 'Coup de lumière',
    nameEn: 'Light Blow',
    spell: {
      id: 'sir-007',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 350 },
        {
          type: 'STATUS',
          status: 'IMMUNITY',
          durationMs: 2000,
          to: 'LOWEST_ALLY',
        },
      ],
    },
  },
  // Sirena — COMMON SUPPORT FIRE
  'SIR-008': {
    nameFr: 'Percée d’étincelles',
    nameEn: 'Spark Breach',
    spell: {
      id: 'sir-008',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 250 },
        {
          type: 'DAMAGE',
          atkPct: 125,
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
        },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 30, durationMs: 4000 },
      ],
    },
  },
  // Bathys — COMMON MAGE DARK
  'SIR-009': {
    nameFr: 'Tempête d’ombre',
    nameEn: 'Shadow Storm',
    spell: {
      id: 'sir-009',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 60 },
        {
          type: 'DAMAGE',
          atkPct: 30,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
        { type: 'DISPEL' },
      ],
    },
  },
  // Perla la Gardienne des Récifs — COMMON TANK WATER
  'SIR-010': {
    nameFr: 'Nuée d’averse',
    nameEn: 'Downpour Swarm',
    spell: {
      id: 'sir-010',
      cost: 100,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 75 },
        {
          type: 'STATUS',
          status: 'FREEZE',
          durationMs: 2000,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Glaucos — COMMON RANGER DARK
  'SIR-011': {
    nameFr: 'Estoc de nuit',
    nameEn: 'Night Thrust',
    spell: {
      id: 'sir-011',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 125 },
        {
          type: 'ENERGY_GIVE',
          pct: 25,
          to: 'LOWEST_ALLY',
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        { type: 'SHIELD', maxHpPct: 13, durationMs: 4000, to: 'SELF' },
      ],
    },
  },
  // Océane — COMMON MAGE NATURE
  'SIR-012': {
    nameFr: 'Onde de lierre',
    nameEn: 'Ivy Pulse',
    spell: {
      id: 'sir-012',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 45 },
        { type: 'ENERGY_GIVE', pct: 25, to: 'ALL_ALLIES' },
        { type: 'PULL', cells: 2 },
      ],
    },
  },
  // Calypso l'Enchanteresse — COMMON MAGE WATER
  'SIR-013': {
    nameFr: 'Salve de givre',
    nameEn: 'Frost Volley',
    spell: {
      id: 'sir-013',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 50 },
        {
          type: 'DAMAGE',
          atkPct: 25,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        {
          type: 'STATUS',
          status: 'SPD_DOWN',
          pct: 25,
          durationMs: 3000,
          when: { if: 'CASTER_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Palémon — COMMON FIGHTER WATER
  'SIR-014': {
    nameFr: 'Tourbillon du torrent',
    nameEn: 'Torrent Whirl',
    spell: {
      id: 'sir-014',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 90 },
        { type: 'HEAL', casterHpPct: 9, to: 'SELF' },
      ],
    },
  },
  // Nérite — COMMON ASSASSIN EARTH
  'SIR-015': {
    nameFr: 'Traque de roche',
    nameEn: 'Rock Hunt',
    spell: {
      id: 'sir-015',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 25, hits: 2 },
        { type: 'SHIELD', atkPct: 50, durationMs: 5000, to: 'SELF' },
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
  // Calypsa — COMMON TANK NATURE
  'SIR-016': {
    nameFr: 'Souffle de ronces',
    nameEn: 'Bramble Breath',
    spell: {
      id: 'sir-016',
      cost: 120,
      startEnergy: 60,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 105 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Ondine — COMMON SUPPORT WATER
  'SIR-017': {
    nameFr: 'Voile des marées',
    nameEn: 'Tide Veil',
    spell: {
      id: 'sir-017',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'SHIELD', atkPct: 100, durationMs: 3000 },
        { type: 'HEAL', atkPct: 100 },
      ],
    },
  },
  // Alcyon — COMMON BALANCED EARTH
  'SIR-018': {
    nameFr: 'Morsure du séisme',
    nameEn: 'Quake Bite',
    spell: {
      id: 'sir-018',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 165 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 40,
          durationMs: 5000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Meredith la Prêtresse — UNCOMMON SUPPORT WATER
  'SIR-019': {
    nameFr: 'Griffe de brume',
    nameEn: 'Mist Claw',
    spell: {
      id: 'sir-019',
      cost: 120,
      startEnergy: 40,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 75, hits: 3 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 25, durationMs: 4000 },
        { type: 'STATUS', status: 'SILENCE', durationMs: 3000 },
      ],
    },
  },
  // Naida — UNCOMMON SUPPORT NATURE
  'SIR-020': {
    nameFr: 'Chant de sève',
    nameEn: 'Sap Song',
    spell: {
      id: 'sir-020',
      cost: 100,
      shape: { type: 'LOWEST_ALLY' },
      effects: [
        { type: 'HEAL', maxHpPct: 23 },
        { type: 'STATUS', status: 'REGEN', pct: 3, durationMs: 4000 },
        { type: 'STATUS', status: 'IMMUNITY', durationMs: 3000 },
      ],
    },
  },
  // Thaumas — UNCOMMON MAGE WATER
  'SIR-021': {
    nameFr: 'Tourbillon de grêle',
    nameEn: 'Hail Whirl',
    spell: {
      id: 'sir-021',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 35 },
        { type: 'HEAL', atkPct: 35, to: 'ALL_ALLIES' },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 40, durationMs: 3000 },
      ],
    },
  },
  // Phorcys — UNCOMMON TANK WATER
  'SIR-022': {
    nameFr: 'Vague de grêle',
    nameEn: 'Hail Wave',
    spell: {
      id: 'sir-022',
      cost: 100,
      shape: { type: 'RING', radius: 2 },
      effects: [
        { type: 'DAMAGE', atkPct: 45 },
        { type: 'ENERGY_DRAIN', pct: 20 },
        { type: 'DISPEL' },
      ],
    },
  },
  // Pontos — UNCOMMON RANGER EARTH
  'SIR-023': {
    nameFr: 'Griffe d’argile',
    nameEn: 'Clay Claw',
    spell: {
      id: 'sir-023',
      cost: 80,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 155 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
      ],
    },
  },
  // Parthénope — UNCOMMON MAGE WATER
  'SIR-024': {
    nameFr: 'Salve du torrent',
    nameEn: 'Torrent Volley',
    spell: {
      id: 'sir-024',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 85 },
        {
          type: 'STATUS',
          status: 'MARK',
          pct: 20,
          durationMs: 4000,
          when: { if: 'TARGET_HAS_DEBUFF' },
        },
      ],
    },
  },
  // Abyssa — UNCOMMON ASSASSIN WATER
  'SIR-025': {
    nameFr: 'Ruée d’écume',
    nameEn: 'Foam Rush',
    spell: {
      id: 'sir-025',
      cost: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 145 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 4000 },
        { type: 'STATUS', status: 'ATK_DOWN', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Leucosia l'Enchanteresse — RARE MAGE WATER
  'SIR-026': {
    nameFr: 'Déferlante de grêle',
    nameEn: 'Hail Surge',
    spell: {
      id: 'sir-026',
      cost: 90,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 40 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 15, durationMs: 4000 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 3,
          durationMs: 4000,
          to: 'LOWEST_ALLY',
        },
      ],
    },
  },
  // Protée le Lancier — RARE FIGHTER WATER
  'SIR-027': {
    nameFr: 'Salve de grêle',
    nameEn: 'Hail Volley',
    spell: {
      id: 'sir-027',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 7 },
        { type: 'STATUS', status: 'FREEZE', durationMs: 1500 },
      ],
    },
  },
  // Mélicerte le Rôdeur — RARE ASSASSIN NATURE
  'SIR-028': {
    nameFr: 'Bond de sève',
    nameEn: 'Sap Leap',
    spell: {
      id: 'sir-028',
      cost: 120,
      startEnergy: 40,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 130 },
        {
          type: 'DAMAGE',
          atkPct: 65,
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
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
  // Coralind la Prêtresse — RARE SUPPORT WATER
  'SIR-029': {
    nameFr: 'Baume des marées',
    nameEn: 'Tide Balm',
    spell: {
      id: 'sir-029',
      cost: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [{ type: 'HEAL', atkPct: 215 }],
    },
  },
  // Maris l'Ondine — RARE SUPPORT WATER
  'SIR-030': {
    nameFr: 'Coup de givre',
    nameEn: 'Frost Blow',
    spell: {
      id: 'sir-030',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 270 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 30,
          durationMs: 5000,
          to: 'ALL_ALLIES',
        },
        { type: 'PULL', cells: 2 },
      ],
    },
  },
  // Corallia la Chanteuse — RARE SUPPORT WATER
  'SIR-031': {
    nameFr: 'Étreinte de grêle',
    nameEn: 'Hail Embrace',
    spell: {
      id: 'sir-031',
      cost: 100,
      shape: { type: 'LOWEST_ALLY' },
      effects: [{ type: 'HEAL', atkPct: 350 }],
    },
  },
  // Thétys la Sorcière des Abysses — EPIC MAGE WATER
  'SIR-032': {
    nameFr: 'Appel des abysses',
    nameEn: 'Call of the Abyss',
    spell: {
      id: 'sir-032',
      cost: 130,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'PULL', cells: 1 },
        { type: 'DAMAGE', atkPct: 50 },
        { type: 'STATUS', status: 'SILENCE', durationMs: 1500 },
      ],
    },
  },
  // Océanos le Rempart des Récifs — EPIC TANK NATURE
  'SIR-033': {
    nameFr: 'Rempart des récifs',
    nameEn: 'Reef Bulwark',
    spell: {
      id: 'sir-033',
      cost: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'SHIELD', casterHpPct: 6, durationMs: 4000 },
        { type: 'STATUS', status: 'REGEN', pct: 2, durationMs: 4000 },
        { type: 'CLEANSE' },
      ],
    },
  },
  // Galatée la Chasseresse — EPIC RANGER WATER
  'SIR-034': {
    nameFr: 'Harpon de Galatée',
    nameEn: 'Galatea’s Harpoon',
    spell: {
      id: 'sir-034',
      cost: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 105 },
        { type: 'STATUS', status: 'ATK_DOWN', pct: 20, durationMs: 3000 },
        { type: 'STATUS', status: 'FREEZE', durationMs: 1500 },
      ],
    },
  },
  // Doris la Chanteuse — LEGENDARY MAGE WATER
  'SIR-035': {
    nameFr: 'Chant de Doris',
    nameEn: 'Doris’s Song',
    spell: {
      id: 'sir-035',
      cost: 100,
      shape: { type: 'CONE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 40 },
        { type: 'STATUS', status: 'SILENCE', durationMs: 1500 },
        { type: 'HEAL', maxHpPct: 2, to: 'ALL_ALLIES' },
      ],
    },
  },
}
