import type { CardSpell } from './card-spell'

export const ELVES_SPELLS: Record<string, CardSpell> = {
  // Lirael l'Archère — COMMON RANGER WATER
  'ELF-001': {
    nameFr: 'Frappe d’averse',
    nameEn: 'Downpour Strike',
    spell: {
      id: 'elf-001',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 40, hits: 3 },
        { type: 'HEAL', maxHpPct: 8, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Thalion l'Éclaireur — COMMON ASSASSIN FIRE
  'ELF-002': {
    nameFr: 'Frappe de braise',
    nameEn: 'Ember Strike',
    spell: {
      id: 'elf-002',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 140 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 40, durationMs: 3000 },
      ],
    },
  },
  // Caladwen la Sentinelle — COMMON TANK DARK
  'ELF-003': {
    nameFr: 'Tourbillon de pénombre',
    nameEn: 'Gloom Whirl',
    spell: {
      id: 'elf-003',
      cost: 120,
      startEnergy: 50,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', defPct: 80 },
        { type: 'CLEANSE', to: 'LOWEST_ALLY' },
      ],
    },
  },
  // Aelar — COMMON RANGER EARTH
  'ELF-004': {
    nameFr: 'Estoc d’argile',
    nameEn: 'Clay Thrust',
    spell: {
      id: 'elf-004',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 150 },
        { type: 'SHIELD', maxHpPct: 15, durationMs: 4000, to: 'SELF' },
      ],
    },
  },
  // Faelar — COMMON BALANCED WATER
  'ELF-005': {
    nameFr: 'Nuée de givre',
    nameEn: 'Frost Swarm',
    spell: {
      id: 'elf-005',
      cost: 120,
      startEnergy: 50,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 60, hits: 2 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 15, durationMs: 3000 },
      ],
    },
  },
  // Thalion — COMMON BALANCED FIRE
  'ELF-006': {
    nameFr: 'Lame de braise',
    nameEn: 'Ember Blade',
    spell: {
      id: 'elf-006',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 100, hits: 2 },
        { type: 'DOT', atkPct: 25, durationMs: 3000 },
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
  // Erevan — COMMON MAGE LIGHT
  'ELF-007': {
    nameFr: 'Nuée d’étoile',
    nameEn: 'Star Swarm',
    spell: {
      id: 'elf-007',
      cost: 100,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 20, hits: 2 },
        { type: 'ENERGY_GIVE', pct: 25, to: 'ALL_ALLIES' },
        { type: 'PUSH', cells: 1, when: { if: 'TARGET_HP_BELOW', pct: 50 } },
      ],
    },
  },
  // Caelum — COMMON BALANCED NATURE
  'ELF-008': {
    nameFr: 'Vague de lierre',
    nameEn: 'Ivy Wave',
    spell: {
      id: 'elf-008',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 12 },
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
  // Luthien — COMMON ASSASSIN NATURE
  'ELF-009': {
    nameFr: 'Embuscade de lierre',
    nameEn: 'Ivy Ambush',
    spell: {
      id: 'elf-009',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 45 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 2,
          durationMs: 4000,
          to: 'SELF',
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
  // Aerin — COMMON BALANCED FIRE
  'ELF-010': {
    nameFr: 'Vague de suie',
    nameEn: 'Soot Wave',
    spell: {
      id: 'elf-010',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 25, hits: 2 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 15,
          durationMs: 3000,
          to: 'LOWEST_ALLY',
        },
        { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 4000 },
      ],
    },
  },
  // Sylvara — COMMON MAGE NATURE
  'ELF-011': {
    nameFr: 'Nuée d’épines',
    nameEn: 'Thorn Swarm',
    spell: {
      id: 'elf-011',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 85 },
        { type: 'CLEANSE', to: 'LOWEST_ALLY' },
      ],
    },
  },
  // Elwen — COMMON TANK EARTH
  'ELF-012': {
    nameFr: 'Serment de silex',
    nameEn: 'Flint Oath',
    spell: {
      id: 'elf-012',
      cost: 90,
      shape: { type: 'SELF' },
      effects: [
        { type: 'SHIELD', defPct: 165, durationMs: 4000 },
        { type: 'STATUS', status: 'IMMUNITY', durationMs: 2000 },
      ],
    },
  },
  // Nimwe — COMMON MAGE WATER
  'ELF-013': {
    nameFr: 'Souffle d’averse',
    nameEn: 'Downpour Breath',
    spell: {
      id: 'elf-013',
      cost: 110,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 75 },
        { type: 'HEAL', atkPct: 75, to: 'SELF' },
        {
          type: 'STATUS',
          status: 'SPD_UP',
          pct: 15,
          durationMs: 4000,
          to: 'SELF',
        },
      ],
    },
  },
  // Faenya — COMMON RANGER FIRE
  'ELF-014': {
    nameFr: 'Lame de cendre',
    nameEn: 'Ash Blade',
    spell: {
      id: 'elf-014',
      cost: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 155 },
        { type: 'CLEANSE', to: 'SELF' },
        { type: 'STATUS', status: 'FREEZE', durationMs: 2000 },
      ],
    },
  },
  // Ariel la Danselame — COMMON BALANCED LIGHT
  'ELF-015': {
    nameFr: 'Tempête de ferveur',
    nameEn: 'Fervor Storm',
    spell: {
      id: 'elf-015',
      cost: 100,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 50, hits: 2 },
        {
          type: 'STATUS',
          status: 'IMMUNITY',
          durationMs: 3000,
          to: 'ALL_ALLIES',
        },
        {
          type: 'STATUS',
          status: 'MARK',
          pct: 15,
          durationMs: 3000,
          when: { if: 'ALLY_DEAD' },
        },
      ],
    },
  },
  // Thoren aux Couteaux — COMMON RANGER EARTH
  'ELF-016': {
    nameFr: 'Griffe de roche',
    nameEn: 'Rock Claw',
    spell: {
      id: 'elf-016',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 95 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 30,
          durationMs: 5000,
          to: 'SELF',
        },
        {
          type: 'STATUS',
          status: 'SPD_UP',
          pct: 25,
          durationMs: 4000,
          to: 'LOWEST_ALLY',
        },
      ],
    },
  },
  // Galad — UNCOMMON BALANCED WATER
  'ELF-017': {
    nameFr: 'Lame des marées',
    nameEn: 'Tide Blade',
    spell: {
      id: 'elf-017',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 150 },
        { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 4000 },
        { type: 'HEAL', atkPct: 80, to: 'LOWEST_ALLY' },
      ],
    },
  },
  // Mirae — UNCOMMON MAGE NATURE
  'ELF-018': {
    nameFr: 'Tempête de sève',
    nameEn: 'Sap Storm',
    spell: {
      id: 'elf-018',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 85 },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 50, durationMs: 4000 },
      ],
    },
  },
  // Eladrin — UNCOMMON BALANCED EARTH
  'ELF-019': {
    nameFr: 'Lame de granit',
    nameEn: 'Granite Blade',
    spell: {
      id: 'elf-019',
      cost: 120,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 100, hits: 2 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 30,
          durationMs: 3000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Aelire — UNCOMMON ASSASSIN NATURE
  'ELF-020': {
    nameFr: 'Ruée d’épines',
    nameEn: 'Thorn Rush',
    spell: {
      id: 'elf-020',
      cost: 120,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 190 },
        {
          type: 'DAMAGE',
          atkPct: 95,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
        { type: 'STATUS', status: 'IMMUNITY', durationMs: 3000, to: 'SELF' },
      ],
    },
  },
  // Faevyn — UNCOMMON BALANCED NATURE
  'ELF-021': {
    nameFr: 'Percée de pollen',
    nameEn: 'Pollen Breach',
    spell: {
      id: 'elf-021',
      cost: 90,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 175 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 2,
          durationMs: 4000,
          to: 'ALL_ALLIES',
        },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 30, durationMs: 4000 },
      ],
    },
  },
  // Thandor — UNCOMMON MAGE NATURE
  'ELF-022': {
    nameFr: 'Souffle de racines',
    nameEn: 'Root Breath',
    spell: {
      id: 'elf-022',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 90 },
        { type: 'DAMAGE_MAX_HP', pct: 4 },
      ],
    },
  },
  // Faryn au Naginata — UNCOMMON TANK NATURE
  'ELF-023': {
    nameFr: 'Déferlante d’épines',
    nameEn: 'Thorn Surge',
    spell: {
      id: 'elf-023',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 25, hits: 2 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 15, durationMs: 3000 },
      ],
    },
  },
  // Sylvenwen la Prêtresse — RARE MAGE NATURE
  'ELF-024': {
    nameFr: 'Vague de venin',
    nameEn: 'Venom Wave',
    spell: {
      id: 'elf-024',
      cost: 90,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 35, hits: 3 },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 50, durationMs: 4000 },
      ],
    },
  },
  // Faelar le Mage — RARE MAGE WATER
  'ELF-025': {
    nameFr: 'Tourbillon de brume',
    nameEn: 'Mist Whirl',
    spell: {
      id: 'elf-025',
      cost: 100,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 45, hits: 2 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 25, durationMs: 4000 },
      ],
    },
  },
  // Naïa la Druidesse — RARE MAGE WATER
  'ELF-026': {
    nameFr: 'Tempête du torrent',
    nameEn: 'Torrent Storm',
    spell: {
      id: 'elf-026',
      cost: 90,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 75 },
        {
          type: 'HEAL',
          atkPct: 75,
          to: 'LOWEST_ALLY',
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
        },
      ],
    },
  },
  // Aerith la Lame — RARE BALANCED NATURE
  'ELF-027': {
    nameFr: 'Griffe de ronces',
    nameEn: 'Bramble Claw',
    spell: {
      id: 'elf-027',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 275 },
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
  // Erevys — RARE TANK FIRE
  'ELF-028': {
    nameFr: 'Vague de cendre',
    nameEn: 'Ash Wave',
    spell: {
      id: 'elf-028',
      cost: 110,
      startEnergy: 60,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 60 },
        { type: 'DAMAGE', atkPct: 30, when: { if: 'TARGET_HAS_DEBUFF' } },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Caelith — RARE MAGE NATURE
  'ELF-029': {
    nameFr: 'Tempête de lierre',
    nameEn: 'Ivy Storm',
    spell: {
      id: 'elf-029',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 75 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 3,
          durationMs: 3000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Sael Lame-de-Lune — RARE BALANCED NATURE
  'ELF-030': {
    nameFr: 'Percée de mousse',
    nameEn: 'Moss Breach',
    spell: {
      id: 'elf-030',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 70, hits: 3 },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 40, durationMs: 4000 },
      ],
    },
  },
  // Maelle l'Érudite — RARE MAGE WATER
  'ELF-031': {
    nameFr: 'Percée de givre',
    nameEn: 'Frost Breach',
    spell: {
      id: 'elf-031',
      cost: 110,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 120 },
        {
          type: 'DAMAGE',
          atkPct: 65,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 4000 },
      ],
    },
  },
  // Erendil Vive-Lame — EPIC BALANCED EARTH
  'ELF-032': {
    nameFr: 'Danse de Vive-Lame',
    nameEn: 'Quickblade Dance',
    spell: {
      id: 'elf-032',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 75, hits: 3 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 30, durationMs: 5000 },
        {
          type: 'STATUS',
          status: 'SPD_UP',
          pct: 30,
          durationMs: 5000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Elowyn — EPIC RANGER FIRE
  'ELF-033': {
    nameFr: 'Trait d’Elowyn',
    nameEn: 'Elowyn’s Shaft',
    spell: {
      id: 'elf-033',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'LINE', length: 5 },
      effects: [
        { type: 'DAMAGE', atkPct: 90 },
        { type: 'DOT', atkPct: 25, durationMs: 3000 },
        { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 5000 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 10,
          durationMs: 5000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Reine Aelithia — LEGENDARY FIGHTER EARTH
  'ELF-034': {
    nameFr: 'Décret d’Aelithia',
    nameEn: 'Aelithia’s Decree',
    spell: {
      id: 'elf-034',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 80 },
        { type: 'STATUS', status: 'STUN', durationMs: 1500 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 40,
          durationMs: 6000,
          to: 'ALL_ALLIES',
        },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 30,
          durationMs: 6000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Roi Elrandir — LEGENDARY FIGHTER FIRE
  'ELF-035': {
    nameFr: 'Lame du roi sylvestre',
    nameEn: 'Sylvan King’s Blade',
    spell: {
      id: 'elf-035',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 100, hits: 2 },
        { type: 'STATUS', status: 'MARK', pct: 35, durationMs: 6000 },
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
