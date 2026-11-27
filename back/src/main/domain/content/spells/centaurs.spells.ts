import type { CardSpell } from './card-spell'

export const CENTAURS_SPELLS: Record<string, CardSpell> = {
  // Pholos — COMMON RANGER EARTH
  'CEN-001': {
    nameFr: 'Frappe de poussière',
    nameEn: 'Dust Strike',
    spell: {
      id: 'cen-001',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 45, hits: 2 },
        { type: 'STATUS', status: 'STUN', durationMs: 1500 },
      ],
    },
  },
  // Nessa — COMMON FIGHTER NATURE
  'CEN-002': {
    nameFr: 'Tempête de venin',
    nameEn: 'Venom Storm',
    spell: {
      id: 'cen-002',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 100 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 3,
          durationMs: 4000,
          to: 'SELF',
          when: { if: 'CASTER_HP_BELOW', pct: 50 },
        },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
      ],
    },
  },
  // Kyrian — COMMON FIGHTER EARTH
  'CEN-003': {
    nameFr: 'Serment d’argile',
    nameEn: 'Clay Oath',
    spell: {
      id: 'cen-003',
      cost: 80,
      startEnergy: 60,
      shape: { type: 'SELF' },
      effects: [
        { type: 'SHIELD', atkPct: 165, durationMs: 4000 },
        { type: 'CLEANSE' },
      ],
    },
  },
  // Astera — COMMON MAGE EARTH
  'CEN-004': {
    nameFr: 'Coup de fer',
    nameEn: 'Iron Blow',
    spell: {
      id: 'cen-004',
      cost: 90,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 35, hits: 3 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 40,
          durationMs: 5000,
          to: 'LOWEST_ALLY',
        },
      ],
    },
  },
  // Doron — COMMON RANGER NATURE
  'CEN-005': {
    nameFr: 'Frappe de racines',
    nameEn: 'Root Strike',
    spell: {
      id: 'cen-005',
      cost: 120,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 205 },
        { type: 'STATUS', status: 'FREEZE', durationMs: 1500 },
      ],
    },
  },
  // Thalia — COMMON RANGER EARTH
  'CEN-006': {
    nameFr: 'Assaut de silex',
    nameEn: 'Flint Assault',
    spell: {
      id: 'cen-006',
      cost: 90,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 85 },
        {
          type: 'DAMAGE',
          atkPct: 40,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
        { type: 'STATUS', status: 'STUN', durationMs: 1500 },
      ],
    },
  },
  // Menal — COMMON TANK EARTH
  'CEN-007': {
    nameFr: 'Griffe de granit',
    nameEn: 'Granite Claw',
    spell: {
      id: 'cen-007',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', defPct: 35 },
        { type: 'STATUS', status: 'STUN', durationMs: 1500 },
        {
          type: 'STATUS',
          status: 'IMMUNITY',
          durationMs: 2000,
          to: 'SELF',
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
        },
      ],
    },
  },
  // Iphis — COMMON RANGER NATURE
  'CEN-008': {
    nameFr: 'Morsure de lierre',
    nameEn: 'Ivy Bite',
    spell: {
      id: 'cen-008',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 105 },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 60, durationMs: 4000 },
      ],
    },
  },
  // Korax — COMMON FIGHTER FIRE
  'CEN-009': {
    nameFr: 'Morsure du brasier',
    nameEn: 'Blaze Bite',
    spell: {
      id: 'cen-009',
      cost: 110,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', defPct: 345 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 40, durationMs: 3000 },
      ],
    },
  },
  // Elara — COMMON RANGER LIGHT
  'CEN-010': {
    nameFr: 'Tourbillon de ferveur',
    nameEn: 'Fervor Whirl',
    spell: {
      id: 'cen-010',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 115 },
        { type: 'ENERGY_GIVE', pct: 25, to: 'LOWEST_ALLY' },
      ],
    },
  },
  // Bryson — COMMON SUPPORT EARTH
  'CEN-011': {
    nameFr: 'Garde de poussière',
    nameEn: 'Dust Guard',
    spell: {
      id: 'cen-011',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'ALL_ALLIES' },
      effects: [{ type: 'SHIELD', casterHpPct: 17, durationMs: 5000 }],
    },
  },
  // Cyrane — COMMON BALANCED EARTH
  'CEN-012': {
    nameFr: 'Percée d’argile',
    nameEn: 'Clay Breach',
    spell: {
      id: 'cen-012',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 90 },
        {
          type: 'HEAL',
          casterHpPct: 9,
          to: 'ALL_ALLIES',
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        { type: 'DISPEL' },
      ],
    },
  },
  // Damon — COMMON FIGHTER FIRE
  'CEN-013': {
    nameFr: 'Nuée du foyer',
    nameEn: 'Hearth Swarm',
    spell: {
      id: 'cen-013',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 145 },
        {
          type: 'STATUS',
          status: 'MARK',
          pct: 20,
          durationMs: 3000,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Orithe — COMMON RANGER NATURE
  'CEN-014': {
    nameFr: 'Salve d’épines',
    nameEn: 'Thorn Volley',
    spell: {
      id: 'cen-014',
      cost: 100,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 40, hits: 3 },
        { type: 'DOT', casterHpPct: 2, durationMs: 5000 },
      ],
    },
  },
  // Lykos — COMMON BALANCED DARK
  'CEN-015': {
    nameFr: 'Estoc de pénombre',
    nameEn: 'Gloom Thrust',
    spell: {
      id: 'cen-015',
      cost: 110,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 31 },
        { type: 'DISPEL', when: { if: 'TARGET_HAS_DEBUFF' } },
      ],
    },
  },
  // Kerion — COMMON BALANCED WATER
  'CEN-016': {
    nameFr: 'Vague des marées',
    nameEn: 'Tide Wave',
    spell: {
      id: 'cen-016',
      cost: 100,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', defPct: 145 },
        { type: 'DAMAGE', atkPct: 75, when: { if: 'TARGET_HAS_DEBUFF' } },
        { type: 'STATUS', status: 'FREEZE', durationMs: 2000 },
      ],
    },
  },
  // Aithra — COMMON RANGER EARTH
  'CEN-017': {
    nameFr: 'Griffe d’ardoise',
    nameEn: 'Slate Claw',
    spell: {
      id: 'cen-017',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 145 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 20,
          durationMs: 3000,
          to: 'SELF',
          when: { if: 'ALLY_DEAD' },
        },
      ],
    },
  },
  // Bremos — COMMON TANK EARTH
  'CEN-018': {
    nameFr: 'Nuée de silex',
    nameEn: 'Flint Swarm',
    spell: {
      id: 'cen-018',
      cost: 120,
      startEnergy: 40,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 90 },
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
  // Eurytos — UNCOMMON FIGHTER EARTH
  'CEN-019': {
    nameFr: 'Onde de roche',
    nameEn: 'Rock Pulse',
    spell: {
      id: 'cen-019',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 110 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 40,
          durationMs: 4000,
          to: 'SELF',
        },
      ],
    },
  },
  // Hylea — UNCOMMON RANGER NATURE
  'CEN-020': {
    nameFr: 'Lame de sève',
    nameEn: 'Sap Blade',
    spell: {
      id: 'cen-020',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 115 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 15, durationMs: 4000 },
      ],
    },
  },
  // Antheus — UNCOMMON TANK NATURE
  'CEN-021': {
    nameFr: 'Grâce de racines',
    nameEn: 'Root Grace',
    spell: {
      id: 'cen-021',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'SELF' },
      effects: [
        { type: 'HEAL', casterHpPct: 8 },
        { type: 'STATUS', status: 'REGEN', pct: 3, durationMs: 3000 },
      ],
    },
  },
  // Kalliste — UNCOMMON RANGER LIGHT
  'CEN-022': {
    nameFr: 'Vague d’aube',
    nameEn: 'Dawn Wave',
    spell: {
      id: 'cen-022',
      cost: 80,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 100 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 4000 },
        { type: 'CLEANSE', to: 'SELF' },
      ],
    },
  },
  // Peirion — UNCOMMON TANK EARTH
  'CEN-023': {
    nameFr: 'Prière de silex',
    nameEn: 'Flint Prayer',
    spell: {
      id: 'cen-023',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'HEAL', casterHpPct: 4 },
        { type: 'SHIELD', defPct: 35, durationMs: 4000 },
        { type: 'CLEANSE' },
      ],
    },
  },
  // Melanth — UNCOMMON BALANCED EARTH
  'CEN-024': {
    nameFr: 'Frappe d’argile',
    nameEn: 'Clay Strike',
    spell: {
      id: 'cen-024',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 14 },
        { type: 'SHIELD', defPct: 130, durationMs: 4000, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Thessala — UNCOMMON SUPPORT NATURE
  'CEN-025': {
    nameFr: 'Percée de ronces',
    nameEn: 'Bramble Breach',
    spell: {
      id: 'cen-025',
      cost: 110,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 285 },
        { type: 'DOT', casterHpPct: 3, durationMs: 5000 },
      ],
    },
  },
  // Asbolos le Devin — RARE MAGE EARTH
  'CEN-026': {
    nameFr: 'Morsure de fer',
    nameEn: 'Iron Bite',
    spell: {
      id: 'cen-026',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 35 },
        { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 3000 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
      ],
    },
  },
  // Nessos — RARE FIGHTER WATER
  'CEN-027': {
    nameFr: 'Percée de brume',
    nameEn: 'Mist Breach',
    spell: {
      id: 'cen-027',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 85, hits: 3 },
        { type: 'STATUS', status: 'FREEZE', durationMs: 1500 },
      ],
    },
  },
  // Hylonome — RARE RANGER NATURE
  'CEN-028': {
    nameFr: 'Souffle de sève',
    nameEn: 'Sap Breath',
    spell: {
      id: 'cen-028',
      cost: 120,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 160 },
        { type: 'STATUS', status: 'STUN', durationMs: 1500 },
        { type: 'PUSH', cells: 2 },
      ],
    },
  },
  // Pholoé la Traqueuse — RARE RANGER EARTH
  'CEN-029': {
    nameFr: 'Estoc de fer',
    nameEn: 'Iron Thrust',
    spell: {
      id: 'cen-029',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 135 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 40,
          durationMs: 4000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
  // Agrios — RARE TANK FIRE
  'CEN-030': {
    nameFr: 'Salve du foyer',
    nameEn: 'Hearth Volley',
    spell: {
      id: 'cen-030',
      cost: 100,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 75 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 30, durationMs: 3000 },
      ],
    },
  },
  // Ourea la Montagnarde — RARE FIGHTER EARTH
  'CEN-031': {
    nameFr: 'Tourbillon du séisme',
    nameEn: 'Quake Whirl',
    spell: {
      id: 'cen-031',
      cost: 120,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 80, hits: 2 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 30,
          durationMs: 5000,
          to: 'SELF',
        },
      ],
    },
  },
  // Nephélé la Fille-des-Nuées — EPIC MAGE WATER
  'CEN-032': {
    nameFr: 'Averse des nuées',
    nameEn: 'Cloudburst',
    spell: {
      id: 'cen-032',
      cost: 120,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 105 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 3000 },
        { type: 'PUSH', cells: 1 },
      ],
    },
  },
  // Eurytion le Brise-Lance — EPIC FIGHTER FIRE
  'CEN-033': {
    nameFr: 'Charge brise-lance',
    nameEn: 'Lance-Breaking Charge',
    spell: {
      id: 'cen-033',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 200 },
        { type: 'PUSH', cells: 2 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 30, durationMs: 3000 },
      ],
    },
  },
  // Hippé l'Astronome — EPIC RANGER EARTH
  'CEN-034': {
    nameFr: 'Flèche des constellations',
    nameEn: 'Constellation Arrow',
    spell: {
      id: 'cen-034',
      cost: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 220 },
        { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 4000 },
      ],
    },
  },
  // Chiron le Sage — LEGENDARY SUPPORT EARTH
  'CEN-035': {
    nameFr: 'Leçon de Chiron',
    nameEn: 'Chiron’s Lesson',
    spell: {
      id: 'cen-035',
      cost: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'HEAL', maxHpPct: 9 },
        { type: 'STATUS', status: 'ATK_UP', pct: 20, durationMs: 4000 },
        { type: 'STATUS', status: 'DEF_UP', pct: 20, durationMs: 4000 },
      ],
    },
  },
}
