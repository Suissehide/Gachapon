import type { CardSpell } from './card-spell'

export const ANGELS_SPELLS: Record<string, CardSpell> = {
  // Ange Gardien — COMMON TANK EARTH
  'ANG-001': {
    nameFr: 'Salve de silex',
    nameEn: 'Flint Volley',
    spell: {
      id: 'ang-001',
      cost: 80,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 20, hits: 3 },
        { type: 'SHIELD', maxHpPct: 4, durationMs: 4000, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Gardien Céleste — COMMON TANK FIRE
  'ANG-002': {
    nameFr: 'Tempête d’étincelles',
    nameEn: 'Spark Storm',
    spell: {
      id: 'ang-002',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', defPct: 45 },
        {
          type: 'DOT',
          atkPct: 25,
          durationMs: 3000,
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
        },
      ],
    },
  },
  // Lumiel l'Archère — COMMON RANGER FIRE
  'ANG-003': {
    nameFr: 'Tourbillon de lave',
    nameEn: 'Lava Whirl',
    spell: {
      id: 'ang-003',
      cost: 110,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 105 },
        { type: 'STATUS', status: 'ATK_DOWN', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Auriel — COMMON MAGE FIRE
  'ANG-004': {
    nameFr: 'Vague de braise',
    nameEn: 'Ember Wave',
    spell: {
      id: 'ang-004',
      cost: 100,
      shape: { type: 'CONE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 65 },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 50, durationMs: 4000 },
      ],
    },
  },
  // Cassiel — COMMON FIGHTER FIRE
  'ANG-005': {
    nameFr: 'Lame du brasier',
    nameEn: 'Blaze Blade',
    spell: {
      id: 'ang-005',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 140 },
        { type: 'DOT', atkPct: 30, durationMs: 4000 },
        { type: 'SHIELD', casterHpPct: 8, durationMs: 4000, to: 'SELF' },
      ],
    },
  },
  // Seraphis — COMMON BALANCED FIRE
  'ANG-006': {
    nameFr: 'Griffe de suie',
    nameEn: 'Soot Claw',
    spell: {
      id: 'ang-006',
      cost: 90,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 225 },
        {
          type: 'STATUS',
          status: 'SPD_UP',
          pct: 25,
          durationMs: 3000,
          to: 'SELF',
        },
      ],
    },
  },
  // Uriel — COMMON BALANCED WATER
  'ANG-007': {
    nameFr: 'Tempête de grêle',
    nameEn: 'Hail Storm',
    spell: {
      id: 'ang-007',
      cost: 120,
      startEnergy: 40,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 150 },
        {
          type: 'DAMAGE',
          atkPct: 75,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        { type: 'CLEANSE', to: 'SELF' },
      ],
    },
  },
  // Lumiel — COMMON BALANCED WATER
  'ANG-008': {
    nameFr: 'Onde de givre',
    nameEn: 'Frost Pulse',
    spell: {
      id: 'ang-008',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 40, hits: 3 },
        { type: 'HEAL', atkPct: 70, to: 'SELF' },
      ],
    },
  },
  // Raziel — COMMON SUPPORT FIRE
  'ANG-009': {
    nameFr: 'Écorce de cendre',
    nameEn: 'Ash Bark',
    spell: {
      id: 'ang-009',
      cost: 100,
      shape: { type: 'LOWEST_ALLY' },
      effects: [
        { type: 'SHIELD', maxHpPct: 34, durationMs: 4000 },
        { type: 'STATUS', status: 'DEF_UP', pct: 20, durationMs: 5000 },
      ],
    },
  },
  // Ariel — COMMON TANK WATER
  'ANG-010': {
    nameFr: 'Salve d’averse',
    nameEn: 'Downpour Volley',
    spell: {
      id: 'ang-010',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 20, hits: 3 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 15, durationMs: 3000 },
      ],
    },
  },
  // Nathaniel — COMMON BALANCED FIRE
  'ANG-011': {
    nameFr: 'Nuée de lave',
    nameEn: 'Lava Swarm',
    spell: {
      id: 'ang-011',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', defPct: 40, hits: 3 },
        { type: 'DAMAGE', atkPct: 40, when: { if: 'TARGET_HAS_DEBUFF' } },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 25, durationMs: 4000 },
      ],
    },
  },
  // Zadkiel — COMMON RANGER EARTH
  'ANG-012': {
    nameFr: 'Onde de silex',
    nameEn: 'Flint Pulse',
    spell: {
      id: 'ang-012',
      cost: 120,
      startEnergy: 60,
      shape: { type: 'LINE', length: 5 },
      effects: [
        { type: 'DAMAGE', atkPct: 115 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 20,
          durationMs: 5000,
          to: 'SELF',
        },
      ],
    },
  },
  // Camael — COMMON BALANCED WATER
  'ANG-013': {
    nameFr: 'Coup des abysses',
    nameEn: 'Abyss Blow',
    spell: {
      id: 'ang-013',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 100 },
        { type: 'HEAL', maxHpPct: 10, to: 'ALL_ALLIES' },
        { type: 'DOT', atkPct: 30, durationMs: 3000 },
      ],
    },
  },
  // Selaphiel — COMMON MAGE FIRE
  'ANG-014': {
    nameFr: 'Souffle du foyer',
    nameEn: 'Hearth Breath',
    spell: {
      id: 'ang-014',
      cost: 110,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 35, hits: 3 },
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
  // Jophiel — COMMON BALANCED WATER
  'ANG-015': {
    nameFr: 'Tourbillon d’averse',
    nameEn: 'Downpour Whirl',
    spell: {
      id: 'ang-015',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 90 },
        { type: 'HEAL', atkPct: 60, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Israfel — UNCOMMON BALANCED EARTH
  'ANG-016': {
    nameFr: 'Vague du séisme',
    nameEn: 'Quake Wave',
    spell: {
      id: 'ang-016',
      cost: 110,
      startEnergy: 50,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 130 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 20,
          durationMs: 3000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Gabriel — UNCOMMON BALANCED DARK
  'ANG-017': {
    nameFr: 'Étreinte de l’abîme',
    nameEn: 'Chasm Embrace',
    spell: {
      id: 'ang-017',
      cost: 120,
      shape: { type: 'SELF' },
      effects: [
        { type: 'HEAL', casterHpPct: 35 },
        { type: 'STATUS', status: 'COUNTER', durationMs: 3000 },
      ],
    },
  },
  // Remiel — UNCOMMON FIGHTER WATER
  'ANG-018': {
    nameFr: 'Vague du torrent',
    nameEn: 'Torrent Wave',
    spell: {
      id: 'ang-018',
      cost: 120,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 135 },
        {
          type: 'DAMAGE',
          atkPct: 65,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
        {
          type: 'HEAL',
          defPct: 135,
          to: 'ALL_ALLIES',
          when: { if: 'CASTER_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Auriel le Bienveillant — UNCOMMON SUPPORT WATER
  'ANG-019': {
    nameFr: 'Prière des marées',
    nameEn: 'Tide Prayer',
    spell: {
      id: 'ang-019',
      cost: 90,
      shape: { type: 'ALL_ALLIES' },
      effects: [{ type: 'HEAL', defPct: 215 }],
    },
  },
  // Cassiel la Chevaleresse — UNCOMMON TANK WATER
  'ANG-020': {
    nameFr: 'Tempête d’écume',
    nameEn: 'Foam Storm',
    spell: {
      id: 'ang-020',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 35 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 25, durationMs: 3000 },
      ],
    },
  },
  // Seraphis le Radieux — UNCOMMON BALANCED NATURE
  'ANG-021': {
    nameFr: 'Lame de ronces',
    nameEn: 'Bramble Blade',
    spell: {
      id: 'ang-021',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 205 },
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
  // Auriel la Guérisseuse — RARE SUPPORT FIRE
  'ANG-022': {
    nameFr: 'Source de cendre',
    nameEn: 'Ash Spring',
    spell: {
      id: 'ang-022',
      cost: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'HEAL', maxHpPct: 6 },
        { type: 'STATUS', status: 'ATK_UP', pct: 30, durationMs: 3000 },
      ],
    },
  },
  // Sigrun la Valkyrie — RARE BALANCED NATURE
  'ANG-023': {
    nameFr: 'Vague de mousse',
    nameEn: 'Moss Wave',
    spell: {
      id: 'ang-023',
      cost: 100,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 170 },
        {
          type: 'DOT',
          casterHpPct: 2,
          durationMs: 5000,
          when: { if: 'ALLY_DEAD' },
        },
      ],
    },
  },
  // Uriel l'Archère — RARE RANGER NATURE
  'ANG-024': {
    nameFr: 'Griffe de venin',
    nameEn: 'Venom Claw',
    spell: {
      id: 'ang-024',
      cost: 110,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 195 },
        {
          type: 'DAMAGE',
          atkPct: 100,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 4000 },
      ],
    },
  },
  // Lumiel Aile-Noire — RARE BALANCED DARK
  'ANG-025': {
    nameFr: 'Estoc d’ombre',
    nameEn: 'Shadow Thrust',
    spell: {
      id: 'ang-025',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 75, hits: 3 },
        { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 3000 },
        { type: 'DOT', atkPct: 20, durationMs: 3000 },
      ],
    },
  },
  // Michael le Protecteur — EPIC SUPPORT LIGHT
  'ANG-026': {
    nameFr: 'Aile protectrice',
    nameEn: 'Sheltering Wing',
    spell: {
      id: 'ang-026',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'SHIELD', defPct: 210, durationMs: 4000 },
        { type: 'STATUS', status: 'IMMUNITY', durationMs: 2000 },
        { type: 'CLEANSE' },
      ],
    },
  },
  // Azraël le Déchu — EPIC BALANCED WATER
  'ANG-027': {
    nameFr: 'Chute glacée',
    nameEn: 'Frozen Fall',
    spell: {
      id: 'ang-027',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 165 },
        {
          type: 'DAMAGE',
          atkPct: 90,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        { type: 'STATUS', status: 'ATK_DOWN', pct: 25, durationMs: 5000 },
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
  // Raziel la Sereine — EPIC MAGE FIRE
  'ANG-028': {
    nameFr: 'Verbe ardent',
    nameEn: 'Burning Word',
    spell: {
      id: 'ang-028',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'CONE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 60 },
        { type: 'DOT', atkPct: 20, durationMs: 3000 },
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
  // Séraphin Uriel — LEGENDARY BALANCED LIGHT
  'ANG-029': {
    nameFr: 'Lumière du jugement',
    nameEn: 'Light of Judgment',
    spell: {
      id: 'ang-029',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'ALL_ENEMIES' },
      effects: [
        { type: 'DAMAGE', atkPct: 40 },
        { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 6000 },
        { type: 'CLEANSE', to: 'ALL_ALLIES' },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 20,
          durationMs: 6000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Séraphine, Reine des Anges — LEGENDARY FIGHTER FIRE
  'ANG-030': {
    nameFr: 'Couronne de flammes',
    nameEn: 'Crown of Flames',
    spell: {
      id: 'ang-030',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'RING', radius: 2 },
      effects: [
        { type: 'DOT', atkPct: 25, durationMs: 4000 },
        { type: 'SHIELD', maxHpPct: 15, durationMs: 6000, to: 'ALL_ALLIES' },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 20,
          durationMs: 6000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
}
