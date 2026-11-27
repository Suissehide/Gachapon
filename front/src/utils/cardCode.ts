// ponytail: le code d'une carte (« HUM-037 ») n'est pas une colonne : on le lit
// dans le nom de fichier de son illustration, comme le fait le serveur. À
// remplacer par un vrai champ quand `Card` sera réécrite pour le combat v2.
export const cardCodeOf = (
  imageUrl: string | null | undefined,
): string | undefined => imageUrl?.match(/([A-Z]{2,4}-\d{3})\.\w+$/)?.[1]
