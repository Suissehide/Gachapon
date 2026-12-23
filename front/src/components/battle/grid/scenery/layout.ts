import type { GridBoard } from '../../../../api/combat.api.ts'
import type { BoardTheme } from '../boardThemes.ts'
import { seeded } from './noise.ts'
import type { PropModel, PropSet } from './props.ts'
import { distanceTo, type Ground, LIQUID_TOP, type Spot } from './terrain.ts'

/** Un modèle posé : [x, y, z, rotation, taille]. */
export type Placement = readonly [number, number, number, number, number]
export type Planting = { model: PropModel; at: Placement[] }

/** Vers le fond de l'écran, au sol : la caméra regarde dans ce sens. */
const AWAY: Spot = [Math.SQRT1_2, -Math.SQRT1_2]
/** Ce qu'un objet de hauteur 1 cache de sol derrière lui, vu de la caméra. */
const SHADE = 1.9
/** Rayon semé autour du plateau, et part des essais qui y vont. */
const FIELD = 17
const FIELD_SHARE = 0.62
/**
 * Le reste garnit la bande que montre un téléphone tenu droit : étroite, mais
 * profonde, surtout devant le plateau. En unités du sol, vers le fond.
 */
const STRIP = { side: 13, front: -42, back: 26 }

/** Vrai si un objet de cette hauteur cacherait une case du plateau. */
function hidesBoard(x: number, z: number, height: number, land: Spot[]) {
  const reach = height * SHADE
  for (let s = 0; s <= reach; s += 0.5) {
    if (distanceTo(x + AWAY[0] * s, z + AWAY[1] * s, land) < 0) {
      return true
    }
  }
  return false
}

/**
 * Sème le décor d'un plateau, toujours le même pour un plateau donné. Rien ne
 * pousse sur les cases ni sous le liquide, et rien ne cache une case.
 */
export function plant(
  board: GridBoard,
  theme: BoardTheme,
  props: PropSet,
  ground: Ground,
  /** Les cases du terrain, obstacles compris. */
  land: Spot[],
  /** Rayon du terrain. */
  reach: number,
): Planting[] {
  const random = seeded(`${theme.id}-${board.id}`)
  const plantings = new Map<PropModel, Placement[]>()
  const taken: { x: number; z: number; r: number }[] = []
  const put = (model: PropModel, at: Placement) => {
    const list = plantings.get(model) ?? []
    list.push(at)
    plantings.set(model, list)
  }
  const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)]

  // La pièce maîtresse, dans l'angle libre du fond : ni derrière une équipe,
  // ni devant le plateau. On recule jusqu'à ce qu'elle ne touche aucune case.
  let back = reach * 0.75
  while (distanceTo(-0.6, -back, land) < 2.4) {
    back += 0.4
  }
  const stand = Math.max(-0.35, ground(-0.6, -back))
  put(props.landmark, [-0.6, stand, -back, -0.55, 1])
  taken.push({ x: -0.6, z: -back, r: 2.7 })

  const free = (x: number, z: number, r: number) =>
    taken.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + r)
  const dry = (x: number, z: number) => ground(x, z) > LIQUID_TOP + 0.14

  // Plus dense près du plateau, clairsemé au large.
  const around = (): Spot => {
    const r = random() ** 0.7 * FIELD
    const a = random() * Math.PI * 2
    return [Math.cos(a) * r, Math.sin(a) * r]
  }
  const along = (): Spot => {
    const depth = STRIP.front + random() * (STRIP.back - STRIP.front)
    const side = (random() * 2 - 1) * STRIP.side
    // L'axe de l'écran est à angle droit de celui du regard.
    return [AWAY[0] * depth - AWAY[1] * side, AWAY[1] * depth + AWAY[0] * side]
  }

  const sow = (models: PropModel[], tries: number, gap: number) => {
    for (let i = 0; i < tries; i++) {
      const model = pick(models)
      const [x, z] = random() < FIELD_SHARE ? around() : along()
      const size = 0.82 + random() * 0.4
      if (
        distanceTo(x, z, land) > gap &&
        dry(x, z) &&
        free(x, z, gap) &&
        !hidesBoard(x, z, model.height * size, land)
      ) {
        taken.push({ x, z, r: gap })
        put(model, [x, ground(x, z), z, random() * Math.PI * 2, size])
      }
    }
  }
  sow(props.tall, theme.woods, 0.62)
  sow(props.low, 280, 0.36)

  const blades = Math.round(theme.cover * 700)
  for (let i = 0; i < blades; i++) {
    const r = Math.sqrt(random()) * 17
    const a = random() * Math.PI * 2
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r]
    if (distanceTo(x, z, land) > 0.05 && dry(x, z)) {
      put(pick(props.cover), [
        x,
        ground(x, z),
        z,
        random() * Math.PI * 2,
        0.75 + random() * 0.6,
      ])
    }
  }
  return [...plantings].map(([model, at]) => ({ model, at }))
}
