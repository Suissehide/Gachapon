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

/** Le sort de chaque carte, par code (`HUM-037`). Un fichier par famille. */
export const CARD_SPELLS: Readonly<Record<string, CardSpell>> = {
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

export function cardSpell(code: string): CardSpell {
  const found = CARD_SPELLS[code]
  if (!found) {
    throw new Error(`Sort introuvable : ${code}`)
  }
  return found
}
