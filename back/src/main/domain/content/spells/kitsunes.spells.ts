import type { CardSpell } from './card-spell'

export const KITSUNES_SPELLS: Record<string, CardSpell> = {
  // Akane — COMMON SUPPORT NATURE
  'KIT-001': {
    nameFr: 'Bastion de pollen',
    nameEn: 'Pollen Bastion',
    spell: {
      id: 'kit-001',
      cost: 110,
      shape: { type: 'LOWEST_ALLY' },
      effects: [
        { type: 'SHIELD', maxHpPct: 35, durationMs: 5000 },
        { type: 'STATUS', status: 'IMMUNITY', durationMs: 3000 },
      ],
    },
  },
  // Kohaku — COMMON MAGE FIRE
  'KIT-002': {
    nameFr: 'Salve d’étincelles',
    nameEn: 'Spark Volley',
    spell: {
      id: 'kit-002',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 60 },
        {
          type: 'DAMAGE',
          atkPct: 30,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
        { type: 'PUSH', cells: 2 },
      ],
    },
  },
  // Suzume — COMMON SUPPORT EARTH
  'KIT-003': {
    nameFr: 'Rosée de roche',
    nameEn: 'Rock Dew',
    spell: {
      id: 'kit-003',
      cost: 120,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'HEAL', atkPct: 145 },
        { type: 'SHIELD', defPct: 145, durationMs: 5000 },
      ],
    },
  },
  // Ren — COMMON ASSASSIN NATURE
  'KIT-004': {
    nameFr: 'Estoc de ronces',
    nameEn: 'Bramble Thrust',
    spell: {
      id: 'kit-004',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 50, hits: 3 },
        { type: 'DAMAGE', atkPct: 50, when: { if: 'TARGET_HAS_DEBUFF' } },
        { type: 'DOT', casterHpPct: 2, durationMs: 4000 },
      ],
    },
  },
  // Yuki — COMMON MAGE WATER
  'KIT-005': {
    nameFr: 'Souffle de brume',
    nameEn: 'Mist Breath',
    spell: {
      id: 'kit-005',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 40, hits: 2 },
        { type: 'HEAL', maxHpPct: 8, to: 'SELF' },
      ],
    },
  },
  // Haruki — COMMON TANK FIRE
  'KIT-006': {
    nameFr: 'Déferlante de braise',
    nameEn: 'Ember Surge',
    spell: {
      id: 'kit-006',
      cost: 80,
      startEnergy: 40,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 30 },
        { type: 'DAMAGE', atkPct: 15, when: { if: 'TARGET_HAS_DEBUFF' } },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 20, durationMs: 4000 },
      ],
    },
  },
  // Mei — COMMON MAGE FIRE
  'KIT-007': {
    nameFr: 'Onde de cendre',
    nameEn: 'Ash Pulse',
    spell: {
      id: 'kit-007',
      cost: 90,
      startEnergy: 60,
      shape: { type: 'CONE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 30 },
        {
          type: 'DAMAGE',
          atkPct: 15,
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
        },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 20, durationMs: 4000 },
      ],
    },
  },
  // Sora — COMMON BALANCED NATURE
  'KIT-008': {
    nameFr: 'Souffle d’épines',
    nameEn: 'Thorn Breath',
    spell: {
      id: 'kit-008',
      cost: 100,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 120 },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 60, durationMs: 4000 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 40, durationMs: 3000 },
      ],
    },
  },
  // Tsubaki — COMMON FIGHTER EARTH
  'KIT-009': {
    nameFr: 'Déferlante d’argile',
    nameEn: 'Clay Surge',
    spell: {
      id: 'kit-009',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'LINE', length: 2 },
      effects: [
        { type: 'DAMAGE', casterHpPct: 2, hits: 3 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
        { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Kaede — COMMON SUPPORT NATURE
  'KIT-010': {
    nameFr: 'Estoc de sève',
    nameEn: 'Sap Thrust',
    spell: {
      id: 'kit-010',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 235 },
        { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Riku — COMMON FIGHTER NATURE
  'KIT-011': {
    nameFr: 'Lame de racines',
    nameEn: 'Root Blade',
    spell: {
      id: 'kit-011',
      cost: 80,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 50, hits: 3 },
        {
          type: 'DAMAGE',
          atkPct: 50,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        {
          type: 'STATUS',
          status: 'ANTI_HEAL',
          pct: 50,
          durationMs: 4000,
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
        },
      ],
    },
  },
  // Nozomi — COMMON MAGE FIRE
  'KIT-012': {
    nameFr: 'Souffle de lave',
    nameEn: 'Lava Breath',
    spell: {
      id: 'kit-012',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 40, hits: 2 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 30,
          durationMs: 3000,
          to: 'LOWEST_ALLY',
        },
      ],
    },
  },
  // Shino — COMMON ASSASSIN NATURE
  'KIT-013': {
    nameFr: 'Traque de racines',
    nameEn: 'Root Hunt',
    spell: {
      id: 'kit-013',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 20, hits: 2 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 3,
          durationMs: 3000,
          to: 'SELF',
        },
        { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Takumi — COMMON RANGER FIRE
  'KIT-014': {
    nameFr: 'Tourbillon du brasier',
    nameEn: 'Blaze Whirl',
    spell: {
      id: 'kit-014',
      cost: 100,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 35, hits: 3 },
        {
          type: 'STATUS',
          status: 'REFLECT',
          pct: 20,
          durationMs: 3000,
          to: 'SELF',
        },
        { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Ayame — COMMON SUPPORT WATER
  'KIT-015': {
    nameFr: 'Voile des abysses',
    nameEn: 'Abyss Veil',
    spell: {
      id: 'kit-015',
      cost: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'SHIELD', atkPct: 180, durationMs: 4000 },
        { type: 'STATUS', status: 'REGEN', pct: 2, durationMs: 4000 },
      ],
    },
  },
  // Yumiko — COMMON SUPPORT NATURE
  'KIT-016': {
    nameFr: 'Serment d’épines',
    nameEn: 'Thorn Oath',
    spell: {
      id: 'kit-016',
      cost: 100,
      shape: { type: 'LOWEST_ALLY' },
      effects: [
        { type: 'SHIELD', maxHpPct: 32, durationMs: 5000 },
        { type: 'STATUS', status: 'REGEN', pct: 2, durationMs: 3000 },
      ],
    },
  },
  // Daichi — COMMON TANK EARTH
  'KIT-017': {
    nameFr: 'Écorce d’argile',
    nameEn: 'Clay Bark',
    spell: {
      id: 'kit-017',
      cost: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'SHIELD', defPct: 75, durationMs: 5000 },
        { type: 'STATUS', status: 'IMMUNITY', durationMs: 3000 },
      ],
    },
  },
  // Kagura — UNCOMMON MAGE NATURE
  'KIT-018': {
    nameFr: 'Onde de mousse',
    nameEn: 'Moss Pulse',
    spell: {
      id: 'kit-018',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 75 },
        {
          type: 'DAMAGE',
          atkPct: 35,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
        { type: 'ENERGY_DRAIN', pct: 15 },
      ],
    },
  },
  // Hoshimi — UNCOMMON MAGE LIGHT
  'KIT-019': {
    nameFr: 'Souffle d’aube',
    nameEn: 'Dawn Breath',
    spell: {
      id: 'kit-019',
      cost: 80,
      shape: { type: 'ALL_ENEMIES' },
      effects: [
        { type: 'DAMAGE', atkPct: 30 },
        { type: 'CLEANSE', to: 'LOWEST_ALLY' },
      ],
    },
  },
  // Sen — UNCOMMON ASSASSIN EARTH
  'KIT-020': {
    nameFr: 'Bond de poussière',
    nameEn: 'Dust Leap',
    spell: {
      id: 'kit-020',
      cost: 80,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 90 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
      ],
    },
  },
  // Yorishiro — UNCOMMON TANK LIGHT
  'KIT-021': {
    nameFr: 'Salve du zénith',
    nameEn: 'Zenith Volley',
    spell: {
      id: 'kit-021',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 75 },
        { type: 'ENERGY_GIVE', pct: 15, to: 'LOWEST_ALLY' },
      ],
    },
  },
  // Fumika — UNCOMMON RANGER FIRE
  'KIT-022': {
    nameFr: 'Vague d’étincelles',
    nameEn: 'Spark Wave',
    spell: {
      id: 'kit-022',
      cost: 80,
      shape: { type: 'LINE', length: 5 },
      effects: [
        { type: 'DAMAGE', atkPct: 100 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 40, durationMs: 3000 },
      ],
    },
  },
  // Rensuke — UNCOMMON FIGHTER FIRE
  'KIT-023': {
    nameFr: 'Morsure de braise',
    nameEn: 'Ember Bite',
    spell: {
      id: 'kit-023',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 100, hits: 2 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 30,
          durationMs: 3000,
          to: 'LOWEST_ALLY',
        },
      ],
    },
  },
  // Reika — UNCOMMON ASSASSIN WATER
  'KIT-024': {
    nameFr: 'Lame d’averse',
    nameEn: 'Downpour Blade',
    spell: {
      id: 'kit-024',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 50, hits: 2 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 15, durationMs: 4000 },
        { type: 'DAMAGE_MAX_HP', pct: 8 },
      ],
    },
  },
  // Inari la Gardienne — RARE SUPPORT NATURE
  'KIT-025': {
    nameFr: 'Source de racines',
    nameEn: 'Root Spring',
    spell: {
      id: 'kit-025',
      cost: 100,
      shape: { type: 'LOWEST_ALLY' },
      effects: [
        { type: 'HEAL', atkPct: 210 },
        { type: 'STATUS', status: 'REGEN', pct: 2, durationMs: 4000 },
        { type: 'STATUS', status: 'SPD_UP', pct: 25, durationMs: 3000 },
      ],
    },
  },
  // Byakko — RARE ASSASSIN EARTH
  'KIT-026': {
    nameFr: 'Morsure de poussière',
    nameEn: 'Dust Bite',
    spell: {
      id: 'kit-026',
      cost: 120,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 125 },
        { type: 'SHIELD', atkPct: 125, durationMs: 4000, to: 'SELF' },
        { type: 'STATUS', status: 'IMMUNITY', durationMs: 2000, to: 'SELF' },
      ],
    },
  },
  // Shirayuki — RARE MAGE WATER
  'KIT-027': {
    nameFr: 'Onde des abysses',
    nameEn: 'Abyss Pulse',
    spell: {
      id: 'kit-027',
      cost: 110,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 60 },
        { type: 'HEAL', atkPct: 60, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Genshin le Rusé — RARE ASSASSIN DARK
  'KIT-028': {
    nameFr: 'Fondu du crépuscule',
    nameEn: 'Dusk Fade',
    spell: {
      id: 'kit-028',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 125 },
        { type: 'STATUS', status: 'MARK', pct: 15, durationMs: 3000 },
      ],
    },
  },
  // Amaterine — RARE MAGE FIRE
  'KIT-029': {
    nameFr: 'Tempête de fournaise',
    nameEn: 'Furnace Storm',
    spell: {
      id: 'kit-029',
      cost: 90,
      shape: { type: 'CONE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 65 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 30,
          durationMs: 3000,
          to: 'SELF',
        },
      ],
    },
  },
  // Hiroto — RARE FIGHTER FIRE
  'KIT-030': {
    nameFr: 'Coup de fournaise',
    nameEn: 'Furnace Blow',
    spell: {
      id: 'kit-030',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 230 },
        { type: 'ENERGY_GIVE', pct: 20, to: 'ALL_ALLIES' },
        { type: 'STATUS', status: 'MARK', pct: 15, durationMs: 3000 },
      ],
    },
  },
  // Kuzunoha la Mère des Brumes — EPIC MAGE WATER
  'KIT-031': {
    nameFr: 'Brume de Kuzunoha',
    nameEn: 'Kuzunoha’s Mist',
    spell: {
      id: 'kit-031',
      cost: 120,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 55 },
        { type: 'STATUS', status: 'ATK_DOWN', pct: 20, durationMs: 3000 },
        { type: 'STATUS', status: 'MARK', pct: 15, durationMs: 3000 },
      ],
    },
  },
  // Ryōen le Porte-Braise — EPIC FIGHTER FIRE
  'KIT-032': {
    nameFr: 'Braise de Ryōen',
    nameEn: 'Ryōen’s Ember',
    spell: {
      id: 'kit-032',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 35 },
        { type: 'DOT', atkPct: 30, durationMs: 4000 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 20,
          durationMs: 4000,
          to: 'SELF',
        },
      ],
    },
  },
  // Tamaki la Diseuse — EPIC SUPPORT FIRE
  'KIT-033': {
    nameFr: 'Bonne aventure',
    nameEn: 'Good Fortune',
    spell: {
      id: 'kit-033',
      cost: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'SHIELD', atkPct: 32, durationMs: 4000 },
        { type: 'STATUS', status: 'ATK_UP', pct: 25, durationMs: 4000 },
        { type: 'STATUS', status: 'SPD_UP', pct: 20, durationMs: 4000 },
      ],
    },
  },
  // Tamamo-no-Mae — LEGENDARY MAGE FIRE
  'KIT-034': {
    nameFr: 'Neuf queues',
    nameEn: 'Nine Tails',
    spell: {
      id: 'kit-034',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'STEAL_BUFFS' },
        { type: 'DAMAGE', atkPct: 32, hits: 3 },
        { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 4000 },
      ],
    },
  },
}
