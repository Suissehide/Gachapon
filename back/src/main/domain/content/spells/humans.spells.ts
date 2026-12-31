import type { CardSpell } from './card-spell'

export const HUMANS_SPELLS: Record<string, CardSpell> = {
  // Aurore la Paysanne — COMMON SUPPORT EARTH
  'HUM-001': {
    nameFr: 'Baume de silex',
    nameEn: 'Flint Balm',
    spell: {
      id: 'hum-001',
      cost: 100,
      shape: { type: 'LOWEST_ALLY' },
      effects: [
        { type: 'HEAL', maxHpPct: 28 },
        { type: 'STATUS', status: 'ATK_UP', pct: 15, durationMs: 4000 },
      ],
    },
  },
  // Roland le Garde — COMMON TANK WATER
  'HUM-002': {
    nameFr: 'Percée des marées',
    nameEn: 'Tide Breach',
    spell: {
      id: 'hum-002',
      cost: 110,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 45 },
        { type: 'HEAL', maxHpPct: 4, to: 'SELF' },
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
  // Mira la Voleuse — COMMON ASSASSIN WATER
  'HUM-003': {
    nameFr: 'Ruée de brume',
    nameEn: 'Mist Rush',
    spell: {
      id: 'hum-003',
      cost: 90,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 70 },
        { type: 'HEAL', atkPct: 70, to: 'SELF' },
      ],
    },
  },
  // Frère Anselme — COMMON MAGE NATURE
  'HUM-004': {
    nameFr: 'Percée de sève',
    nameEn: 'Sap Breach',
    spell: {
      id: 'hum-004',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 115 },
        { type: 'DAMAGE', atkPct: 55, when: { if: 'TARGET_HAS_DEBUFF' } },
        { type: 'DOT', casterHpPct: 3, durationMs: 4000 },
      ],
    },
  },
  // Gauthier le Forgeron — COMMON TANK EARTH
  'HUM-005': {
    nameFr: 'Tempête de poussière',
    nameEn: 'Dust Storm',
    spell: {
      id: 'hum-005',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 70 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 30,
          durationMs: 5000,
          to: 'SELF',
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
      ],
    },
  },
  // Léna l'Archère — COMMON RANGER WATER
  'HUM-006': {
    nameFr: 'Percée de grêle',
    nameEn: 'Hail Breach',
    spell: {
      id: 'hum-006',
      cost: 110,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 130 },
        { type: 'STATUS', status: 'FREEZE', durationMs: 2000 },
      ],
    },
  },
  // Aldric — COMMON TANK FIRE
  'HUM-007': {
    nameFr: 'Nuée de braise',
    nameEn: 'Ember Swarm',
    spell: {
      id: 'hum-007',
      cost: 120,
      startEnergy: 50,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 55 },
        { type: 'DOT', atkPct: 25, durationMs: 3000 },
      ],
    },
  },
  // Aveline — COMMON BALANCED WATER
  'HUM-008': {
    nameFr: 'Vague d’averse',
    nameEn: 'Downpour Wave',
    spell: {
      id: 'hum-008',
      cost: 80,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', defPct: 40, hits: 3 },
        { type: 'STATUS', status: 'FREEZE', durationMs: 2000 },
      ],
    },
  },
  // Gauvain — COMMON SUPPORT EARTH
  'HUM-009': {
    nameFr: 'Écorce d’ardoise',
    nameEn: 'Slate Bark',
    spell: {
      id: 'hum-009',
      cost: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [{ type: 'SHIELD', maxHpPct: 22, durationMs: 5000 }],
    },
  },
  // Tristan — COMMON RANGER WATER
  'HUM-010': {
    nameFr: 'Percée des abysses',
    nameEn: 'Abyss Breach',
    spell: {
      id: 'hum-010',
      cost: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 215 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 4000 },
      ],
    },
  },
  // Mahaut — COMMON RANGER FIRE
  'HUM-011': {
    nameFr: 'Frappe de lave',
    nameEn: 'Lava Strike',
    spell: {
      id: 'hum-011',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 145 },
        { type: 'DOT', atkPct: 25, durationMs: 4000 },
      ],
    },
  },
  // Lucien — COMMON TANK NATURE
  'HUM-012': {
    nameFr: 'Morsure d’épines',
    nameEn: 'Thorn Bite',
    spell: {
      id: 'hum-012',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', defPct: 145 },
        {
          type: 'DOT',
          casterHpPct: 2,
          durationMs: 4000,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Alix — COMMON BALANCED FIRE
  'HUM-013': {
    nameFr: 'Déferlante de suie',
    nameEn: 'Soot Surge',
    spell: {
      id: 'hum-013',
      cost: 110,
      startEnergy: 60,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 130 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 30, durationMs: 3000 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 20,
          durationMs: 3000,
          to: 'LOWEST_ALLY',
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
      ],
    },
  },
  // Thibault — COMMON BALANCED FIRE
  'HUM-014': {
    nameFr: 'Nuée de cendre',
    nameEn: 'Ash Swarm',
    spell: {
      id: 'hum-014',
      cost: 110,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 8 },
        {
          type: 'DAMAGE',
          atkPct: 40,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        { type: 'DOT', atkPct: 30, durationMs: 4000 },
      ],
    },
  },
  // Enguerrand — COMMON BALANCED EARTH
  'HUM-015': {
    nameFr: 'Coup d’argile',
    nameEn: 'Clay Blow',
    spell: {
      id: 'hum-015',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', defPct: 120 },
        { type: 'SHIELD', atkPct: 120, durationMs: 3000, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Yseult — COMMON ASSASSIN NATURE
  'HUM-016': {
    nameFr: 'Ruée de lierre',
    nameEn: 'Ivy Rush',
    spell: {
      id: 'hum-016',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 135 },
        { type: 'DISPEL' },
      ],
    },
  },
  // Constant — COMMON TANK WATER
  'HUM-017': {
    nameFr: 'Déferlante d’écume',
    nameEn: 'Foam Surge',
    spell: {
      id: 'hum-017',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 4 },
        { type: 'HEAL', casterHpPct: 4, to: 'SELF' },
      ],
    },
  },
  // Blanche — COMMON BALANCED FIRE
  'HUM-018': {
    nameFr: 'Assaut du foyer',
    nameEn: 'Hearth Assault',
    spell: {
      id: 'hum-018',
      cost: 80,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 170 },
        { type: 'CLEANSE', to: 'LOWEST_ALLY' },
      ],
    },
  },
  // Lyra la Vive — COMMON BALANCED FIRE
  'HUM-019': {
    nameFr: 'Coup du brasier',
    nameEn: 'Blaze Blow',
    spell: {
      id: 'hum-019',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 22 },
        { type: 'DOT', atkPct: 25, durationMs: 4000 },
      ],
    },
  },
  // Baudouin — UNCOMMON TANK EARTH
  'HUM-020': {
    nameFr: 'Nuée d’argile',
    nameEn: 'Clay Swarm',
    spell: {
      id: 'hum-020',
      cost: 100,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 55 },
        { type: 'SHIELD', casterHpPct: 5, durationMs: 5000, to: 'ALL_ALLIES' },
      ],
    },
  },
  // Aymeric — UNCOMMON RANGER DARK
  'HUM-021': {
    nameFr: 'Estoc du néant',
    nameEn: 'Void Thrust',
    spell: {
      id: 'hum-021',
      cost: 80,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 180 },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 60, durationMs: 4000 },
      ],
    },
  },
  // Éléonore — UNCOMMON RANGER DARK
  'HUM-022': {
    nameFr: 'Griffe de nuit',
    nameEn: 'Night Claw',
    spell: {
      id: 'hum-022',
      cost: 80,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 135 },
        {
          type: 'STATUS',
          status: 'STUN',
          durationMs: 1000,
          when: { if: 'ALLY_DEAD' },
        },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 20,
          durationMs: 4000,
          to: 'SELF',
        },
      ],
    },
  },
  // Foulques — UNCOMMON TANK NATURE
  'HUM-023': {
    nameFr: 'Tourbillon d’épines',
    nameEn: 'Thorn Whirl',
    spell: {
      id: 'hum-023',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', defPct: 60 },
        {
          type: 'DAMAGE',
          atkPct: 35,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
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
  // Mélisande — UNCOMMON BALANCED NATURE
  'HUM-024': {
    nameFr: 'Salve de venin',
    nameEn: 'Venom Volley',
    spell: {
      id: 'hum-024',
      cost: 100,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 130 },
        { type: 'DOT', casterHpPct: 2, durationMs: 4000 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 15,
          durationMs: 4000,
          to: 'SELF',
        },
      ],
    },
  },
  // Perceval — UNCOMMON BALANCED EARTH
  'HUM-025': {
    nameFr: 'Déferlante de silex',
    nameEn: 'Flint Surge',
    spell: {
      id: 'hum-025',
      cost: 90,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 105 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
      ],
    },
  },
  // Kenji le Ronin — UNCOMMON ASSASSIN EARTH
  'HUM-026': {
    nameFr: 'Fondu de roche',
    nameEn: 'Rock Fade',
    spell: {
      id: 'hum-026',
      cost: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 165 },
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
  // Dame Coralie — UNCOMMON FIGHTER WATER
  'HUM-027': {
    nameFr: 'Onde du torrent',
    nameEn: 'Torrent Pulse',
    spell: {
      id: 'hum-027',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 100 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Séléné au Fouet — UNCOMMON ASSASSIN WATER
  'HUM-028': {
    nameFr: 'Embuscade de brume',
    nameEn: 'Mist Ambush',
    spell: {
      id: 'hum-028',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 25, hits: 3 },
        { type: 'STATUS', status: 'FREEZE', durationMs: 2000 },
      ],
    },
  },
  // Capitaine Hélène — RARE TANK EARTH
  'HUM-029': {
    nameFr: 'Baume d’ardoise',
    nameEn: 'Slate Balm',
    spell: {
      id: 'hum-029',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'SELF' },
      effects: [{ type: 'HEAL', defPct: 115 }, { type: 'CLEANSE' }],
    },
  },
  // Dame Ysolde la Paladine — RARE TANK LIGHT
  'HUM-030': {
    nameFr: 'Garde d’aube',
    nameEn: 'Dawn Guard',
    spell: {
      id: 'hum-030',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'SELF' },
      effects: [
        { type: 'SHIELD', defPct: 150, durationMs: 3000 },
        { type: 'CLEANSE' },
      ],
    },
  },
  // Séraphine la Magicienne — RARE MAGE LIGHT
  'HUM-031': {
    nameFr: 'Tempête de clarté',
    nameEn: 'Radiance Storm',
    spell: {
      id: 'hum-031',
      cost: 100,
      shape: { type: 'ALL_ENEMIES' },
      effects: [
        { type: 'DAMAGE', atkPct: 35 },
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
  // Josselin — RARE BALANCED FIRE
  'HUM-032': {
    nameFr: 'Tourbillon de suie',
    nameEn: 'Soot Whirl',
    spell: {
      id: 'hum-032',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 60, hits: 2 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 40, durationMs: 3000 },
      ],
    },
  },
  // Oriane — RARE ASSASSIN NATURE
  'HUM-033': {
    nameFr: 'Percée d’épines',
    nameEn: 'Thorn Breach',
    spell: {
      id: 'hum-033',
      cost: 80,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 140 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 2,
          durationMs: 4000,
          to: 'SELF',
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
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
  // Akira Double-Lame — RARE ASSASSIN FIRE
  'HUM-034': {
    nameFr: 'Embuscade de fournaise',
    nameEn: 'Furnace Ambush',
    spell: {
      id: 'hum-034',
      cost: 90,
      startEnergy: 50,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 35, hits: 3 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 40, durationMs: 3000 },
      ],
    },
  },
  // Archimage Cael — EPIC MAGE FIRE
  'HUM-035': {
    nameFr: 'Embrasement',
    nameEn: 'Conflagration',
    spell: {
      id: 'hum-035',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'CONE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 70 },
        {
          type: 'DAMAGE',
          atkPct: 45,
          when: { if: 'TARGET_HAS', status: 'DOT' },
        },
        { type: 'DOT', atkPct: 15, durationMs: 4000 },
        { type: 'STATUS', status: 'MARK', pct: 25, durationMs: 5000 },
      ],
    },
  },
  // Garnier — EPIC TANK NATURE
  'HUM-036': {
    nameFr: 'Mur de ronces',
    nameEn: 'Bramble Wall',
    spell: {
      id: 'hum-036',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'STATUS', status: 'TAUNT', durationMs: 2000 },
        {
          type: 'STATUS',
          status: 'REFLECT',
          pct: 30,
          durationMs: 3000,
          to: 'SELF',
        },
        { type: 'SHIELD', defPct: 45, durationMs: 3000, to: 'SELF' },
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
  // Roi Aldric — LEGENDARY FIGHTER EARTH
  'HUM-037': {
    nameFr: 'Ordre du roi',
    nameEn: 'King’s Command',
    spell: {
      id: 'hum-037',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'STATUS', status: 'ATK_UP', pct: 30, durationMs: 6000 },
        { type: 'STATUS', status: 'DEF_UP', pct: 30, durationMs: 6000 },
        { type: 'STATUS', status: 'ENDURE', durationMs: 3000 },
      ],
    },
  },
  // Reine Isaure — LEGENDARY FIGHTER WATER
  'HUM-038': {
    nameFr: 'Jugement de la reine',
    nameEn: 'Queen’s Judgment',
    spell: {
      id: 'hum-038',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'ALL_ENEMIES' },
      effects: [
        { type: 'STATUS', status: 'STUN', durationMs: 1500 },
        { type: 'STATUS', status: 'MARK', pct: 25, durationMs: 6000 },
        { type: 'ENERGY_GIVE', pct: 15, to: 'ALL_ALLIES' },
      ],
    },
  },
}
