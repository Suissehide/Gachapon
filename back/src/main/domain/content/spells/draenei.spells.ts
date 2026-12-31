import type { CardSpell } from './card-spell'

export const DRAENEI_SPELLS: Record<string, CardSpell> = {
  // Karaan le Vindicateur — COMMON TANK EARTH
  'DRE-001': {
    nameFr: 'Onde d’argile',
    nameEn: 'Clay Pulse',
    spell: {
      id: 'dre-001',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'RING', radius: 2 },
      effects: [
        { type: 'DAMAGE', defPct: 55 },
        { type: 'SHIELD', defPct: 55, durationMs: 4000, to: 'SELF' },
      ],
    },
  },
  // Iridi la Chasseresse — COMMON SUPPORT FIRE
  'DRE-002': {
    nameFr: 'Assaut de suie',
    nameEn: 'Soot Assault',
    spell: {
      id: 'dre-002',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 50 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 30,
          durationMs: 3000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Dorelei la Prêtresse — COMMON MAGE EARTH
  'DRE-003': {
    nameFr: 'Salve d’ardoise',
    nameEn: 'Slate Volley',
    spell: {
      id: 'dre-003',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 40, hits: 2 },
        { type: 'SHIELD', atkPct: 85, durationMs: 5000, to: 'SELF' },
      ],
    },
  },
  // Auchindra — COMMON TANK DARK
  'DRE-004': {
    nameFr: 'Nuée du crépuscule',
    nameEn: 'Dusk Swarm',
    spell: {
      id: 'dre-004',
      cost: 110,
      startEnergy: 60,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', defPct: 35 },
        { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 4000 },
      ],
    },
  },
  // Nelth — COMMON TANK WATER
  'DRE-005': {
    nameFr: 'Nuée de grêle',
    nameEn: 'Hail Swarm',
    spell: {
      id: 'dre-005',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'RING', radius: 2 },
      effects: [
        { type: 'DAMAGE', defPct: 35 },
        {
          type: 'STATUS',
          status: 'FREEZE',
          durationMs: 2000,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Vorel — COMMON MAGE EARTH
  'DRE-006': {
    nameFr: 'Tempête du séisme',
    nameEn: 'Quake Storm',
    spell: {
      id: 'dre-006',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 70 },
        { type: 'SHIELD', atkPct: 70, durationMs: 5000, to: 'SELF' },
      ],
    },
  },
  // Talgath — COMMON MAGE EARTH
  'DRE-007': {
    nameFr: 'Onde d’ardoise',
    nameEn: 'Slate Pulse',
    spell: {
      id: 'dre-007',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 75 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 30,
          durationMs: 5000,
          to: 'LOWEST_ALLY',
        },
      ],
    },
  },
  // Yrel — COMMON MAGE LIGHT
  'DRE-008': {
    nameFr: 'Tourbillon d’aube',
    nameEn: 'Dawn Whirl',
    spell: {
      id: 'dre-008',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'CONE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 60 },
        { type: 'STATUS', status: 'IMMUNITY', durationMs: 3000, to: 'SELF' },
      ],
    },
  },
  // Iridi — COMMON FIGHTER FIRE
  'DRE-009': {
    nameFr: 'Souffle de suie',
    nameEn: 'Soot Breath',
    spell: {
      id: 'dre-009',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 3, hits: 3 },
        {
          type: 'DAMAGE',
          atkPct: 35,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
        { type: 'DOT', atkPct: 20, durationMs: 4000 },
      ],
    },
  },
  // Suraia — COMMON BALANCED WATER
  'DRE-010': {
    nameFr: 'Nuée du torrent',
    nameEn: 'Torrent Swarm',
    spell: {
      id: 'dre-010',
      cost: 100,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 165 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 15, durationMs: 3000 },
      ],
    },
  },
  // Dorelei — COMMON SUPPORT NATURE
  'DRE-011': {
    nameFr: 'Égide de ronces',
    nameEn: 'Bramble Aegis',
    spell: {
      id: 'dre-011',
      cost: 110,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'SHIELD', casterHpPct: 17, durationMs: 3000 },
        { type: 'STATUS', status: 'REGEN', pct: 3, durationMs: 3000 },
      ],
    },
  },
  // Karaan — COMMON MAGE WATER
  'DRE-012': {
    nameFr: 'Déferlante des marées',
    nameEn: 'Tide Surge',
    spell: {
      id: 'dre-012',
      cost: 100,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 55 },
        { type: 'HEAL', maxHpPct: 6, to: 'LOWEST_ALLY' },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
      ],
    },
  },
  // Nobundo — COMMON TANK WATER
  'DRE-013': {
    nameFr: 'Baume de brume',
    nameEn: 'Mist Balm',
    spell: {
      id: 'dre-013',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'SELF' },
      effects: [{ type: 'HEAL', defPct: 140 }],
    },
  },
  // Maraad — COMMON TANK LIGHT
  'DRE-014': {
    nameFr: 'Carapace d’aube',
    nameEn: 'Dawn Shell',
    spell: {
      id: 'dre-014',
      cost: 100,
      shape: { type: 'SELF' },
      effects: [
        { type: 'SHIELD', maxHpPct: 21, durationMs: 4000 },
        { type: 'CLEANSE' },
      ],
    },
  },
  // Veras — COMMON TANK WATER
  'DRE-015': {
    nameFr: 'Souffle du torrent',
    nameEn: 'Torrent Breath',
    spell: {
      id: 'dre-015',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', defPct: 55 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 15, durationMs: 4000 },
      ],
    },
  },
  // Naeloni — COMMON SUPPORT WATER
  'DRE-016': {
    nameFr: 'Écorce de brume',
    nameEn: 'Mist Bark',
    spell: {
      id: 'dre-016',
      cost: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'SHIELD', maxHpPct: 5, durationMs: 5000 },
        { type: 'HEAL', atkPct: 60 },
        { type: 'STATUS', status: 'ATK_UP', pct: 15, durationMs: 4000 },
      ],
    },
  },
  // Torvash — COMMON TANK EARTH
  'DRE-017': {
    nameFr: 'Tourbillon d’argile',
    nameEn: 'Clay Whirl',
    spell: {
      id: 'dre-017',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 20, hits: 3 },
        { type: 'SHIELD', casterHpPct: 4, durationMs: 5000, to: 'LOWEST_ALLY' },
      ],
    },
  },
  // Khadar — UNCOMMON MAGE WATER
  'DRE-018': {
    nameFr: 'Morsure des abysses',
    nameEn: 'Abyss Bite',
    spell: {
      id: 'dre-018',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 55 },
        { type: 'SHIELD', atkPct: 55, durationMs: 4000, to: 'ALL_ALLIES' },
        { type: 'STATUS', status: 'FREEZE', durationMs: 1500 },
      ],
    },
  },
  // Akama — UNCOMMON MAGE DARK
  'DRE-019': {
    nameFr: 'Morsure de tourment',
    nameEn: 'Torment Bite',
    spell: {
      id: 'dre-019',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 135 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 2,
          durationMs: 3000,
          to: 'SELF',
          when: { if: 'CASTER_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Velara — UNCOMMON MAGE WATER
  'DRE-020': {
    nameFr: 'Salve des abysses',
    nameEn: 'Abyss Volley',
    spell: {
      id: 'dre-020',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 20, hits: 3 },
        { type: 'HEAL', atkPct: 45, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Auchindra le Guerrier — UNCOMMON FIGHTER EARTH
  'DRE-021': {
    nameFr: 'Souffle de roche',
    nameEn: 'Rock Breath',
    spell: {
      id: 'dre-021',
      cost: 90,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 135 },
        {
          type: 'DAMAGE',
          atkPct: 65,
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
        },
        {
          type: 'SHIELD',
          defPct: 135,
          durationMs: 4000,
          to: 'SELF',
          when: { if: 'CASTER_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Nelth la Lancière — UNCOMMON BALANCED EARTH
  'DRE-022': {
    nameFr: 'Tourbillon de granit',
    nameEn: 'Granite Whirl',
    spell: {
      id: 'dre-022',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', casterHpPct: 17 },
        {
          type: 'STATUS',
          status: 'ATK_DOWN',
          pct: 15,
          durationMs: 3000,
          when: { if: 'TARGET_HAS_DEBUFF' },
        },
      ],
    },
  },
  // Vorel le Chevalier — UNCOMMON TANK WATER
  'DRE-023': {
    nameFr: 'Salve des marées',
    nameEn: 'Tide Volley',
    spell: {
      id: 'dre-023',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 25, hits: 2 },
        { type: 'HEAL', casterHpPct: 5, to: 'SELF' },
      ],
    },
  },
  // Yrelis — UNCOMMON ASSASSIN EARTH
  'DRE-024': {
    nameFr: 'Ruée de roche',
    nameEn: 'Rock Rush',
    spell: {
      id: 'dre-024',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 65 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 20, durationMs: 4000 },
        { type: 'SHIELD', atkPct: 65, durationMs: 5000, to: 'SELF' },
      ],
    },
  },
  // Yrel la Paladine — RARE TANK NATURE
  'DRE-025': {
    nameFr: 'Salve de racines',
    nameEn: 'Root Volley',
    spell: {
      id: 'dre-025',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 80 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 2,
          durationMs: 4000,
          to: 'LOWEST_ALLY',
        },
      ],
    },
  },
  // Nobundo le Chaman — RARE MAGE EARTH
  'DRE-026': {
    nameFr: 'Tourbillon de fer',
    nameEn: 'Iron Whirl',
    spell: {
      id: 'dre-026',
      cost: 100,
      shape: { type: 'CONE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 35, hits: 2 },
        {
          type: 'DAMAGE',
          atkPct: 35,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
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
  // Talgath la Sorcière — RARE MAGE WATER
  'DRE-027': {
    nameFr: 'Griffe d’écume',
    nameEn: 'Foam Claw',
    spell: {
      id: 'dre-027',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 80 },
        { type: 'HEAL', atkPct: 80, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Yrel le Veilleur — RARE TANK EARTH
  'DRE-028': {
    nameFr: 'Tempête de fer',
    nameEn: 'Iron Storm',
    spell: {
      id: 'dre-028',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', defPct: 60 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 40,
          durationMs: 3000,
          to: 'SELF',
        },
      ],
    },
  },
  // Maraash le Gardien — RARE RANGER FIRE
  'DRE-029': {
    nameFr: 'Frappe du foyer',
    nameEn: 'Hearth Strike',
    spell: {
      id: 'dre-029',
      cost: 90,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 170 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 40, durationMs: 4000 },
      ],
    },
  },
  // Suraia la Mage — EPIC MAGE EARTH
  'DRE-030': {
    nameFr: 'Éclats de cristal',
    nameEn: 'Crystal Shards',
    spell: {
      id: 'dre-030',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 30, hits: 2 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 30, durationMs: 5000 },
        {
          type: 'STATUS',
          status: 'STUN',
          durationMs: 1000,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 15,
          durationMs: 5000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Maraad le Champion — EPIC FIGHTER EARTH
  'DRE-031': {
    nameFr: 'Marteau de foi',
    nameEn: 'Hammer of Faith',
    spell: {
      id: 'dre-031',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 115 },
        { type: 'STATUS', status: 'STUN', durationMs: 1500 },
        { type: 'SHIELD', defPct: 40, durationMs: 3000, to: 'LOWEST_ALLY' },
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
  // Iridi la Paladine — EPIC TANK WATER
  'DRE-032': {
    nameFr: 'Don d’Iridi',
    nameEn: 'Iridi’s Gift',
    spell: {
      id: 'dre-032',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'HEAL', casterHpPct: 6 },
        { type: 'STATUS', status: 'IMMUNITY', durationMs: 4000 },
        { type: 'STATUS', status: 'SPD_UP', pct: 25, durationMs: 5000 },
      ],
    },
  },
  // Velen le Prophète — LEGENDARY MAGE FIRE
  'DRE-033': {
    nameFr: 'Prophétie de Velen',
    nameEn: 'Velen’s Prophecy',
    spell: {
      id: 'dre-033',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'ALL_ENEMIES' },
      effects: [
        { type: 'BOMB', atkPct: 45, delayMs: 2000 },
        { type: 'STATUS', status: 'MARK', pct: 25, durationMs: 6000 },
      ],
    },
  },
}
