import type { CardSpell } from './card-spell'

export const UNDEADS_SPELLS: Record<string, CardSpell> = {
  // Squelette Soldat — COMMON TANK FIRE
  'MOR-001': {
    nameFr: 'Onde de fournaise',
    nameEn: 'Furnace Pulse',
    spell: {
      id: 'mor-001',
      cost: 110,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 100 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 15,
          durationMs: 4000,
          to: 'LOWEST_ALLY',
        },
      ],
    },
  },
  // Goule Affamée — COMMON BALANCED WATER
  'MOR-002': {
    nameFr: 'Onde d’averse',
    nameEn: 'Downpour Pulse',
    spell: {
      id: 'mor-002',
      cost: 120,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', defPct: 160 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 20,
          durationMs: 5000,
          to: 'ALL_ALLIES',
        },
        { type: 'STATUS', status: 'FREEZE', durationMs: 1500 },
      ],
    },
  },
  // Spectre Errant — COMMON BALANCED WATER
  'MOR-003': {
    nameFr: 'Lame de givre',
    nameEn: 'Frost Blade',
    spell: {
      id: 'mor-003',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 80, hits: 2 },
        {
          type: 'STATUS',
          status: 'FREEZE',
          durationMs: 1500,
          when: { if: 'CASTER_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Mordred — COMMON BALANCED FIRE
  'MOR-004': {
    nameFr: 'Griffe d’étincelles',
    nameEn: 'Spark Claw',
    spell: {
      id: 'mor-004',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 125, hits: 2 },
        {
          type: 'STATUS',
          status: 'DEF_DOWN',
          pct: 20,
          durationMs: 3000,
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
        },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 50, durationMs: 4000 },
      ],
    },
  },
  // Lazarus — COMMON TANK NATURE
  'MOR-005': {
    nameFr: 'Source de pollen',
    nameEn: 'Pollen Spring',
    spell: {
      id: 'mor-005',
      cost: 100,
      shape: { type: 'SELF' },
      effects: [
        { type: 'HEAL', casterHpPct: 7 },
        { type: 'STATUS', status: 'REGEN', pct: 2, durationMs: 3000 },
        { type: 'SHIELD', defPct: 80, durationMs: 5000 },
      ],
    },
  },
  // Morwen — COMMON BALANCED EARTH
  'MOR-006': {
    nameFr: 'Tempête d’argile',
    nameEn: 'Clay Storm',
    spell: {
      id: 'mor-006',
      cost: 100,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 115 },
        { type: 'ENERGY_GIVE', pct: 20, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Ravenna — COMMON BALANCED WATER
  'MOR-007': {
    nameFr: 'Estoc d’écume',
    nameEn: 'Foam Thrust',
    spell: {
      id: 'mor-007',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 75 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 4000 },
        { type: 'STATUS', status: 'SILENCE', durationMs: 3000 },
      ],
    },
  },
  // Grimm — COMMON BALANCED WATER
  'MOR-008': {
    nameFr: 'Onde d’écume',
    nameEn: 'Foam Pulse',
    spell: {
      id: 'mor-008',
      cost: 80,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 85 },
        { type: 'HEAL', casterHpPct: 8, to: 'LOWEST_ALLY' },
      ],
    },
  },
  // Mortis — COMMON FIGHTER EARTH
  'MOR-009': {
    nameFr: 'Frappe de silex',
    nameEn: 'Flint Strike',
    spell: {
      id: 'mor-009',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 17 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 30, durationMs: 3000 },
      ],
    },
  },
  // Korrin — COMMON BALANCED WATER
  'MOR-010': {
    nameFr: 'Chant des marées',
    nameEn: 'Tide Song',
    spell: {
      id: 'mor-010',
      cost: 100,
      shape: { type: 'SELF' },
      effects: [
        { type: 'HEAL', maxHpPct: 31 },
        { type: 'STATUS', status: 'REFLECT', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Vael — COMMON ASSASSIN EARTH
  'MOR-011': {
    nameFr: 'Assaut d’ardoise',
    nameEn: 'Slate Assault',
    spell: {
      id: 'mor-011',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 120 },
        { type: 'SHIELD', atkPct: 120, durationMs: 5000, to: 'SELF' },
      ],
    },
  },
  // Drusca — COMMON RANGER EARTH
  'MOR-012': {
    nameFr: 'Souffle d’argile',
    nameEn: 'Clay Breath',
    spell: {
      id: 'mor-012',
      cost: 100,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 60, hits: 2 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 30,
          durationMs: 4000,
          to: 'LOWEST_ALLY',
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
  // Ashen — COMMON TANK WATER
  'MOR-013': {
    nameFr: 'Onde de brume',
    nameEn: 'Mist Pulse',
    spell: {
      id: 'mor-013',
      cost: 110,
      startEnergy: 50,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 70 },
        {
          type: 'STATUS',
          status: 'COUNTER',
          durationMs: 3000,
          to: 'SELF',
          when: { if: 'ALLY_DEAD' },
        },
      ],
    },
  },
  // Sorrow — COMMON BALANCED FIRE
  'MOR-014': {
    nameFr: 'Serment du brasier',
    nameEn: 'Blaze Oath',
    spell: {
      id: 'mor-014',
      cost: 80,
      startEnergy: 60,
      shape: { type: 'SELF' },
      effects: [
        { type: 'SHIELD', atkPct: 95, durationMs: 5000 },
        { type: 'STATUS', status: 'ATK_UP', pct: 30, durationMs: 5000 },
      ],
    },
  },
  // Wraithe — COMMON TANK EARTH
  'MOR-015': {
    nameFr: 'Souffle du séisme',
    nameEn: 'Quake Breath',
    spell: {
      id: 'mor-015',
      cost: 100,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 55 },
        { type: 'SHIELD', casterHpPct: 5, durationMs: 3000, to: 'SELF' },
        { type: 'CLEANSE', to: 'ALL_ALLIES' },
      ],
    },
  },
  // Pale — UNCOMMON BALANCED FIRE
  'MOR-016': {
    nameFr: 'Morsure du foyer',
    nameEn: 'Hearth Bite',
    spell: {
      id: 'mor-016',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 165 },
        {
          type: 'DAMAGE',
          atkPct: 85,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
        { type: 'DOT', atkPct: 20, durationMs: 3000 },
      ],
    },
  },
  // Dreza — UNCOMMON BALANCED NATURE
  'MOR-017': {
    nameFr: 'Estoc de lierre',
    nameEn: 'Ivy Thrust',
    spell: {
      id: 'mor-017',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', defPct: 255 },
        { type: 'DAMAGE', atkPct: 130, when: { if: 'TARGET_HAS_DEBUFF' } },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 50, durationMs: 4000 },
      ],
    },
  },
  // Nyx — UNCOMMON BALANCED NATURE
  'MOR-018': {
    nameFr: 'Coup de ronces',
    nameEn: 'Bramble Blow',
    spell: {
      id: 'mor-018',
      cost: 120,
      startEnergy: 50,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 175 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 2,
          durationMs: 4000,
          to: 'SELF',
        },
        { type: 'STATUS', status: 'ATK_DOWN', pct: 20, durationMs: 4000 },
      ],
    },
  },
  // Mordred Hache-Rouillée — UNCOMMON FIGHTER EARTH
  'MOR-019': {
    nameFr: 'Souffle de silex',
    nameEn: 'Flint Breath',
    spell: {
      id: 'mor-019',
      cost: 100,
      shape: { type: 'LINE', length: 2 },
      effects: [
        { type: 'DAMAGE', atkPct: 140 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 30,
          durationMs: 5000,
          to: 'SELF',
        },
        { type: 'DISPEL' },
      ],
    },
  },
  // Lazarus le Revenant — UNCOMMON BALANCED EARTH
  'MOR-020': {
    nameFr: 'Vague d’ardoise',
    nameEn: 'Slate Wave',
    spell: {
      id: 'mor-020',
      cost: 80,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', defPct: 245 },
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
  // Morwen le Cultiste — UNCOMMON ASSASSIN WATER
  'MOR-021': {
    nameFr: 'Morsure de brume',
    nameEn: 'Mist Bite',
    spell: {
      id: 'mor-021',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 55, hits: 3 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 15, durationMs: 4000 },
      ],
    },
  },
  // Nécromancien Vael — RARE MAGE LIGHT
  'MOR-022': {
    nameFr: 'Salve de l’aurore',
    nameEn: 'Aurora Volley',
    spell: {
      id: 'mor-022',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 50 },
        { type: 'ENERGY_GIVE', pct: 15, to: 'ALL_ALLIES' },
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
  // Banshee Hurlante — RARE BALANCED LIGHT
  'MOR-023': {
    nameFr: 'Nuée de ferveur',
    nameEn: 'Fervor Swarm',
    spell: {
      id: 'mor-023',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', defPct: 260 },
        { type: 'CLEANSE', to: 'SELF' },
      ],
    },
  },
  // Lenore la Nécromancienne — RARE MAGE FIRE
  'MOR-024': {
    nameFr: 'Souffle de cendre',
    nameEn: 'Ash Breath',
    spell: {
      id: 'mor-024',
      cost: 100,
      shape: { type: 'CONE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 40 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 20,
          durationMs: 5000,
          to: 'SELF',
        },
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
  // Ravenna l'Archer d'Os — RARE RANGER EARTH
  'MOR-025': {
    nameFr: 'Souffle de granit',
    nameEn: 'Granite Breath',
    spell: {
      id: 'mor-025',
      cost: 100,
      shape: { type: 'LINE', length: 5 },
      effects: [
        { type: 'DAMAGE', atkPct: 115 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 20,
          durationMs: 4000,
          to: 'LOWEST_ALLY',
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
        },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 60, durationMs: 4000 },
      ],
    },
  },
  // Grimm la Glaciale — RARE TANK WATER
  'MOR-026': {
    nameFr: 'Percée du torrent',
    nameEn: 'Torrent Breach',
    spell: {
      id: 'mor-026',
      cost: 90,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 70 },
        {
          type: 'DAMAGE',
          atkPct: 35,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 4000 },
      ],
    },
  },
  // Néphra la Liseuse — RARE MAGE FIRE
  'MOR-027': {
    nameFr: 'Salve de suie',
    nameEn: 'Soot Volley',
    spell: {
      id: 'mor-027',
      cost: 120,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 100 },
        { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Chevalier de la Mort — EPIC TANK DARK
  'MOR-028': {
    nameFr: 'Emprise de la mort',
    nameEn: 'Death’s Grip',
    spell: {
      id: 'mor-028',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'PULL', cells: 2 },
        { type: 'DAMAGE', defPct: 70 },
        { type: 'STATUS', status: 'SILENCE', durationMs: 2000 },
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
  // Carmilla la Vampire — EPIC BALANCED FIRE
  'MOR-029': {
    nameFr: 'Soif de Carmilla',
    nameEn: 'Carmilla’s Thirst',
    spell: {
      id: 'mor-029',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 150 },
        { type: 'HEAL', atkPct: 75, to: 'SELF' },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 50, durationMs: 4000 },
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
  // Mortis le Sans-Repos — EPIC BALANCED WATER
  'MOR-030': {
    nameFr: 'Froid du tombeau',
    nameEn: 'Chill of the Tomb',
    spell: {
      id: 'mor-030',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 55 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 25, durationMs: 5000 },
        {
          type: 'STATUS',
          status: 'FREEZE',
          durationMs: 1500,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        { type: 'STATUS', status: 'ATK_DOWN', pct: 55, durationMs: 5000 },
      ],
    },
  },
  // Liche Mordrak — LEGENDARY SUPPORT DARK
  'MOR-031': {
    nameFr: 'Rappel du tombeau',
    nameEn: 'Call from the Grave',
    spell: {
      id: 'mor-031',
      cost: 200,
      startEnergy: 200,
      shape: { type: 'DEAD_ALLY' },
      effects: [
        { type: 'REVIVE', hpPct: 40 },
        { type: 'STATUS', status: 'ATK_UP', pct: 50, durationMs: 6000 },
        { type: 'STATUS', status: 'INVINCIBLE', durationMs: 2000 },
      ],
    },
  },
  // Seigneur-Liche Azrak — LEGENDARY MAGE FIRE
  'MOR-032': {
    nameFr: 'Levée des ossements',
    nameEn: 'Rise of Bones',
    spell: {
      id: 'mor-032',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'ALL_ENEMIES' },
      effects: [
        { type: 'DAMAGE', atkPct: 40 },
        {
          type: 'SUMMON',
          summon: { hpPct: 60, atkPct: 40, range: 1, mobile: true },
        },
        {
          type: 'SUMMON',
          summon: { hpPct: 60, atkPct: 40, range: 1, mobile: true },
        },
        { type: 'STATUS', status: 'ATK_DOWN', pct: 20, durationMs: 6000 },
      ],
    },
  },
}
