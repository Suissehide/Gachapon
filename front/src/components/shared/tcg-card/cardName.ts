// Le nom d'une carte porte souvent un titre (« Mira la Voleuse », « Seraphine,
// Queen of Angels ») : la face écrit le nom en grand et le titre dessous.
const TITLE_SPLIT =
  /^(.+?)(?<!\bde)(?:,\s+|\s+(?=(?:l[ae]s?|the|of|aux?|\u00e0)\s|l['’]))(.+)$/

/** Au-delà, un nom en plusieurs mots ne tient plus sur une ligne en grand. */
const MAX_NAME_LENGTH = 12

/** Rangs placés devant un nom propre : c'est lui qu'on écrit en grand. */
const RANK_FIRST =
  /^(Archimage|Capitaine|Forgema\u00eetre|Fr\u00e8re|Liche|N\u00e9cromancien|Reine|Roi|Seigneur-Liche|S\u00e9raphin|Archmage|Brother|Captain|Forgemaster|King|Lich Lord|Lich|Necromancer|Queen|Seraph)\s+(\S+)$/

/**
 * Sépare un nom de carte de son titre ; `title` est vide s'il n'y en a pas. Un
 * nom long sans titre se coupe aussi (« Maugrim / Chef-de-Guerre »), pour que
 * tous les noms s'écrivent à la même taille.
 */
export function splitCardName(name: string): { short: string; title: string } {
  const match = TITLE_SPLIT.exec(name)
  if (match) {
    return { short: match[1], title: match[2] }
  }
  if (name.length > MAX_NAME_LENGTH) {
    const ranked = RANK_FIRST.exec(name)
    if (ranked) {
      return { short: ranked[2], title: ranked[1] }
    }
    const space = name.indexOf(' ')
    if (space > 0) {
      return { short: name.slice(0, space), title: name.slice(space + 1) }
    }
  }
  return { short: name, title: '' }
}

/**
 * Corps de texte pour qu'une ligne tienne dans `width`, plafonné à `max`.
 * Estimation au nombre de caractères : mesurer le texte coûterait un rendu de
 * plus par carte, et une grille en monte des centaines. `ratio` est la chasse
 * moyenne de la police, en fraction du corps.
 */
export function fitFontSize(
  text: string,
  width: number,
  max: number,
  ratio: number,
): number {
  return Math.min(max, width / (Math.max(text.length, 1) * ratio))
}
