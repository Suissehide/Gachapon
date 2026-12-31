import type { CardSpell } from './card-spell'

export const DEMONS_SPELLS: Record<string, CardSpell> = {
  // Démon Soldat — COMMON FIGHTER WATER
  'DEM-001': {
    nameFr: 'Frappe des abysses',
    nameEn: 'Abyss Strike',
    spell: {
      id: 'dem-001',
      cost: 120,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 285 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 15, durationMs: 3000 },
      ],
    },
  },
  // Liraen la Sombre — COMMON BALANCED WATER
  'DEM-002': {
    nameFr: 'Coup des marées',
    nameEn: 'Tide Blow',
    spell: {
      id: 'dem-002',
      cost: 110,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 290 },
        { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Azrael — COMMON TANK FIRE
  'DEM-003': {
    nameFr: 'Nuée de fournaise',
    nameEn: 'Furnace Swarm',
    spell: {
      id: 'dem-003',
      cost: 100,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 55 },
        { type: 'STATUS', status: 'COUNTER', durationMs: 4000, to: 'SELF' },
      ],
    },
  },
  // Lilim — COMMON FIGHTER EARTH
  'DEM-004': {
    nameFr: 'Nuée du séisme',
    nameEn: 'Quake Swarm',
    spell: {
      id: 'dem-004',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 40, hits: 3 },
        { type: 'SHIELD', defPct: 65, durationMs: 3000, to: 'SELF' },
      ],
    },
  },
  // Vorth — COMMON FIGHTER NATURE
  'DEM-005': {
    nameFr: 'Nuée de sève',
    nameEn: 'Sap Swarm',
    spell: {
      id: 'dem-005',
      cost: 110,
      startEnergy: 40,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', defPct: 210 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 2,
          durationMs: 4000,
          to: 'SELF',
          when: { if: 'CASTER_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Naamah — COMMON RANGER EARTH
  'DEM-006': {
    nameFr: 'Souffle d’ardoise',
    nameEn: 'Slate Breath',
    spell: {
      id: 'dem-006',
      cost: 100,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 105 },
        { type: 'SHIELD', atkPct: 105, durationMs: 3000, to: 'LOWEST_ALLY' },
      ],
    },
  },
  // Belphor — COMMON MAGE WATER
  'DEM-007': {
    nameFr: 'Vague de givre',
    nameEn: 'Frost Wave',
    spell: {
      id: 'dem-007',
      cost: 100,
      shape: { type: 'CONE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 45 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 25, durationMs: 3000 },
      ],
    },
  },
  // Ronove — COMMON TANK NATURE
  'DEM-008': {
    nameFr: 'Chant d’épines',
    nameEn: 'Thorn Song',
    spell: {
      id: 'dem-008',
      cost: 100,
      shape: { type: 'SELF' },
      effects: [
        { type: 'HEAL', defPct: 145 },
        { type: 'STATUS', status: 'REGEN', pct: 2, durationMs: 3000 },
      ],
    },
  },
  // Malphas — COMMON BALANCED FIRE
  'DEM-009': {
    nameFr: 'Percée de braise',
    nameEn: 'Ember Breach',
    spell: {
      id: 'dem-009',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 90, hits: 2 },
        { type: 'DOT', atkPct: 25, durationMs: 4000 },
      ],
    },
  },
  // Verin — COMMON BALANCED FIRE
  'DEM-010': {
    nameFr: 'Salve de fournaise',
    nameEn: 'Furnace Volley',
    spell: {
      id: 'dem-010',
      cost: 100,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 115 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 30,
          durationMs: 4000,
          to: 'SELF',
        },
        { type: 'DAMAGE_MAX_HP', pct: 4 },
      ],
    },
  },
  // Astaroth — COMMON BALANCED LIGHT
  'DEM-011': {
    nameFr: 'Morsure du zénith',
    nameEn: 'Zenith Bite',
    spell: {
      id: 'dem-011',
      cost: 80,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 155 },
        { type: 'STATUS', status: 'COUNTER', durationMs: 4000, to: 'SELF' },
      ],
    },
  },
  // Zagan — COMMON MAGE FIRE
  'DEM-012': {
    nameFr: 'Souffle de fournaise',
    nameEn: 'Furnace Breath',
    spell: {
      id: 'dem-012',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 40 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 30, durationMs: 3000 },
        { type: 'STATUS', status: 'COUNTER', durationMs: 3000, to: 'SELF' },
      ],
    },
  },
  // Eligor — COMMON TANK EARTH
  'DEM-013': {
    nameFr: 'Voile de roche',
    nameEn: 'Rock Veil',
    spell: {
      id: 'dem-013',
      cost: 110,
      startEnergy: 40,
      shape: { type: 'SELF' },
      effects: [
        { type: 'SHIELD', defPct: 140, durationMs: 4000 },
        { type: 'STATUS', status: 'ATK_UP', pct: 20, durationMs: 4000 },
      ],
    },
  },
  // Seere — COMMON FIGHTER WATER
  'DEM-014': {
    nameFr: 'Vague d’écume',
    nameEn: 'Foam Wave',
    spell: {
      id: 'dem-014',
      cost: 90,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 10 },
        { type: 'HEAL', atkPct: 100, to: 'SELF' },
      ],
    },
  },
  // Furcas — UNCOMMON FIGHTER EARTH
  'DEM-015': {
    nameFr: 'Rempart de poussière',
    nameEn: 'Dust Rampart',
    spell: {
      id: 'dem-015',
      cost: 120,
      shape: { type: 'SELF' },
      effects: [
        { type: 'SHIELD', atkPct: 360, durationMs: 3000 },
        { type: 'STATUS', status: 'DEF_UP', pct: 40, durationMs: 5000 },
      ],
    },
  },
  // Gremory — UNCOMMON RANGER EARTH
  'DEM-016': {
    nameFr: 'Lame d’ardoise',
    nameEn: 'Slate Blade',
    spell: {
      id: 'dem-016',
      cost: 80,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 90 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
        { type: 'DAMAGE_MAX_HP', pct: 8 },
      ],
    },
  },
  // Vual — UNCOMMON MAGE FIRE
  'DEM-017': {
    nameFr: 'Nuée du brasier',
    nameEn: 'Blaze Swarm',
    spell: {
      id: 'dem-017',
      cost: 90,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 70 },
        {
          type: 'STATUS',
          status: 'DEF_DOWN',
          pct: 20,
          durationMs: 4000,
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
        },
      ],
    },
  },
  // Azroth — UNCOMMON TANK WATER
  'DEM-018': {
    nameFr: 'Écorce du torrent',
    nameEn: 'Torrent Bark',
    spell: {
      id: 'dem-018',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'SELF' },
      effects: [
        { type: 'SHIELD', defPct: 70, durationMs: 4000 },
        { type: 'HEAL', defPct: 70 },
      ],
    },
  },
  // Nyxira — UNCOMMON BALANCED FIRE
  'DEM-019': {
    nameFr: 'Salve de braise',
    nameEn: 'Ember Volley',
    spell: {
      id: 'dem-019',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 140 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 20,
          durationMs: 3000,
          to: 'SELF',
          when: { if: 'ALLY_DEAD' },
        },
      ],
    },
  },
  // Vorlok — UNCOMMON FIGHTER FIRE
  'DEM-020': {
    nameFr: 'Tempête de lave',
    nameEn: 'Lava Storm',
    spell: {
      id: 'dem-020',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 75 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 40, durationMs: 4000 },
      ],
    },
  },
  // Belial l'Ailé — RARE BALANCED FIRE
  'DEM-021': {
    nameFr: 'Estoc de suie',
    nameEn: 'Soot Thrust',
    spell: {
      id: 'dem-021',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 260 },
        {
          type: 'DOT',
          atkPct: 30,
          durationMs: 4000,
          when: { if: 'ALLY_DEAD' },
        },
      ],
    },
  },
  // Morgath la Sorcière — RARE MAGE NATURE
  'DEM-022': {
    nameFr: 'Souffle de venin',
    nameEn: 'Venom Breath',
    spell: {
      id: 'dem-022',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 35 },
        { type: 'DOT', casterHpPct: 3, durationMs: 4000 },
        { type: 'HEAL', atkPct: 35, to: 'SELF' },
      ],
    },
  },
  // Naberis la Prêtresse — RARE MAGE DARK
  'DEM-023': {
    nameFr: 'Tempête du crépuscule',
    nameEn: 'Dusk Storm',
    spell: {
      id: 'dem-023',
      cost: 90,
      shape: { type: 'CONE', length: 4 },
      effects: [{ type: 'DAMAGE', atkPct: 50 }, { type: 'DISPEL' }],
    },
  },
  // Naariel — RARE BALANCED FIRE
  'DEM-024': {
    nameFr: 'Griffe du brasier',
    nameEn: 'Blaze Claw',
    spell: {
      id: 'dem-024',
      cost: 90,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 165 },
        {
          type: 'DAMAGE',
          atkPct: 80,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
        {
          type: 'DAMAGE_MAX_HP',
          pct: 4,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Belzor — RARE MAGE FIRE
  'DEM-025': {
    nameFr: 'Vague du foyer',
    nameEn: 'Hearth Wave',
    spell: {
      id: 'dem-025',
      cost: 100,
      shape: { type: 'ALL_ENEMIES' },
      effects: [
        { type: 'DAMAGE', atkPct: 40 },
        { type: 'HEAL', maxHpPct: 4, to: 'SELF' },
      ],
    },
  },
  // Azael le Grimorien — RARE MAGE LIGHT
  'DEM-026': {
    nameFr: 'Souffle d’étoile',
    nameEn: 'Star Breath',
    spell: {
      id: 'dem-026',
      cost: 90,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 90 },
        {
          type: 'STATUS',
          status: 'SPD_UP',
          pct: 20,
          durationMs: 3000,
          to: 'ALL_ALLIES',
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Chevalier Infernal — EPIC TANK FIRE
  'DEM-027': {
    nameFr: 'Pacte de braise',
    nameEn: 'Ember Pact',
    spell: {
      id: 'dem-027',
      cost: 120,
      startEnergy: 120,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', defPct: 40 },
        { type: 'STATUS', status: 'TAUNT', durationMs: 2000 },
        {
          type: 'STATUS',
          status: 'REFLECT',
          pct: 30,
          durationMs: 3000,
          to: 'SELF',
        },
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
  // Azazel le Warlock — EPIC BALANCED EARTH
  'DEM-028': {
    nameFr: 'Malédiction d’Azazel',
    nameEn: 'Azazel’s Curse',
    spell: {
      id: 'dem-028',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE_MAX_HP', pct: 8 },
        { type: 'DAMAGE', atkPct: 195 },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 50, durationMs: 4000 },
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
  // Xaphan — EPIC TANK FIRE
  'DEM-029': {
    nameFr: 'Fournaise vivante',
    nameEn: 'Living Furnace',
    spell: {
      id: 'dem-029',
      cost: 110,
      startEnergy: 110,
      shape: { type: 'SELF' },
      effects: [
        { type: 'SHIELD', casterHpPct: 6, durationMs: 4000 },
        { type: 'STATUS', status: 'COUNTER', durationMs: 4000 },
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
  // Morrigane la Faucheuse — EPIC FIGHTER DARK
  'DEM-030': {
    nameFr: 'Fauchaison',
    nameEn: 'Reaping',
    spell: {
      id: 'dem-030',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 100 },
        {
          type: 'DAMAGE',
          atkPct: 65,
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
        { type: 'HEAL', atkPct: 50, to: 'SELF' },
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
  // Baphor, Seigneur Démon — LEGENDARY TANK FIRE
  'DEM-031': {
    nameFr: 'Tribut du seigneur',
    nameEn: 'Lord’s Tribute',
    spell: {
      id: 'dem-031',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'ALL_ENEMIES' },
      effects: [
        { type: 'STATUS', status: 'ATK_DOWN', pct: 20, durationMs: 6000 },
        { type: 'ENERGY_DRAIN', pct: 20 },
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
  // Lilith la Reine Démone — LEGENDARY FIGHTER FIRE
  'DEM-032': {
    nameFr: 'Baiser de Lilith',
    nameEn: 'Lilith’s Kiss',
    spell: {
      id: 'dem-032',
      cost: 100,
      startEnergy: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'STEAL_BUFFS' },
        { type: 'STATUS', status: 'STUN', durationMs: 2000 },
        { type: 'STATUS', status: 'MARK', pct: 40, durationMs: 6000 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 25,
          durationMs: 6000,
          to: 'ALL_ALLIES',
        },
      ],
    },
  },
}
