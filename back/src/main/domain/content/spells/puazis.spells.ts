import type { CardSpell } from './card-spell'

export const PUAZIS_SPELLS: Record<string, CardSpell> = {
  // Zuka l'Éclaireuse — COMMON FIGHTER NATURE
  'PUA-001': {
    nameFr: 'Souffle de pollen',
    nameEn: 'Pollen Breath',
    spell: {
      id: 'pua-001',
      cost: 110,
      startEnergy: 60,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 125 },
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
  // Tomo le Guetteur — COMMON BALANCED EARTH
  'PUA-002': {
    nameFr: 'Estoc du séisme',
    nameEn: 'Quake Thrust',
    spell: {
      id: 'pua-002',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 110 },
        { type: 'SHIELD', atkPct: 110, durationMs: 3000, to: 'LOWEST_ALLY' },
      ],
    },
  },
  // Dorn le Chasseur — COMMON BALANCED NATURE
  'PUA-003': {
    nameFr: 'Déferlante de sève',
    nameEn: 'Sap Surge',
    spell: {
      id: 'pua-003',
      cost: 100,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 170 },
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
  // Zuka — COMMON BALANCED EARTH
  'PUA-004': {
    nameFr: 'Coup de poussière',
    nameEn: 'Dust Blow',
    spell: {
      id: 'pua-004',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 180 },
        { type: 'SHIELD', defPct: 180, durationMs: 5000, to: 'SELF' },
        { type: 'DISPEL' },
      ],
    },
  },
  // Tomo — COMMON RANGER WATER
  'PUA-005': {
    nameFr: 'Griffe du torrent',
    nameEn: 'Torrent Claw',
    spell: {
      id: 'pua-005',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 150 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 15, durationMs: 3000 },
        { type: 'PUSH', cells: 2 },
      ],
    },
  },
  // Nyssi — COMMON MAGE EARTH
  'PUA-006': {
    nameFr: 'Déferlante de granit',
    nameEn: 'Granite Surge',
    spell: {
      id: 'pua-006',
      cost: 120,
      shape: { type: 'ALL_ENEMIES' },
      effects: [
        { type: 'DAMAGE', atkPct: 20, hits: 2 },
        { type: 'SHIELD', atkPct: 40, durationMs: 3000, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Kael — COMMON ASSASSIN WATER
  'PUA-007': {
    nameFr: 'Bond des abysses',
    nameEn: 'Abyss Leap',
    spell: {
      id: 'pua-007',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 65 },
        {
          type: 'DAMAGE',
          atkPct: 35,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        { type: 'HEAL', atkPct: 65, to: 'SELF' },
      ],
    },
  },
  // Ravi — COMMON RANGER FIRE
  'PUA-008': {
    nameFr: 'Onde d’étincelles',
    nameEn: 'Spark Pulse',
    spell: {
      id: 'pua-008',
      cost: 100,
      shape: { type: 'LINE', length: 5 },
      effects: [
        { type: 'DAMAGE', atkPct: 45, hits: 2 },
        { type: 'DOT', atkPct: 30, durationMs: 4000 },
      ],
    },
  },
  // Dorn — COMMON MAGE DARK
  'PUA-009': {
    nameFr: 'Déferlante du crépuscule',
    nameEn: 'Dusk Surge',
    spell: {
      id: 'pua-009',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 35 },
        { type: 'STATUS', status: 'SILENCE', durationMs: 2000 },
      ],
    },
  },
  // Sylwa — COMMON SUPPORT EARTH
  'PUA-010': {
    nameFr: 'Vague de poussière',
    nameEn: 'Dust Wave',
    spell: {
      id: 'pua-010',
      cost: 120,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', defPct: 165 },
        { type: 'SHIELD', atkPct: 140, durationMs: 4000, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Iliane — COMMON TANK EARTH
  'PUA-011': {
    nameFr: 'Nuée de poussière',
    nameEn: 'Dust Swarm',
    spell: {
      id: 'pua-011',
      cost: 100,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 65 },
        { type: 'SHIELD', casterHpPct: 6, durationMs: 5000, to: 'SELF' },
      ],
    },
  },
  // Mira — COMMON MAGE WATER
  'PUA-012': {
    nameFr: 'Nuée de brume',
    nameEn: 'Mist Swarm',
    spell: {
      id: 'pua-012',
      cost: 90,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 75 },
        { type: 'HEAL', maxHpPct: 8, to: 'SELF' },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 30, durationMs: 3000 },
      ],
    },
  },
  // Naxi — COMMON BALANCED DARK
  'PUA-013': {
    nameFr: 'Assaut d’ombre',
    nameEn: 'Shadow Assault',
    spell: {
      id: 'pua-013',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', defPct: 105, hits: 2 },
        {
          type: 'DAMAGE',
          atkPct: 105,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
        { type: 'STATUS', status: 'SILENCE', durationMs: 2000 },
      ],
    },
  },
  // Tuli — COMMON BALANCED NATURE
  'PUA-014': {
    nameFr: 'Assaut d’épines',
    nameEn: 'Thorn Assault',
    spell: {
      id: 'pua-014',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 125 },
        { type: 'SHIELD', maxHpPct: 13, durationMs: 4000, to: 'SELF' },
        {
          type: 'STATUS',
          status: 'IMMUNITY',
          durationMs: 3000,
          to: 'LOWEST_ALLY',
        },
      ],
    },
  },
  // Oren — COMMON RANGER FIRE
  'PUA-015': {
    nameFr: 'Salve du brasier',
    nameEn: 'Blaze Volley',
    spell: {
      id: 'pua-015',
      cost: 100,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 75, hits: 2 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 20, durationMs: 3000 },
        { type: 'PUSH', cells: 1 },
      ],
    },
  },
  // Ketu au Kunai — COMMON BALANCED FIRE
  'PUA-016': {
    nameFr: 'Déferlante d’étincelles',
    nameEn: 'Spark Surge',
    spell: {
      id: 'pua-016',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 135 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 20,
          durationMs: 3000,
          to: 'SELF',
        },
      ],
    },
  },
  // Pavi — UNCOMMON MAGE EARTH
  'PUA-017': {
    nameFr: 'Salve d’argile',
    nameEn: 'Clay Volley',
    spell: {
      id: 'pua-017',
      cost: 100,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 55 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
        { type: 'DAMAGE_MAX_HP', pct: 4 },
      ],
    },
  },
  // Suki — UNCOMMON ASSASSIN WATER
  'PUA-018': {
    nameFr: 'Fondu de brume',
    nameEn: 'Mist Fade',
    spell: {
      id: 'pua-018',
      cost: 110,
      startEnergy: 60,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 90 },
        { type: 'ENERGY_DRAIN', pct: 15 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
      ],
    },
  },
  // Lirae — UNCOMMON RANGER NATURE
  'PUA-019': {
    nameFr: 'Frappe de sève',
    nameEn: 'Sap Strike',
    spell: {
      id: 'pua-019',
      cost: 90,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 205 },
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
  // Zuka la Parle-Esprits — UNCOMMON MAGE NATURE
  'PUA-020': {
    nameFr: 'Nuée de lierre',
    nameEn: 'Ivy Swarm',
    spell: {
      id: 'pua-020',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 60 },
        {
          type: 'DOT',
          casterHpPct: 2,
          durationMs: 5000,
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
        },
        { type: 'DISPEL' },
      ],
    },
  },
  // Tomo la Danselame — UNCOMMON BALANCED WATER
  'PUA-021': {
    nameFr: 'Griffe de givre',
    nameEn: 'Frost Claw',
    spell: {
      id: 'pua-021',
      cost: 90,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 150 },
        { type: 'ENERGY_DRAIN', pct: 15 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 30, durationMs: 4000 },
      ],
    },
  },
  // Nyssi la Sentinelle — UNCOMMON TANK EARTH
  'PUA-022': {
    nameFr: 'Carapace de granit',
    nameEn: 'Granite Shell',
    spell: {
      id: 'pua-022',
      cost: 100,
      shape: { type: 'SELF' },
      effects: [{ type: 'SHIELD', maxHpPct: 23, durationMs: 4000 }],
    },
  },
  // Suvi au Chakram — UNCOMMON BALANCED WATER
  'PUA-023': {
    nameFr: 'Déferlante des abysses',
    nameEn: 'Abyss Surge',
    spell: {
      id: 'pua-023',
      cost: 120,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 185 },
        { type: 'DAMAGE_MAX_HP', pct: 6 },
      ],
    },
  },
  // Nyssi la Sorcière — RARE MAGE EARTH
  'PUA-024': {
    nameFr: 'Nuée de fer',
    nameEn: 'Iron Swarm',
    spell: {
      id: 'pua-024',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 95 },
        {
          type: 'SHIELD',
          maxHpPct: 9,
          durationMs: 3000,
          to: 'ALL_ALLIES',
          when: { if: 'CASTER_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Kael la Lame — RARE ASSASSIN FIRE
  'PUA-025': {
    nameFr: 'Frappe de fournaise',
    nameEn: 'Furnace Strike',
    spell: {
      id: 'pua-025',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 45, hits: 3 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 20, durationMs: 4000 },
      ],
    },
  },
  // Sylwa la Chamane — RARE MAGE FIRE
  'PUA-026': {
    nameFr: 'Tourbillon de cendre',
    nameEn: 'Ash Whirl',
    spell: {
      id: 'pua-026',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 100 },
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
  // Kael l'Ensorceleuse — RARE MAGE FIRE
  'PUA-027': {
    nameFr: 'Onde de cendre',
    nameEn: 'Ash Pulse',
    spell: {
      id: 'pua-027',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 30 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 40, durationMs: 4000 },
        { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Ravi le Bretteur — RARE BALANCED FIRE
  'PUA-028': {
    nameFr: 'Souffle d’étincelles',
    nameEn: 'Spark Breath',
    spell: {
      id: 'pua-028',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 80 },
        { type: 'DOT', atkPct: 25, durationMs: 4000 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Aeshma au Grimoire — RARE MAGE LIGHT
  'PUA-029': {
    nameFr: 'Lame d’étoile',
    nameEn: 'Star Blade',
    spell: {
      id: 'pua-029',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 60 },
        {
          type: 'STATUS',
          status: 'IMMUNITY',
          durationMs: 3000,
          to: 'ALL_ALLIES',
        },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 30, durationMs: 3000 },
      ],
    },
  },
  // Ravi la Danseuse — EPIC FIGHTER FIRE
  'PUA-030': {
    nameFr: 'Danse des lances',
    nameEn: 'Dance of Spears',
    spell: {
      id: 'pua-030',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 50, hits: 2 },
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
  // Iliane la Prêtresse — EPIC MAGE WATER
  'PUA-031': {
    nameFr: 'Rite d’écume',
    nameEn: 'Rite of Foam',
    spell: {
      id: 'pua-031',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 65 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 20, durationMs: 3000 },
        { type: 'HEAL', maxHpPct: 9, to: 'LOWEST_ALLY' },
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
  // Dorn la Curieuse — EPIC MAGE WATER
  'PUA-032': {
    nameFr: 'Lance de marée',
    nameEn: 'Tide Lance',
    spell: {
      id: 'pua-032',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 110 },
        { type: 'PUSH', cells: 2 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 30, durationMs: 3000 },
        {
          type: 'STATUS',
          status: 'SPD_UP',
          pct: 25,
          durationMs: 5000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Vaeli la Reine Puazi — LEGENDARY FIGHTER FIRE
  'PUA-033': {
    nameFr: 'Rituel de la reine',
    nameEn: 'Queen’s Ritual',
    spell: {
      id: 'pua-033',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'ALL_ENEMIES' },
      effects: [
        { type: 'DAMAGE', atkPct: 25, hits: 2 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 40, durationMs: 6000 },
        { type: 'ENERGY_GIVE', pct: 35, to: 'ALL_ALLIES' },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 15,
          durationMs: 6000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
}
