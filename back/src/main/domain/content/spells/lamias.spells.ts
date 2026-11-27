import type { CardSpell } from './card-spell'

export const LAMIAS_SPELLS: Record<string, CardSpell> = {
  // Sssira la Chasseresse — COMMON RANGER NATURE
  'LAM-001': {
    nameFr: 'Frappe d’épines',
    nameEn: 'Thorn Strike',
    spell: {
      id: 'lam-001',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 45, hits: 3 },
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
  // Naja la Guerrière — COMMON FIGHTER FIRE
  'LAM-002': {
    nameFr: 'Coup d’étincelles',
    nameEn: 'Spark Blow',
    spell: {
      id: 'lam-002',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 205 },
        { type: 'DAMAGE', atkPct: 105, when: { if: 'TARGET_HAS_DEBUFF' } },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 15,
          durationMs: 5000,
          to: 'LOWEST_ALLY',
          when: { if: 'TARGET_HP_BELOW', pct: 30 },
        },
      ],
    },
  },
  // Sssira — COMMON BALANCED NATURE
  'LAM-003': {
    nameFr: 'Salve de mousse',
    nameEn: 'Moss Volley',
    spell: {
      id: 'lam-003',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'LINE', length: 3 },
      effects: [
        { type: 'DAMAGE', defPct: 140 },
        {
          type: 'STATUS',
          status: 'REFLECT',
          pct: 30,
          durationMs: 3000,
          to: 'SELF',
        },
        { type: 'CLEANSE', to: 'ALL_ALLIES' },
      ],
    },
  },
  // Naja — COMMON FIGHTER WATER
  'LAM-004': {
    nameFr: 'Tourbillon d’écume',
    nameEn: 'Foam Whirl',
    spell: {
      id: 'lam-004',
      cost: 100,
      startEnergy: 60,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', casterHpPct: 3, hits: 3 },
        { type: 'STATUS', status: 'FREEZE', durationMs: 1500 },
      ],
    },
  },
  // Velith — COMMON MAGE LIGHT
  'LAM-005': {
    nameFr: 'Tourbillon de clarté',
    nameEn: 'Radiance Whirl',
    spell: {
      id: 'lam-005',
      cost: 80,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 25, hits: 3 },
        { type: 'STATUS', status: 'IMMUNITY', durationMs: 2000, to: 'SELF' },
      ],
    },
  },
  // Echidna — COMMON MAGE FIRE
  'LAM-006': {
    nameFr: 'Morsure de fournaise',
    nameEn: 'Furnace Bite',
    spell: {
      id: 'lam-006',
      cost: 110,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 115 },
        { type: 'DOT', atkPct: 13, durationMs: 3000 },
      ],
    },
  },
  // Sythara — COMMON BALANCED WATER
  'LAM-007': {
    nameFr: 'Étreinte du torrent',
    nameEn: 'Torrent Embrace',
    spell: {
      id: 'lam-007',
      cost: 100,
      shape: { type: 'SELF' },
      effects: [{ type: 'HEAL', atkPct: 315 }],
    },
  },
  // Lamis — COMMON ASSASSIN EARTH
  'LAM-008': {
    nameFr: 'Plongeon de poussière',
    nameEn: 'Dust Dive',
    spell: {
      id: 'lam-008',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 75 },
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
  // Nessaia — COMMON MAGE WATER
  'LAM-009': {
    nameFr: 'Tourbillon de givre',
    nameEn: 'Frost Whirl',
    spell: {
      id: 'lam-009',
      cost: 120,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 55 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 25, durationMs: 4000 },
      ],
    },
  },
  // Ophira — COMMON TANK WATER
  'LAM-010': {
    nameFr: 'Voile d’averse',
    nameEn: 'Downpour Veil',
    spell: {
      id: 'lam-010',
      cost: 90,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'SHIELD', casterHpPct: 4, durationMs: 4000 },
        { type: 'HEAL', defPct: 40 },
      ],
    },
  },
  // Vesna — COMMON FIGHTER NATURE
  'LAM-011': {
    nameFr: 'Souffle de mousse',
    nameEn: 'Moss Breath',
    spell: {
      id: 'lam-011',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', atkPct: 85 },
        {
          type: 'DAMAGE',
          atkPct: 45,
          when: { if: 'TARGET_HP_ABOVE', pct: 70 },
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
  // Saluna — COMMON BALANCED FIRE
  'LAM-012': {
    nameFr: 'Chant de braise',
    nameEn: 'Ember Song',
    spell: {
      id: 'lam-012',
      cost: 100,
      shape: { type: 'SELF' },
      effects: [
        { type: 'HEAL', atkPct: 275 },
        { type: 'STATUS', status: 'ATK_UP', pct: 15, durationMs: 5000 },
      ],
    },
  },
  // Thessa — COMMON BALANCED WATER
  'LAM-013': {
    nameFr: 'Morsure de givre',
    nameEn: 'Frost Bite',
    spell: {
      id: 'lam-013',
      cost: 120,
      startEnergy: 40,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 165 },
        { type: 'CLEANSE', to: 'LOWEST_ALLY' },
        { type: 'DOT', casterHpPct: 3, durationMs: 4000 },
      ],
    },
  },
  // Ekiss — COMMON FIGHTER EARTH
  'LAM-014': {
    nameFr: 'Percée du séisme',
    nameEn: 'Quake Breach',
    spell: {
      id: 'lam-014',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 150 },
        { type: 'DAMAGE', atkPct: 75, when: { if: 'TARGET_HAS_DEBUFF' } },
        { type: 'DOT', casterHpPct: 2, durationMs: 5000 },
      ],
    },
  },
  // Ophira — COMMON SUPPORT EARTH
  'LAM-015': {
    nameFr: 'Chant du séisme',
    nameEn: 'Quake Song',
    spell: {
      id: 'lam-015',
      cost: 110,
      shape: { type: 'LOWEST_ALLY' },
      effects: [
        { type: 'HEAL', atkPct: 200 },
        { type: 'SHIELD', defPct: 200, durationMs: 4000 },
        { type: 'ENERGY_GIVE', pct: 20 },
      ],
    },
  },
  // Zaleth — COMMON TANK FIRE
  'LAM-016': {
    nameFr: 'Égide du foyer',
    nameEn: 'Hearth Aegis',
    spell: {
      id: 'lam-016',
      cost: 100,
      shape: { type: 'SELF' },
      effects: [
        { type: 'SHIELD', defPct: 120, durationMs: 5000 },
        { type: 'STATUS', status: 'ATK_UP', pct: 20, durationMs: 5000 },
        { type: 'STATUS', status: 'REGEN', pct: 2, durationMs: 4000 },
      ],
    },
  },
  // Meressa — COMMON MAGE WATER
  'LAM-017': {
    nameFr: 'Déferlante du torrent',
    nameEn: 'Torrent Surge',
    spell: {
      id: 'lam-017',
      cost: 90,
      shape: { type: 'CONE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 35 },
        { type: 'HEAL', maxHpPct: 4, to: 'SELF' },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Naia — UNCOMMON MAGE LIGHT
  'LAM-018': {
    nameFr: 'Vague du zénith',
    nameEn: 'Zenith Wave',
    spell: {
      id: 'lam-018',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 30, hits: 2 },
        {
          type: 'DAMAGE',
          atkPct: 30,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
        { type: 'CLEANSE', to: 'SELF' },
      ],
    },
  },
  // Vipra — UNCOMMON MAGE EARTH
  'LAM-019': {
    nameFr: 'Déferlante de fer',
    nameEn: 'Iron Surge',
    spell: {
      id: 'lam-019',
      cost: 90,
      shape: { type: 'ALL_ENEMIES' },
      effects: [
        { type: 'DAMAGE', atkPct: 35 },
        {
          type: 'STATUS',
          status: 'DEF_UP',
          pct: 20,
          durationMs: 5000,
          to: 'LOWEST_ALLY',
        },
      ],
    },
  },
  // Morgath — UNCOMMON FIGHTER WATER
  'LAM-020': {
    nameFr: 'Morsure d’écume',
    nameEn: 'Foam Bite',
    spell: {
      id: 'lam-020',
      cost: 90,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 15 },
        { type: 'HEAL', atkPct: 150, to: 'SELF' },
      ],
    },
  },
  // Sssira — UNCOMMON ASSASSIN WATER
  'LAM-021': {
    nameFr: 'Plongeon de grêle',
    nameEn: 'Hail Dive',
    spell: {
      id: 'lam-021',
      cost: 120,
      startEnergy: 50,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 30, hits: 2 },
        { type: 'STATUS', status: 'FREEZE', durationMs: 2000 },
      ],
    },
  },
  // Naja — UNCOMMON MAGE NATURE
  'LAM-022': {
    nameFr: 'Vague d’épines',
    nameEn: 'Thorn Wave',
    spell: {
      id: 'lam-022',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 65 },
        { type: 'DOT', casterHpPct: 3, durationMs: 5000 },
        { type: 'PULL', cells: 2 },
      ],
    },
  },
  // Velith — UNCOMMON TANK EARTH
  'LAM-023': {
    nameFr: 'Lame de poussière',
    nameEn: 'Dust Blade',
    spell: {
      id: 'lam-023',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', casterHpPct: 4 },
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
  // Sythra — UNCOMMON ASSASSIN EARTH
  'LAM-024': {
    nameFr: 'Morsure de granit',
    nameEn: 'Granite Bite',
    spell: {
      id: 'lam-024',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 115 },
        {
          type: 'STATUS',
          status: 'STUN',
          durationMs: 1500,
          when: { if: 'CASTER_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Velith la Prêtresse — RARE TANK WATER
  'LAM-025': {
    nameFr: 'Bastion de givre',
    nameEn: 'Frost Bastion',
    spell: {
      id: 'lam-025',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'SELF' },
      effects: [
        { type: 'SHIELD', maxHpPct: 7, durationMs: 4000 },
        { type: 'HEAL', maxHpPct: 7 },
      ],
    },
  },
  // Sythara l'Assassine — RARE ASSASSIN FIRE
  'LAM-026': {
    nameFr: 'Bond de fournaise',
    nameEn: 'Furnace Leap',
    spell: {
      id: 'lam-026',
      cost: 100,
      startEnergy: 40,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 135 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 15,
          durationMs: 5000,
          to: 'SELF',
        },
      ],
    },
  },
  // Nessaia la Mystique — RARE MAGE EARTH
  'LAM-027': {
    nameFr: 'Onde de granit',
    nameEn: 'Granite Pulse',
    spell: {
      id: 'lam-027',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 75 },
        {
          type: 'STATUS',
          status: 'MARK',
          pct: 20,
          durationMs: 4000,
          when: { if: 'CASTER_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Echidna — RARE FIGHTER NATURE
  'LAM-028': {
    nameFr: 'Vague de sève',
    nameEn: 'Sap Wave',
    spell: {
      id: 'lam-028',
      cost: 110,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'DAMAGE', casterHpPct: 19 },
        {
          type: 'STATUS',
          status: 'SPD_UP',
          pct: 15,
          durationMs: 4000,
          to: 'LOWEST_ALLY',
        },
      ],
    },
  },
  // Sythara — RARE ASSASSIN WATER
  'LAM-029': {
    nameFr: 'Morsure des marées',
    nameEn: 'Tide Bite',
    spell: {
      id: 'lam-029',
      cost: 110,
      startEnergy: 50,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 45 },
        { type: 'DAMAGE_MAX_HP', pct: 6 },
        { type: 'STATUS', status: 'FREEZE', durationMs: 2000 },
      ],
    },
  },
  // Nyxara la Vénéneuse — RARE SUPPORT DARK
  'LAM-030': {
    nameFr: 'Source de pénombre',
    nameEn: 'Gloom Spring',
    spell: {
      id: 'lam-030',
      cost: 110,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'HEAL', maxHpPct: 13 },
        { type: 'STATUS', status: 'REGEN', pct: 2, durationMs: 3000 },
        { type: 'STATUS', status: 'ATK_UP', pct: 15, durationMs: 5000 },
      ],
    },
  },
  // Ophira la Charmeuse — EPIC FIGHTER WATER
  'LAM-031': {
    nameFr: 'Regard d’Ophira',
    nameEn: 'Ophira’s Gaze',
    spell: {
      id: 'lam-031',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'PULL', cells: 2 },
        { type: 'DAMAGE', atkPct: 130 },
        { type: 'STATUS', status: 'SILENCE', durationMs: 2500 },
      ],
    },
  },
  // Vipra la Gardienne — EPIC TANK EARTH
  'LAM-032': {
    nameFr: 'Anneaux de Vipra',
    nameEn: 'Vipra’s Coils',
    spell: {
      id: 'lam-032',
      cost: 120,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'STATUS', status: 'TAUNT', durationMs: 2000 },
        {
          type: 'STATUS',
          status: 'STUN',
          durationMs: 1000,
          when: { if: 'CASTER_HP_BELOW', pct: 50 },
        },
        { type: 'SHIELD', defPct: 65, durationMs: 4000, to: 'SELF' },
      ],
    },
  },
  // Lamis — EPIC FIGHTER FIRE
  'LAM-033': {
    nameFr: 'Étreinte de Lamis',
    nameEn: 'Lamis’s Embrace',
    spell: {
      id: 'lam-033',
      cost: 100,
      startEnergy: 50,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'PULL', cells: 1 },
        { type: 'DAMAGE', atkPct: 90, hits: 2 },
        { type: 'DOT', atkPct: 25, durationMs: 3000 },
      ],
    },
  },
  // Reine Echidna — LEGENDARY FIGHTER WATER
  'LAM-034': {
    nameFr: 'Mère des monstres',
    nameEn: 'Mother of Monsters',
    spell: {
      id: 'lam-034',
      cost: 120,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'PULL', cells: 1 },
        { type: 'DAMAGE', atkPct: 85 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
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
}
