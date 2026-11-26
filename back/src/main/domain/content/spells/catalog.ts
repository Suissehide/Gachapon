import type { CardSpell } from './card-spell'
import { HUMANS_SPELLS } from './humans.spells'

/** Le sort de chaque carte, par code (`HUM-037`). Un fichier par famille. */
export const CARD_SPELLS: Readonly<Record<string, CardSpell>> = {
  ...HUMANS_SPELLS,
}

export function cardSpell(code: string): CardSpell {
  const found = CARD_SPELLS[code]
  if (!found) {
    throw new Error(`Sort introuvable : ${code}`)
  }
  return found
}
