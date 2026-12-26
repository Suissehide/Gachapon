// Les nuages qui bordent la carte du monde. Toujours les mêmes pour une même
// taille d'écran : un zoom ou un retour sur la carte ne les rebat pas.

/** Un nombre stable dans [0, 1[ ; celui des décors 3D chargerait `three` ici. */
const hash = (x: number, y: number, salt = 0) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453
  return n - Math.floor(n)
}

/** Écart entre deux nuages voisins, et largeur moyenne de l'un d'eux. */
const GAP = 92
const WIDTH = 230

export type RimCloud = {
  x: number
  y: number
  width: number
  /** Laquelle des quatre images. */
  kind: number
}

export function mapRim(width: number, height: number): RimCloud[] {
  const side = (length: number, salt: number, at: Place) => {
    const count = Math.ceil(length / GAP)
    return Array.from({ length: count + 1 }, (_, i): RimCloud => {
      const along = ((i + (hash(i, salt) - 0.5) * 0.7) / count) * length
      const [x, y] = at(along, (hash(i, salt, 2) - 0.5) * 34)
      return {
        x: Math.round(x),
        y: Math.round(y),
        width: Math.round(WIDTH * (0.7 + hash(i, salt, 3) * 0.75)),
        kind: (i + salt) % 4,
      }
    })
  }
  return [
    ...side(width, 1, (a, off) => [a, off - 6]),
    ...side(height, 2, (a, off) => [off - 34, a]),
    ...side(height, 3, (a, off) => [width + 34 + off, a]),
    ...side(width, 4, (a, off) => [a, height + 4 + off]),
  ]
}

type Place = (along: number, off: number) => [number, number]
