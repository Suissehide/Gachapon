import type { ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'
import {
  type BufferGeometry,
  Color,
  ExtrudeGeometry,
  type MeshStandardMaterial,
  Shape,
} from 'three'

import type { BoardTheme } from '../boardThemes.ts'
import { groundedMaterial } from './materials.ts'
import { blockersOf } from './props.ts'
import type { Spot } from './terrain.ts'

/** Dessus d'une case : là où se posent les cartes. */
export const TILE_TOP = 0.13

const BEVEL = 0.07

/** Une dalle hexagonale aux arêtes adoucies, posée sur la terre. */
const slab = ((): (() => BufferGeometry) => {
  let geometry: BufferGeometry | null = null
  return () => {
    if (!geometry) {
      const shape = new Shape()
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        const r = 0.955 - BEVEL
        const [x, y] = [Math.cos(a) * r, Math.sin(a) * r]
        if (i === 0) {
          shape.moveTo(x, y)
        } else {
          shape.lineTo(x, y)
        }
      }
      shape.closePath()
      geometry = new ExtrudeGeometry(shape, {
        depth: TILE_TOP * 2 - BEVEL,
        bevelSize: BEVEL,
        bevelThickness: BEVEL,
        bevelSegments: 3,
      })
      geometry.rotateX(-Math.PI / 2)
      geometry.translate(0, -TILE_TOP, 0)
    }
    return geometry
  }
})()

/** Un matériau de case par couleur : les cases d'une même teinte le partagent. */
export function useTileMaterials(theme: BoardTheme) {
  const cache = useMemo(() => {
    const made = new Map<string, MeshStandardMaterial>()
    return {
      made,
      get: (color: string) => {
        let material = made.get(color)
        if (!material) {
          material = groundedMaterial(color, {
            grain: theme.tileGrain * 0.35,
            etched: true,
            scale: 0.23,
            // Les couleurs des camps se lisent sous toutes les lumières.
            own: 0.16,
          })
          made.set(color, material)
        }
        return material
      },
    }
  }, [theme])
  useEffect(
    () => () => {
      for (const material of cache.made.values()) {
        material.dispose()
      }
      cache.made.clear()
    },
    [cache],
  )
  return cache.get
}

/** Quatre nuances d'une teinte : le plateau ne fait pas un aplat. */
const shade = (color: string, tone: number) =>
  `#${new Color(color).multiplyScalar(0.94 + (tone % 4) * 0.027).getHexString()}`

export function Tile({
  spot: [x, z],
  color,
  tone,
  materialOf,
  onClick,
}: {
  spot: Spot
  color: string
  /** Nuance de la case, stable d'un rendu à l'autre. */
  tone: number
  materialOf: (color: string) => MeshStandardMaterial
  /** Présent sur une case où l'on peut poser une carte. */
  onClick?: () => void
}) {
  const [hovered, setHovered] = useState(false)
  // Objet three.js, pas un élément DOM : les gestionnaires de pointeur de
  // react-three-fiber passent en objet, la règle a11y du DOM ne s'y applique
  // pas. `stopPropagation` : le rayon traverse tout, seule la case la plus
  // proche de la caméra doit répondre.
  const pointer = onClick
    ? {
        onClick: (e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation()
          onClick()
        },
        onPointerOver: (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation()
          setHovered(true)
        },
        onPointerOut: () => setHovered(false),
      }
    : {}
  return (
    <mesh
      position={[x, 0, z]}
      geometry={slab()}
      material={materialOf(hovered && onClick ? '#fbbf24' : shade(color, tone))}
      dispose={null}
      castShadow
      receiveShadow
      {...pointer}
    />
  )
}

/** Une case bloquée : un obstacle sur sa dalle, que personne ne traverse. */
export function Obstacle({
  spot: [x, z],
  index,
  turn,
  theme,
  materialOf,
}: {
  spot: Spot
  /** Rang de l'obstacle : deux voisins n'ont pas le même modèle. */
  index: number
  turn: number
  theme: BoardTheme
  materialOf: (color: string) => MeshStandardMaterial
}) {
  const material = useMemo(
    () =>
      groundedMaterial('#ffffff', { grain: 0.16, scale: 0.35, painted: true }),
    [],
  )
  useEffect(() => () => material.dispose(), [material])
  const models = blockersOf(theme.id)
  const model = models[index % models.length]
  return (
    <group position={[x, 0, z]}>
      <mesh
        geometry={slab()}
        material={materialOf(theme.slab)}
        dispose={null}
        receiveShadow
      />
      <mesh
        geometry={model.geometry}
        material={material}
        dispose={null}
        // Un modèle qui a une façade la tourne vers la caméra.
        rotation-y={model.faces ? turn * 0.12 - 1.1 : turn}
        castShadow
        receiveShadow
      />
    </group>
  )
}
