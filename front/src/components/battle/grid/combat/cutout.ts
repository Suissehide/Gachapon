// Le personnage détouré d'une carte : son fichier, et sa taille sur le plateau.

/** Où vit l'image détourée d'une carte, à côté de ses formats web. */
export const cutoutUrl = (imageUrl: string): string | null =>
  /\.png$/i.test(imageUrl) ? imageUrl.replace(/\.png$/i, '-cut.webp') : null

/**
 * Hauteur d'un personnage de plain-pied, en unités monde, et celle de son image
 * en pixels : `back/scripts/cards-cutout.py` part toujours du format 640.
 */
const FULL_HEIGHT = 2.2
const FULL_PIXELS = 900
/** Un petit monstre ne rapetisse pas au-delà : il doit rester lisible. */
const MIN_PART = 0.68
/** Une créature aux ailes déployées ne couvre pas les cases voisines. */
const MAX_WIDTH = 2.2

/** Taille à donner à une image détourée, rognée au plus près. */
export function cutoutSize(width: number, height: number): [number, number] {
  const tall =
    FULL_HEIGHT * Math.min(1, Math.max(MIN_PART, height / FULL_PIXELS))
  const scale = Math.min(tall / height, MAX_WIDTH / width)
  return [width * scale, height * scale]
}
