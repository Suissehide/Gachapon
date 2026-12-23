import type { GridBoard } from '../../../../api/combat.api.ts'
import type { BoardTheme } from '../boardThemes.ts'
import { seeded } from './noise.ts'
import { BRIDGE_SPAN, type PropModel, type PropSet } from './props/shared.ts'
import { distanceTo, type Ground, LIQUID_TOP, type Spot } from './terrain.ts'
import { bridgeOf, currentOf } from './waters.ts'

/** Un modèle posé : [x, y, z, rotation, taille]. */
export type Placement = readonly [number, number, number, number, number]
export type Planting = {
  model: PropModel
  /** Vrai pour les copies lointaines, dessinées avec le modèle simple. */
  far: boolean
  at: Placement[]
}

/** Au-delà du plateau de cette distance, le modèle simple suffit. */
const DETAIL_REACH = 7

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
export function hidesBoard(x: number, z: number, height: number, land: Spot[]) {
  const reach = height * SHADE
  for (let s = 0; s <= reach; s += 0.5) {
    if (distanceTo(x + AWAY[0] * s, z + AWAY[1] * s, land) < 0) {
      return true
    }
  }
  return false
}

/**
 * La place de la pièce maîtresse, dans l'angle libre du fond : ni derrière une
 * équipe, ni devant le plateau. On recule jusqu'à ne toucher aucune case.
 */
export function landmarkSpot(land: Spot[], reach: number): Spot {
  let back = reach * 0.75
  while (distanceTo(-0.6, -back, land) < 2.7) {
    back += 0.4
  }
  return [-0.6, -back]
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

  const [lx, lz] = landmarkSpot(land, reach)
  put(props.landmark, [lx, Math.max(-0.35, ground(lx, lz)), lz, -0.55, 1])
  taken.push({ x: lx, z: lz, r: 3.1 })

  const crossing = theme.waters && bridgeOf(theme.waters, reach)
  if (crossing && props.bridge) {
    const { at, turn, span } = crossing
    put(props.bridge, [at[0], -0.5, at[1], turn, (span + 1.3) / BRIDGE_SPAN])
    taken.push({ x: at[0], z: at[1], r: span / 2 + 0.7 })
  }

  // Là où roulent les buissons, rien ne pousse.
  const trail = theme.trails && currentOf(theme.trails, reach)
  const free = (x: number, z: number, r: number) =>
    !(trail && trail(x, z).bank < r) &&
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
        const turn = model.faces
          ? -0.75 + random() * 0.55
          : random() * Math.PI * 2
        put(model, [x, ground(x, z), z, turn, size])
      }
    }
  }
  // Au bord de l'eau et dessus : ce qui dit « lac » plutôt que « flaque ».
  const soak = (
    models: PropModel[] | undefined,
    [low, high]: Spot,
    tries: number,
    gap: number,
  ) => {
    for (let i = 0; models && i < tries; i++) {
      const model = pick(models)
      const [x, z] = random() < FIELD_SHARE ? around() : along()
      const y = ground(x, z) - LIQUID_TOP
      const size = 0.8 + random() * 0.45
      if (
        y > low &&
        y < high &&
        distanceTo(x, z, land) > gap &&
        free(x, z, gap) &&
        !hidesBoard(x, z, model.height * size, land)
      ) {
        taken.push({ x, z, r: gap })
        const level = LIQUID_TOP + Math.max(y, 0.02)
        put(model, [x, level, z, random() * Math.PI * 2, size])
      }
    }
  }
  if (theme.waters) {
    soak(props.shore, [0.02, 0.2], 1500, 0.3)
    soak(props.afloat, [-1.1, -0.45], 260, 0.42)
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
  return [...plantings].flatMap(([model, at]) =>
    [false, true]
      .map((far) => ({
        model,
        far,
        at: at.filter(
          ([x, , z]) =>
            far === (!!model.far && Math.hypot(x, z) > reach + DETAIL_REACH),
        ),
      }))
      .filter((planting) => planting.at.length > 0),
  )
}
