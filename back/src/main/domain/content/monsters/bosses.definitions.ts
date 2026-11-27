import type { Spell } from '../../combat/grid/spell'
import type { TowerElement } from '../../tower/tower-slots'

/**
 * Le corps d'un boss : multiplicateurs appliqués aux stats d'une carte rare
 * Équilibrée, vitesse et portée en valeur.
 */
export type BossProfile = {
  hp: number
  atk: number
  def: number
  spd: number
  range: number
}

/** Un totem : `hpShare` est sa part des PV du boss. */
export type Totem = {
  nameFr: string
  nameEn: string
  hpShare: number
  energyPerSec: number
  spell: Spell
}

export type Boss = {
  nameFr: string
  nameEn: string
  spellNameFr: string
  spellNameEn: string
  profile: BossProfile
  spell: Spell
  /**
   * Deux totems différents : le moteur ne cumule ni un même statut ni deux
   * dons d'énergie, deux totems jumeaux n'en vaudraient qu'un. Absents pour
   * un boss qui se bat seul (raid).
   */
  totems?: [Totem, Totem]
}

const totem = (
  id: string,
  nameFr: string,
  nameEn: string,
  effects: Spell['effects'],
  over: Partial<Totem> = {},
): Totem => ({
  nameFr,
  nameEn,
  hpShare: 0.2,
  energyPerSec: 20,
  spell: {
    id: `totem-${id}`,
    cost: 100,
    shape: { type: 'ALLY_BOSS' },
    effects,
  },
  ...over,
})

/**
 * Les boss de fin de chapitre, par numéro d'illustration. Chacun a une
 * mécanique lisible, qui punit un type d'équipe et qu'un autre contre.
 */
export const CAMPAIGN_BOSSES: Record<number, Boss> = {
  // Le Cuirassé : une muraille. Punit les équipes à petits coups ; se contre
  // par la pénétration d'armure, les dégâts en % des PV et les dégâts durables.
  1: {
    nameFr: 'Le Cuirassé',
    nameEn: 'The Ironclad',
    spellNameFr: 'Mur d’acier',
    spellNameEn: 'Wall of Steel',
    profile: { hp: 4, atk: 0.8, def: 3, spd: 90, range: 1 },
    spell: {
      id: 'boss-ironclad',
      cost: 100,
      shape: { type: 'SELF' },
      effects: [
        { type: 'SHIELD', defPct: 200, durationMs: 4000 },
        { type: 'STATUS', status: 'REFLECT', pct: 20, durationMs: 4000 },
      ],
    },
    totems: [
      totem('iron', 'Totem de fer', 'Iron Totem', [
        { type: 'STATUS', status: 'DEF_UP', pct: 20, durationMs: 4000 },
      ]),
      totem('sap', 'Totem de sève', 'Sap Totem', [
        { type: 'HEAL', maxHpPct: 2 },
      ]),
    ],
  },
  // L'Empoisonneur : empoisonne tout le monde, puis frappe plus fort ceux qui
  // portent son poison. Punit une équipe sans nettoyage ni soin.
  2: {
    nameFr: 'L’Empoisonneur',
    nameEn: 'The Venomlord',
    spellNameFr: 'Miasme',
    spellNameEn: 'Miasma',
    profile: { hp: 3.5, atk: 1, def: 1, spd: 100, range: 3 },
    spell: {
      id: 'boss-venomlord',
      cost: 100,
      shape: { type: 'ALL_ENEMIES' },
      effects: [
        {
          type: 'DAMAGE',
          atkPct: 100,
          when: { if: 'TARGET_HAS', status: 'DOT' },
        },
        { type: 'DOT', atkPct: 25, durationMs: 8000 },
      ],
    },
    totems: [
      totem('bile', 'Totem de fiel', 'Bile Totem', [
        { type: 'STATUS', status: 'ATK_UP', pct: 20, durationMs: 4000 },
      ]),
      totem('mist', 'Totem de brume', 'Mist Totem', [
        { type: 'ENERGY_GIVE', pct: 20 },
      ]),
    ],
  },
  // Le Frénétique : frappe sans arrêt, chaque coup pèse peu. Punit les cartes
  // fragiles en première ligne ; se contre par la défense et le renvoi.
  3: {
    nameFr: 'Le Frénétique',
    nameEn: 'The Frenzied',
    spellNameFr: 'Déchaînement',
    spellNameEn: 'Rampage',
    profile: { hp: 3, atk: 0.7, def: 0.9, spd: 150, range: 1 },
    spell: {
      id: 'boss-frenzied',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 60, hits: 4 },
        {
          type: 'STATUS',
          status: 'SPD_UP',
          pct: 20,
          durationMs: 3000,
          to: 'SELF',
        },
      ],
    },
    totems: [
      totem('rage', 'Totem de rage', 'Rage Totem', [
        { type: 'STATUS', status: 'ATK_UP', pct: 20, durationMs: 4000 },
      ]),
      totem('blood', 'Totem de sang', 'Blood Totem', [
        { type: 'STATUS', status: 'REGEN', pct: 2, durationMs: 4000 },
      ]),
    ],
  },
  // Le Colosse : lent, frappe tout ce qui l'entoure. Punit une équipe groupée
  // au contact ; se contre en l'attaquant de loin.
  4: {
    nameFr: 'Le Colosse',
    nameEn: 'The Colossus',
    spellNameFr: 'Onde de choc',
    spellNameEn: 'Shockwave',
    profile: { hp: 5, atk: 1.6, def: 1.2, spd: 70, range: 2 },
    spell: {
      id: 'boss-colossus',
      cost: 100,
      shape: { type: 'RING', radius: 2 },
      effects: [
        { type: 'DAMAGE', atkPct: 150 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
      ],
    },
    totems: [
      totem('stone', 'Totem de pierre', 'Stone Totem', [
        { type: 'STATUS', status: 'DEF_UP', pct: 30, durationMs: 4000 },
      ]),
      totem('thunder', 'Totem du tonnerre', 'Thunder Totem', [
        { type: 'STATUS', status: 'ATK_UP', pct: 20, durationMs: 4000 },
      ]),
    ],
  },
  // L'Immortel : se soigne sans cesse. Punit une équipe qui tape peu ; se
  // contre par l'anti-soin et les gros coups.
  5: {
    nameFr: 'L’Immortel',
    nameEn: 'The Everliving',
    spellNameFr: 'Chair renaissante',
    spellNameEn: 'Mending Flesh',
    profile: { hp: 4.5, atk: 0.9, def: 1, spd: 95, range: 1 },
    spell: {
      id: 'boss-everliving',
      cost: 100,
      shape: { type: 'SELF' },
      effects: [
        { type: 'HEAL', casterHpPct: 12 },
        { type: 'STATUS', status: 'REGEN', pct: 3, durationMs: 5000 },
      ],
    },
    totems: [
      totem('life', 'Totem de vie', 'Life Totem', [
        { type: 'SHIELD', maxHpPct: 4, durationMs: 4000 },
      ]),
      totem('bark', 'Totem d’écorce', 'Bark Totem', [
        { type: 'STATUS', status: 'DEF_UP', pct: 25, durationMs: 4000 },
      ]),
    ],
  },
  // L'Épineux : provoque et rend les coups. Punit les cartes qui frappent
  // vite et souvent ; se contre par les dégâts durables et les bombes.
  6: {
    nameFr: 'L’Épineux',
    nameEn: 'The Thornback',
    spellNameFr: 'Carapace de ronces',
    spellNameEn: 'Bramble Shell',
    profile: { hp: 4, atk: 0.9, def: 1.5, spd: 85, range: 1 },
    spell: {
      id: 'boss-thornback',
      cost: 100,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'STATUS', status: 'TAUNT', durationMs: 2000 },
        {
          type: 'STATUS',
          status: 'REFLECT',
          pct: 30,
          durationMs: 4000,
          to: 'SELF',
        },
        { type: 'STATUS', status: 'COUNTER', durationMs: 4000, to: 'SELF' },
      ],
    },
    totems: [
      totem('thorn', 'Totem d’épines', 'Thorn Totem', [
        { type: 'STATUS', status: 'DEF_UP', pct: 25, durationMs: 4000 },
      ]),
      totem('root', 'Totem de racines', 'Root Totem', [
        { type: 'HEAL', maxHpPct: 2 },
      ]),
    ],
  },
  // Le Traqueur : bondit sur la carte la plus éloignée et la marque. Punit
  // une ligne arrière fragile ; se contre en la protégeant ou en l'étourdissant.
  7: {
    nameFr: 'Le Traqueur',
    nameEn: 'The Stalker',
    spellNameFr: 'Proie désignée',
    spellNameEn: 'Marked Prey',
    profile: { hp: 3, atk: 1.3, def: 0.8, spd: 120, range: 1 },
    spell: {
      id: 'boss-stalker',
      cost: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 180 },
        { type: 'STATUS', status: 'MARK', pct: 30, durationMs: 4000 },
      ],
    },
    totems: [
      totem('hunt', 'Totem de chasse', 'Hunt Totem', [
        { type: 'STATUS', status: 'ATK_UP', pct: 20, durationMs: 4000 },
      ]),
      totem('wind', 'Totem du vent', 'Wind Totem', [
        { type: 'STATUS', status: 'SPD_UP', pct: 15, durationMs: 4000 },
      ]),
    ],
  },
  // Le Bourreau : achève la carte la plus blessée. Punit une équipe sans
  // soin ; se contre par les boucliers et le soin d'équipe.
  8: {
    nameFr: 'Le Bourreau',
    nameEn: 'The Executioner',
    spellNameFr: 'Sentence',
    spellNameEn: 'Verdict',
    profile: { hp: 3.5, atk: 1.2, def: 1, spd: 95, range: 1 },
    spell: {
      id: 'boss-executioner',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 130 },
        { type: 'EXECUTE', belowPct: 20 },
      ],
    },
    totems: [
      totem('block', 'Totem du billot', 'Block Totem', [
        { type: 'STATUS', status: 'ATK_UP', pct: 20, durationMs: 4000 },
      ]),
      totem('gallows', 'Totem de la potence', 'Gallows Totem', [
        { type: 'ENERGY_GIVE', pct: 15 },
      ]),
    ],
  },
  // L'Artificier : pose des bombes à retardement. Punit les cartes serrées ;
  // se contre en espaçant l'équipe et en le tuant vite.
  9: {
    nameFr: 'L’Artificier',
    nameEn: 'The Bombardier',
    spellNameFr: 'Mèche courte',
    spellNameEn: 'Short Fuse',
    profile: { hp: 3, atk: 1.1, def: 0.9, spd: 100, range: 4 },
    spell: {
      id: 'boss-bombardier',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [{ type: 'BOMB', atkPct: 250, delayMs: 2000 }],
    },
    totems: [
      totem('powder', 'Totem de poudre', 'Powder Totem', [
        { type: 'ENERGY_GIVE', pct: 20 },
      ]),
      totem('fuse', 'Totem de la mèche', 'Fuse Totem', [
        { type: 'STATUS', status: 'SPD_UP', pct: 15, durationMs: 4000 },
      ]),
    ],
  },
  // L'Invocateur : garde toujours un serviteur debout, relevé à chaque
  // lancement. Punit une équipe qui s'acharne sur le serviteur ; se contre
  // en visant l'Invocateur, son serviteur tombe avec lui.
  14: {
    nameFr: 'L’Invocateur',
    nameEn: 'The Summoner',
    spellNameFr: 'Serviteur relevé',
    spellNameEn: 'Risen Thrall',
    profile: { hp: 3.5, atk: 0.9, def: 1, spd: 95, range: 3 },
    spell: {
      id: 'boss-summoner',
      cost: 100,
      shape: { type: 'SELF' },
      effects: [
        {
          type: 'SUMMON',
          summon: { hpPct: 30, atkPct: 70, range: 1, mobile: true },
        },
      ],
    },
    totems: [
      totem('bone', 'Totem d’os', 'Bone Totem', [
        { type: 'SHIELD', maxHpPct: 4, durationMs: 4000 },
      ]),
      totem('crypt', 'Totem de la crypte', 'Crypt Totem', [
        { type: 'ENERGY_GIVE', pct: 15 },
      ]),
    ],
  },
  // Le Siphon : vide les jauges. Punit une équipe qui vit de ses sorts ; se
  // contre par les attaques de base et le don d'énergie.
  15: {
    nameFr: 'Le Siphon',
    nameEn: 'The Leech',
    spellNameFr: 'Grand vide',
    spellNameEn: 'Great Hollow',
    profile: { hp: 3.5, atk: 1, def: 1, spd: 100, range: 3 },
    spell: {
      id: 'boss-leech',
      cost: 100,
      shape: { type: 'ALL_ENEMIES' },
      effects: [
        { type: 'DAMAGE', atkPct: 60 },
        { type: 'ENERGY_DRAIN', pct: 20 },
      ],
    },
    totems: [
      totem('void', 'Totem du vide', 'Void Totem', [
        { type: 'STATUS', status: 'DEF_UP', pct: 20, durationMs: 4000 },
      ]),
      totem('abyss', 'Totem de l’abîme', 'Abyss Totem', [
        { type: 'ENERGY_GIVE', pct: 10 },
      ]),
    ],
  },
  // Le Givreur : gèle un pan de l'équipe. Punit une équipe alignée ; se
  // contre par l'immunité et le nettoyage.
  16: {
    nameFr: 'Le Givreur',
    nameEn: 'The Frostbinder',
    spellNameFr: 'Hiver soudain',
    spellNameEn: 'Sudden Winter',
    profile: { hp: 4, atk: 1, def: 1.2, spd: 90, range: 3 },
    spell: {
      id: 'boss-frostbinder',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 90 },
        { type: 'STATUS', status: 'FREEZE', durationMs: 1500 },
      ],
    },
    totems: [
      totem('ice', 'Totem de glace', 'Ice Totem', [
        { type: 'SHIELD', maxHpPct: 4, durationMs: 4000 },
      ]),
      totem('frost', 'Totem de givre', 'Frost Totem', [
        { type: 'STATUS', status: 'DEF_UP', pct: 15, durationMs: 4000 },
      ]),
    ],
  },
  // Le Briseur : fend l'armure de la première ligne. Punit une équipe qui
  // repose sur son Tank ; se contre par les boucliers et le nettoyage.
  17: {
    nameFr: 'Le Briseur',
    nameEn: 'The Sunderer',
    spellNameFr: 'Fendoir',
    spellNameEn: 'Cleaver',
    profile: { hp: 3.5, atk: 1.2, def: 1, spd: 100, range: 1 },
    spell: {
      id: 'boss-sunderer',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 120 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 40, durationMs: 4000 },
      ],
    },
    totems: [
      totem('rift', 'Totem de la faille', 'Rift Totem', [
        { type: 'STATUS', status: 'ATK_UP', pct: 25, durationMs: 4000 },
      ]),
      totem('anvil', 'Totem de l’enclume', 'Anvil Totem', [
        { type: 'STATUS', status: 'SPD_UP', pct: 15, durationMs: 4000 },
      ]),
    ],
  },
  // L'Usurpateur : vole les bonus de sa cible. Punit une équipe qui se
  // renforce ; se contre en misant sur les stats brutes.
  18: {
    nameFr: 'L’Usurpateur',
    nameEn: 'The Usurper',
    spellNameFr: 'Main basse',
    spellNameEn: 'Sticky Fingers',
    profile: { hp: 3.5, atk: 1, def: 1, spd: 105, range: 2 },
    spell: {
      id: 'boss-usurper',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [{ type: 'STEAL_BUFFS' }, { type: 'DAMAGE', atkPct: 140 }],
    },
    totems: [
      totem('crown', 'Totem de la couronne', 'Crown Totem', [
        { type: 'STATUS', status: 'SPD_UP', pct: 20, durationMs: 4000 },
      ]),
      totem('scepter', 'Totem du sceptre', 'Scepter Totem', [
        { type: 'STATUS', status: 'ATK_UP', pct: 20, durationMs: 4000 },
      ]),
    ],
  },
  // L'Inébranlable : refuse de tomber, et cogne plus fort au bord de la mort.
  // Punit une équipe qui mise tout sur une rafale ; se contre par l'endurance.
  19: {
    nameFr: 'L’Inébranlable',
    nameEn: 'The Unyielding',
    spellNameFr: 'Dernier rempart',
    spellNameEn: 'Last Bastion',
    profile: { hp: 4, atk: 1, def: 1.3, spd: 90, range: 1 },
    spell: {
      id: 'boss-unyielding',
      cost: 100,
      shape: { type: 'SELF' },
      effects: [
        { type: 'STATUS', status: 'ENDURE', durationMs: 3000 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 40,
          durationMs: 4000,
          when: { if: 'CASTER_HP_BELOW', pct: 50 },
        },
      ],
    },
    totems: [
      totem('oath', 'Totem du serment', 'Oath Totem', [
        { type: 'HEAL', maxHpPct: 2 },
      ]),
      totem('rampart', 'Totem du rempart', 'Rampart Totem', [
        { type: 'STATUS', status: 'DEF_UP', pct: 20, durationMs: 4000 },
      ]),
    ],
  },
}

/** Les boss de raid : seuls, sans totem, faits pour encaisser longtemps. */
export const RAID_BOSSES: Record<TowerElement, Boss> = {
  FIRE: {
    nameFr: 'Ignis, le Brasier',
    nameEn: 'Ignis, the Blaze',
    spellNameFr: 'Fournaise',
    spellNameEn: 'Furnace',
    profile: { hp: 6, atk: 1.2, def: 1.2, spd: 100, range: 2 },
    spell: {
      id: 'raid-ignis',
      cost: 100,
      shape: { type: 'RING', radius: 2 },
      effects: [
        { type: 'DAMAGE', atkPct: 110 },
        { type: 'DOT', atkPct: 40, durationMs: 4000 },
      ],
    },
  },
  WATER: {
    nameFr: 'Nérée, la Marée',
    nameEn: 'Nereus, the Tide',
    spellNameFr: 'Raz-de-marée',
    spellNameEn: 'Tidal Wave',
    profile: { hp: 6, atk: 1.1, def: 1.3, spd: 95, range: 3 },
    spell: {
      id: 'raid-nereus',
      cost: 100,
      shape: { type: 'ALL_ENEMIES' },
      effects: [
        { type: 'DAMAGE', atkPct: 80 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 3000 },
      ],
    },
  },
  NATURE: {
    nameFr: 'Sylva, la Ronce',
    nameEn: 'Sylva, the Bramble',
    spellNameFr: 'Fouet de ronces',
    spellNameEn: 'Bramble Lash',
    profile: { hp: 6, atk: 1.2, def: 1.1, spd: 105, range: 3 },
    spell: {
      id: 'raid-sylva',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DAMAGE', atkPct: 120 },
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
  EARTH: {
    nameFr: 'Gorm, le Roc',
    nameEn: 'Gorm, the Rock',
    spellNameFr: 'Éboulement',
    spellNameEn: 'Rockslide',
    profile: { hp: 6, atk: 1.1, def: 2, spd: 85, range: 1 },
    spell: {
      id: 'raid-gorm',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', defPct: 150 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
      ],
    },
  },
}
