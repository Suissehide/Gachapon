import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Uint32BufferAttribute,
} from 'three'

import type { BoardTheme } from '../boardThemes.ts'
import { fbm } from './noise.ts'
import { currentOf } from './waters.ts'

/** Un point au sol : [x, z]. */
export type Spot = readonly [number, number]

/** Dessus de la terre, sous les cases. */
export const LAND_TOP = -0.13
/** Niveau de l'eau, de la lave ou du vide. */
export const LIQUID_TOP = -0.72
/** Demi-largeur du terrain : même un téléphone tenu droit n'en voit pas le bord. */
const HALF = 52
/** Quadrillage du terrain, resserré au centre où le regard se pose. */
const STEPS = 250
/** Le même, pour un petit écran. */
export const SIMPLE_STEPS = 200
/** Et pour le mode léger. */
export const LIGHT_STEPS = 130

const APOTHEM = Math.sqrt(3) / 2

/** Distance signée au bord d'une case : négative dedans. */
function hexDistanceTo(x: number, z: number, [cx, cz]: Spot): number {
  const dx = Math.abs(x - cx)
  const dz = Math.abs(z - cz)
  return Math.max(dz, dx * APOTHEM + dz * 0.5) - APOTHEM
}

export function distanceTo(x: number, z: number, spots: Spot[]): number {
  let best = 99
  for (const spot of spots) {
    // Loin de tout : la distance au centre suffit à écarter la case.
    if (Math.abs(x - spot[0]) - 1 < best && Math.abs(z - spot[1]) - 1 < best) {
      best = Math.min(best, hexDistanceTo(x, z, spot))
    }
  }
  return best
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Un plancher sans arête : la courbe s'y pose au lieu de s'y couper. */
const atLeast = (v: number, floor: number) =>
  (v + floor + Math.sqrt((v - floor) ** 2 + 0.03)) / 2

export type Ground = (x: number, z: number) => number

/**
 * Le relief : plat sous le plateau, une falaise au bord, puis le large. Un
 * plateau « île » plonge sous le liquide, d'où sortent des îlots ; ailleurs le
 * sol ondule au sec, et seuls les lacs et rivières du thème y sont creusés. Les vides du plateau sont des creux.
 */
export function groundOf(
  theme: BoardTheme,
  land: Spot[],
  holes: Spot[],
  /** Décale le relief : deux plateaux d'un même décor n'ont pas le même large. */
  shift: number,
  /** Un terre-plein, au sec, pour la pièce maîtresse. */
  terrace?: Spot,
  /** Rayon du plateau, d'où partent les cours d'eau. */
  reach = 7,
): Ground {
  const island = theme.outer < LIQUID_TOP
  const bank = theme.waters ? currentOf(theme.waters.courses, reach) : null
  return (x, z) => {
    const d = distanceTo(x, z, land)
    if (d <= 0) {
      return LAND_TOP
    }
    const ragged = d + (fbm(x * 0.9 + 40, z * 0.9 + 40, 3) - 0.5) * 0.9
    const far = smooth(1.2, 6, d)
    const relief = fbm(x * 0.17 + 9 + shift, z * 0.17 + 31 - shift, 3)
    const ripple = (fbm(x * 0.6, z * 0.6 + 70, 2) - 0.5) * 0.22 * far
    const wide = island
      ? // Des îlots : là où le bruit culmine, le fond perce la surface.
        mix(
          theme.outer,
          theme.outer + theme.hills * 1.5,
          smooth(0.5, 0.64, relief) * far,
        )
      : theme.outer + (relief - 0.42) * theme.hills * 2.2 * far
    let level = wide + ripple
    if (terrace && !island) {
      const off = Math.hypot(x - terrace[0], z - terrace[1])
      level = mix(Math.max(level, -0.4), level, smooth(2.8, 4.6, off))
    }
    if (!island) {
      level = atLeast(level, LIQUID_TOP + 0.3)
    }
    if (bank) {
      const meander = (fbm(x * 0.35 + 5, z * 0.35 + 60, 3) - 0.5) * 1.7
      const wet = smooth(0.5, -0.75, bank(x, z).bank + meander)
      level = mix(level, LIQUID_TOP - 1.25, wet * smooth(0.5, 1.3, d))
    }
    let y = mix(LAND_TOP, level, smooth(0.1, 0.72, ragged))
    if (holes.length > 0) {
      const pit = distanceTo(x, z, holes)
      y = mix(y, Math.min(y, -1.75), smooth(0.1, -0.35, pit))
    }
    return y
  }
}

/** Écarte les lignes du quadrillage à mesure qu'on s'éloigne du centre. */
const spread = (i: number, steps: number) => {
  const u = (i / steps) * 2 - 1
  return HALF * (0.26 * u + 0.74 * u ** 5)
}

/** Le terrain peint au sommet, et la nappe qui en remplit les creux. */
export function buildTerrain(
  theme: BoardTheme,
  ground: Ground,
  land: Spot[],
  reach: number,
  steps = STEPS,
) {
  const current = theme.waters && currentOf(theme.waters.courses, reach)
  const side = steps + 1
  const count = side * side
  const position = new Float32Array(count * 3)
  const surface = new Float32Array(count * 3)
  const depth = new Float32Array(count)
  // Le fil du courant : chemin, écart, et 1 dans une rivière. Ailleurs, le sol.
  const course = new Float32Array(count * 3)
  const index: number[] = []
  for (let i = 0; i < side; i++) {
    for (let j = 0; j < side; j++) {
      const k = i * side + j
      const x = spread(j, steps)
      const z = spread(i, steps)
      const y = ground(x, z)
      position.set([x, y, z], k * 3)
      surface.set([x, LIQUID_TOP, z], k * 3)
      depth[k] = LIQUID_TOP - y
      const flow = y < LIQUID_TOP + 0.5 && current?.(x, z)
      if (flow && flow.bank < 2) {
        course.set([flow.along, flow.across, 1], k * 3)
      } else {
        course.set([x, z, 0], k * 3)
      }
      if (i < steps && j < steps) {
        index.push(k, k + side, k + 1, k + 1, k + side, k + side + 1)
      }
    }
  }
  const soil = new BufferGeometry()
  soil.setAttribute('position', new Float32BufferAttribute(position, 3))
  soil.setIndex(new Uint32BufferAttribute(index, 1))
  soil.computeVertexNormals()

  const [landA, landB] = theme.land.map((c) => new Color(c))
  const [cliffA, cliffB] = theme.cliff.map((c) => new Color(c))
  const shore = new Color(theme.shore)
  const color = new Color()
  const flank = new Color()
  const colors = new Float32Array(count * 3)
  const normal = soil.attributes.normal
  for (let k = 0; k < count; k++) {
    const x = position[k * 3]
    const y = position[k * 3 + 1]
    const z = position[k * 3 + 2]
    color.lerpColors(landA, landB, smooth(0.3, 0.7, fbm(x * 0.45, z * 0.45, 3)))
    // L'ombre portée par les cases sur la terre qui les borde.
    const near = distanceTo(x, z, land)
    color.multiplyScalar(mix(0.8, 1, smooth(-0.2, 0.5, near)))
    const strata = Math.sin(y * 13 + fbm(x, z, 2) * 5) * 0.5 + 0.5
    flank.lerpColors(cliffA, cliffB, strata)
    color.lerp(flank, smooth(0.86, 0.62, normal.getY(k)))
    color.lerp(shore, smooth(0.22, 0.02, y - LIQUID_TOP) * 0.85)
    if (theme.rock !== undefined) {
      // La roche se peint au pixel : le sommet ne porte que l'ombre des cases.
      color.setScalar(mix(0.8, 1, smooth(-0.2, 0.5, near)))
    }
    color.toArray(colors, k * 3)
  }
  soil.setAttribute('color', new Float32BufferAttribute(colors, 3))
  soil.setAttribute(
    'glow',
    new Float32BufferAttribute(new Float32Array(count), 1),
  )

  const liquid = new BufferGeometry()
  liquid.setAttribute('position', new Float32BufferAttribute(surface, 3))
  liquid.setAttribute('depth', new Float32BufferAttribute(depth, 1))
  liquid.setAttribute('course', new Float32BufferAttribute(course, 3))
  liquid.setIndex(soil.index)
  return { soil, liquid }
}
