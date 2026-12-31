import type { CardSpell } from './card-spell'

export const GOBLINS_SPELLS: Record<string, CardSpell> = {
  // Grik le Pillard — COMMON ASSASSIN NATURE
  'GOB-001': {
    nameFr: 'Frappe de pollen',
    nameEn: 'Pollen Strike',
    spell: {
      id: 'gob-001',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 155 },
        { type: 'DOT', casterHpPct: 3, durationMs: 4000 },
      ],
    },
  },
  // Zog Dent-Tordue — COMMON BALANCED NATURE
  'GOB-002': {
    nameFr: 'Bastion de ronces',
    nameEn: 'Bramble Bastion',
    spell: {
      id: 'gob-002',
      cost: 100,
      shape: { type: 'SELF' },
      effects: [
        { type: 'SHIELD', atkPct: 310, durationMs: 4000 },
        { type: 'STATUS', status: 'SPD_UP', pct: 15, durationMs: 4000 },
      ],
    },
  },
  // Snik le Voleur — COMMON ASSASSIN NATURE
  'GOB-003': {
    nameFr: 'Traque de mousse',
    nameEn: 'Moss Hunt',
    spell: {
      id: 'gob-003',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 130 },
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
  // Gilda la Chasseuse — COMMON RANGER EARTH
  'GOB-004': {
    nameFr: 'Assaut de roche',
    nameEn: 'Rock Assault',
    spell: {
      id: 'gob-004',
      cost: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 140 },
        { type: 'SHIELD', atkPct: 140, durationMs: 4000, to: 'SELF' },
      ],
    },
  },
  // Grik — COMMON FIGHTER FIRE
  'GOB-005': {
    nameFr: 'Assaut du brasier',
    nameEn: 'Blaze Assault',
    spell: {
      id: 'gob-005',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 215 },
        {
          type: 'DAMAGE',
          atkPct: 105,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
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
  // Zog — COMMON ASSASSIN WATER
  'GOB-006': {
    nameFr: 'Traque du torrent',
    nameEn: 'Torrent Hunt',
    spell: {
      id: 'gob-006',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 85 },
        { type: 'STATUS', status: 'FREEZE', durationMs: 1500 },
      ],
    },
  },
  // Murg — COMMON ASSASSIN FIRE
  'GOB-007': {
    nameFr: 'Percée du brasier',
    nameEn: 'Blaze Breach',
    spell: {
      id: 'gob-007',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 65, hits: 2 },
        { type: 'DOT', atkPct: 20, durationMs: 3000 },
      ],
    },
  },
  // Krix — COMMON RANGER FIRE
  'GOB-008': {
    nameFr: 'Percée de suie',
    nameEn: 'Soot Breach',
    spell: {
      id: 'gob-008',
      cost: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 120, hits: 2 },
        {
          type: 'DOT',
          atkPct: 30,
          durationMs: 3000,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
      ],
    },
  },
  // Snik — COMMON FIGHTER NATURE
  'GOB-009': {
    nameFr: 'Coup de racines',
    nameEn: 'Root Blow',
    spell: {
      id: 'gob-009',
      cost: 90,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', defPct: 115, hits: 3 },
        { type: 'DOT', casterHpPct: 2, durationMs: 5000 },
      ],
    },
  },
  // Brak — COMMON ASSASSIN FIRE
  'GOB-010': {
    nameFr: 'Plongeon d’étincelles',
    nameEn: 'Spark Dive',
    spell: {
      id: 'gob-010',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 100 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 20, durationMs: 4000 },
        { type: 'ENERGY_DRAIN', pct: 15 },
      ],
    },
  },
  // Skar — COMMON MAGE EARTH
  'GOB-011': {
    nameFr: 'Vague de roche',
    nameEn: 'Rock Wave',
    spell: {
      id: 'gob-011',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 65 },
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
  // Wort — COMMON BALANCED EARTH
  'GOB-012': {
    nameFr: 'Salve de poussière',
    nameEn: 'Dust Volley',
    spell: {
      id: 'gob-012',
      cost: 100,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', casterHpPct: 20 },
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
  // Razz — COMMON BALANCED WATER
  'GOB-013': {
    nameFr: 'Source des abysses',
    nameEn: 'Abyss Spring',
    spell: {
      id: 'gob-013',
      cost: 110,
      shape: { type: 'SELF' },
      effects: [
        { type: 'HEAL', maxHpPct: 34 },
        { type: 'STATUS', status: 'REGEN', pct: 2, durationMs: 4000 },
      ],
    },
  },
  // Mog — COMMON BALANCED EARTH
  'GOB-014': {
    nameFr: 'Nuée de roche',
    nameEn: 'Rock Swarm',
    spell: {
      id: 'gob-014',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 30, hits: 3 },
        { type: 'DAMAGE', atkPct: 30, when: { if: 'TARGET_HAS_DEBUFF' } },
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
  // Trog — COMMON FIGHTER WATER
  'GOB-015': {
    nameFr: 'Vague des abysses',
    nameEn: 'Abyss Wave',
    spell: {
      id: 'gob-015',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', casterHpPct: 6 },
        { type: 'HEAL', casterHpPct: 6, to: 'SELF' },
        { type: 'ENERGY_GIVE', pct: 15, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Glob — COMMON ASSASSIN NATURE
  'GOB-016': {
    nameFr: 'Griffe de sève',
    nameEn: 'Sap Claw',
    spell: {
      id: 'gob-016',
      cost: 90,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 205 },
        {
          type: 'DAMAGE_MAX_HP',
          pct: 4,
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
        },
      ],
    },
  },
  // Pob le Cogneur — COMMON FIGHTER NATURE
  'GOB-017': {
    nameFr: 'Frappe de ronces',
    nameEn: 'Bramble Strike',
    spell: {
      id: 'gob-017',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 140 },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 50, durationMs: 4000 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
      ],
    },
  },
  // Nibz — UNCOMMON ASSASSIN WATER
  'GOB-018': {
    nameFr: 'Ruée des abysses',
    nameEn: 'Abyss Rush',
    spell: {
      id: 'gob-018',
      cost: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 105 },
        { type: 'HEAL', atkPct: 105, to: 'SELF' },
      ],
    },
  },
  // Gritz — UNCOMMON RANGER NATURE
  'GOB-019': {
    nameFr: 'Frappe de venin',
    nameEn: 'Venom Strike',
    spell: {
      id: 'gob-019',
      cost: 110,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 135, hits: 2 },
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
  // Snot — UNCOMMON FIGHTER NATURE
  'GOB-020': {
    nameFr: 'Salve de sève',
    nameEn: 'Sap Volley',
    spell: {
      id: 'gob-020',
      cost: 90,
      startEnergy: 60,
      shape: { type: 'LINE', length: 2 },
      effects: [
        { type: 'DAMAGE', atkPct: 125 },
        { type: 'CLEANSE', to: 'SELF' },
      ],
    },
  },
  // Zrik — UNCOMMON ASSASSIN NATURE
  'GOB-021': {
    nameFr: 'Fondu d’épines',
    nameEn: 'Thorn Fade',
    spell: {
      id: 'gob-021',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 65 },
        {
          type: 'DAMAGE',
          atkPct: 30,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        { type: 'STATUS', status: 'COUNTER', durationMs: 4000, to: 'SELF' },
      ],
    },
  },
  // Nogg — UNCOMMON MAGE DARK
  'GOB-022': {
    nameFr: 'Tempête de minuit',
    nameEn: 'Midnight Storm',
    spell: {
      id: 'gob-022',
      cost: 110,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 75 },
        {
          type: 'DAMAGE',
          atkPct: 35,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        {
          type: 'ENERGY_DRAIN',
          pct: 15,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
      ],
    },
  },
  // Skab — UNCOMMON BALANCED NATURE
  'GOB-023': {
    nameFr: 'Onde d’épines',
    nameEn: 'Thorn Pulse',
    spell: {
      id: 'gob-023',
      cost: 90,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', casterHpPct: 16 },
        {
          type: 'DOT',
          casterHpPct: 2,
          durationMs: 4000,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
        { type: 'ENERGY_DRAIN', pct: 15 },
      ],
    },
  },
  // Zik Double-Dague — UNCOMMON ASSASSIN NATURE
  'GOB-024': {
    nameFr: 'Assaut de ronces',
    nameEn: 'Bramble Assault',
    spell: {
      id: 'gob-024',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 220 },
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
  // Murg le Chaman — RARE MAGE FIRE
  'GOB-025': {
    nameFr: 'Souffle du brasier',
    nameEn: 'Blaze Breath',
    spell: {
      id: 'gob-025',
      cost: 90,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 25, hits: 2 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 30,
          durationMs: 4000,
          to: 'SELF',
        },
      ],
    },
  },
  // Nix la Sorcière — RARE MAGE EARTH
  'GOB-026': {
    nameFr: 'Nuée de granit',
    nameEn: 'Granite Swarm',
    spell: {
      id: 'gob-026',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 105 },
        { type: 'CLEANSE', to: 'LOWEST_ALLY' },
      ],
    },
  },
  // Brak Casse-Crâne — RARE FIGHTER DARK
  'GOB-027': {
    nameFr: 'Tourbillon de l’abîme',
    nameEn: 'Chasm Whirl',
    spell: {
      id: 'gob-027',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 55 },
        { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 4000 },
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
  // Mizzra l'Alchimiste — RARE BALANCED EARTH
  'GOB-028': {
    nameFr: 'Déferlante de poussière',
    nameEn: 'Dust Surge',
    spell: {
      id: 'gob-028',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 85 },
        {
          type: 'DAMAGE',
          atkPct: 40,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 20,
          durationMs: 4000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Grubz — RARE BALANCED EARTH
  'GOB-029': {
    nameFr: 'Tempête d’ardoise',
    nameEn: 'Slate Storm',
    spell: {
      id: 'gob-029',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 130 },
        {
          type: 'SHIELD',
          defPct: 130,
          durationMs: 5000,
          to: 'SELF',
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
      ],
    },
  },
  // Rizz — RARE FIGHTER NATURE
  'GOB-030': {
    nameFr: 'Salve de ronces',
    nameEn: 'Bramble Volley',
    spell: {
      id: 'gob-030',
      cost: 120,
      startEnergy: 60,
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
        { type: 'ENERGY_DRAIN', pct: 20 },
      ],
    },
  },
  // Krix Chef-de-Guerre — EPIC FIGHTER NATURE
  'GOB-031': {
    nameFr: 'Cri de guerre de Krix',
    nameEn: 'Krix’s War Cry',
    spell: {
      id: 'gob-031',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 85 },
        { type: 'ENERGY_GIVE', pct: 20, to: 'ALL_ALLIES' },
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
  // Yzma la Matriarche — EPIC MAGE WATER
  'GOB-032': {
    nameFr: 'Marmite d’Yzma',
    nameEn: 'Yzma’s Cauldron',
    spell: {
      id: 'gob-032',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 30 },
        { type: 'ENERGY_DRAIN', pct: 20 },
        {
          type: 'STATUS',
          status: 'FREEZE',
          durationMs: 1500,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        { type: 'STATUS', status: 'ATK_DOWN', pct: 40, durationMs: 5000 },
      ],
    },
  },
  // Razka la Cheffe — EPIC FIGHTER LIGHT
  'GOB-033': {
    nameFr: 'Ralliement de Razka',
    nameEn: 'Razka’s Rally',
    spell: {
      id: 'gob-033',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 120 },
        { type: 'CLEANSE', to: 'ALL_ALLIES' },
        { type: 'ENERGY_GIVE', pct: 15, to: 'ALL_ALLIES' },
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
  // Klob — EPIC FIGHTER NATURE
  'GOB-034': {
    nameFr: 'Gourdin de Klob',
    nameEn: 'Klob’s Club',
    spell: {
      id: 'gob-034',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 15 },
        { type: 'STATUS', status: 'STUN', durationMs: 1500 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 30, durationMs: 5000 },
        { type: 'STATUS', status: 'MARK', pct: 60, durationMs: 5000 },
      ],
    },
  },
  // Vrax l'Ancien — LEGENDARY FIGHTER WATER
  'GOB-035': {
    nameFr: 'Appel de la horde',
    nameEn: 'Call of the Horde',
    spell: {
      id: 'gob-035',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 70 },
        {
          type: 'SUMMON',
          summon: { hpPct: 80, atkPct: 60, range: 1, mobile: true },
        },
        {
          type: 'SUMMON',
          summon: { hpPct: 80, atkPct: 60, range: 1, mobile: true },
        },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 50,
          durationMs: 6000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
}
