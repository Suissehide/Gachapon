import type { Spell } from '../../combat/grid/spell'
import { ANGELS_SPELLS } from './angels.spells'
import type { CardSpell } from './card-spell'
import { CENTAURS_SPELLS } from './centaurs.spells'
import { DEMONS_SPELLS } from './demons.spells'
import { DRAENEI_SPELLS } from './draenei.spells'
import { DRAGONS_SPELLS } from './dragons.spells'
import { DRYADS_SPELLS } from './dryads.spells'
import { DWARFS_SPELLS } from './dwarfs.spells'
import { ELVES_SPELLS } from './elves.spells'
import { FAIRIES_SPELLS } from './fairies.spells'
import { GOBLINS_SPELLS } from './goblins.spells'
import { HUMANS_SPELLS } from './humans.spells'
import { KITSUNES_SPELLS } from './kitsunes.spells'
import { LAMIAS_SPELLS } from './lamias.spells'
import { MERMAIDS_SPELLS } from './mermaids.spells'
import { ORCS_SPELLS } from './orcs.spells'
import { PUAZIS_SPELLS } from './puazis.spells'
import { TABAXIS_SPELLS } from './tabaxis.spells'
import { UNDEADS_SPELLS } from './undeads.spells'

/** Les fiches telles qu'écrites, un fichier par famille. */
const WRITTEN: Readonly<Record<string, CardSpell>> = {
  ...HUMANS_SPELLS,
  ...UNDEADS_SPELLS,
  ...TABAXIS_SPELLS,
  ...PUAZIS_SPELLS,
  ...ORCS_SPELLS,
  ...MERMAIDS_SPELLS,
  ...LAMIAS_SPELLS,
  ...KITSUNES_SPELLS,
  ...GOBLINS_SPELLS,
  ...FAIRIES_SPELLS,
  ...ELVES_SPELLS,
  ...DWARFS_SPELLS,
  ...DRYADS_SPELLS,
  ...DRAGONS_SPELLS,
  ...DRAENEI_SPELLS,
  ...DEMONS_SPELLS,
  ...CENTAURS_SPELLS,
  ...ANGELS_SPELLS,
}

const FINISH_BELOW_PCT = 50

/**
 * Une carte qui saute sur l'ennemi le plus loin achève d'abord sa cible en
 * cours. Sans cela, 4 sorts sur 5 abandonnaient un ennemi entamé et ces
 * Assassins ne tuaient personne. Les monstres gardent le saut simple : leurs
 * combats sont réglés avec lui.
 */
function finishing(spell: Spell): Spell {
  const { shape, effects } = spell
  return shape.type === 'FARTHEST_ENEMY' &&
    effects.some((e) => e.type === 'LEAP')
    ? { ...spell, shape: { ...shape, finishBelowPct: FINISH_BELOW_PCT } }
    : spell
}

/** Le sort de chaque carte, par code (`HUM-037`). */
export const CARD_SPELLS: Readonly<Record<string, CardSpell>> =
  Object.fromEntries(
    Object.entries(WRITTEN).map(([code, card]) => [
      code,
      { ...card, spell: finishing(card.spell) },
    ]),
  )

export function cardSpell(code: string): CardSpell {
  const found = CARD_SPELLS[code]
  if (!found) {
    throw new Error(`Sort introuvable : ${code}`)
  }
  return found
}
