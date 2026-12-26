// Le nom d'une carte porte souvent un titre (« Mira la Voleuse », « Seraphine,
// Queen of Angels ») : la face écrit le nom en grand et le titre dessous.
const TITLE_SPLIT =
  /^(.+?)(?<!\bde)(?:,\s+|\s+(?=(?:l[ae]s?|the|of|aux?|\u00e0)\s|l['’]))(.+)$/

/** Sépare un nom de carte de son titre ; `title` est vide s'il n'y en a pas. */
export function splitCardName(name: string): { short: string; title: string } {
  const match = TITLE_SPLIT.exec(name)
  return match
    ? { short: match[1], title: match[2] }
    : { short: name, title: '' }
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
