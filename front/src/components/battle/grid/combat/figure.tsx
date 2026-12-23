// La figurine d'une unité : sa carte, épaisse, cerclée d'un métal à la couleur
// de sa rareté, plantée dans un socle à la couleur de son camp.
import { type Ref, useMemo } from 'react'
import {
  type BufferGeometry,
  ExtrudeGeometry,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
} from 'three'

import cardBack from '../../../../assets/data/card-back/star.png'
import { getRarityTone } from '../../../shared/tcg-card/config.ts'
import type { Fighter } from '../replay.ts'

export const CARD_W = 1.15
export const CARD_H = 1.72
export const SIDE_COLOR = { A: '#34d399', B: '#fb7185' } as const
/** Pied de la carte, enchâssé dans le socle. */
export const CARD_FOOT = 0.2

const RIM = 0.032
const DEPTH = 0.09

/** Un rectangle aux coins ronds, posé sur l'axe et centré en largeur. */
function plate(w: number, h: number, r: number, y = 0): Shape {
  const x = w / 2
  return new Shape()
    .moveTo(-x + r, y)
    .lineTo(x - r, y)
    .quadraticCurveTo(x, y, x, y + r)
    .lineTo(x, y + h - r)
    .quadraticCurveTo(x, y + h, x - r, y + h)
    .lineTo(-x + r, y + h)
    .quadraticCurveTo(-x, y + h, -x, y + h - r)
    .lineTo(-x, y + r)
    .quadraticCurveTo(-x, y, -x + r, y)
}

const kept = new Map<string, BufferGeometry>()
/** Une géométrie partagée par toutes les figurines, bâtie au premier usage. */
const once = (id: string, build: () => BufferGeometry): BufferGeometry => {
  const made = kept.get(id) ?? build()
  kept.set(id, made)
  return made
}

/** La face, dont les UV couvrent l'illustration entière. */
const faceGeometry = () =>
  once('face', () => {
    const geo = new ShapeGeometry(plate(CARD_W, CARD_H, 0.06), 6)
    const { position, uv } = geo.attributes
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, position.getX(i) / CARD_W + 0.5, position.getY(i) / CARD_H)
    }
    return geo
  })

/** La monture : un cadre plein, chanfreiné, un peu plus grand que la carte. */
const mountGeometry = () =>
  once('mount', () => {
    const geo = new ExtrudeGeometry(
      plate(CARD_W + RIM * 2, CARD_H + RIM * 2, 0.1, -RIM),
      {
        depth: DEPTH,
        bevelSize: 0.018,
        bevelThickness: 0.022,
        bevelSegments: 2,
        curveSegments: 6,
      },
    )
    geo.translate(0, 0, -DEPTH - 0.026)
    return geo
  })

let back: Texture | null = null
/** Le dos des cartes, vu quand l'une d'elles pirouette. */
const backTexture = (): Texture => {
  if (!back) {
    back = new TextureLoader().load(cardBack)
    back.colorSpace = SRGBColorSpace
  }
  return back
}

type Props = {
  fighter: Fighter
  texture: Texture
  element: string
  art: Ref<MeshBasicMaterial>
  /** La monture : elle s'illumine quand le sort est prêt. */
  mount: Ref<MeshStandardMaterial>
}

/** La carte seule : elle se penche, bondit et tombe au-dessus de son socle. */
export function CardFigure({ fighter, texture, element, art, mount }: Props) {
  const metal = getRarityTone(fighter.rarity)
  const verso = useMemo(backTexture, [])
  return (
    <group position-y={CARD_FOOT}>
      <mesh geometry={mountGeometry()} dispose={null} castShadow>
        <meshStandardMaterial
          ref={mount}
          color={metal.hex}
          emissive={metal.dark}
          emissiveIntensity={0.35}
          roughness={0.35}
          metalness={0.25}
        />
      </mesh>
      <mesh geometry={faceGeometry()} dispose={null}>
        <meshBasicMaterial fog={false} ref={art} map={texture} />
      </mesh>
      <mesh
        geometry={faceGeometry()}
        dispose={null}
        position-z={-DEPTH - 0.05}
        rotation-y={Math.PI}
      >
        <meshBasicMaterial fog={false} map={verso} />
      </mesh>
      {/* L'élément, serti au sommet de la monture. */}
      <mesh position={[0, CARD_H + RIM, -0.03]} rotation-z={Math.PI / 4}>
        <boxGeometry args={[0.2, 0.2, 0.17]} />
        <meshStandardMaterial color={metal.light} roughness={0.4} />
      </mesh>
      <mesh position={[0, CARD_H + RIM, 0.06]} rotation-z={Math.PI / 4}>
        <boxGeometry args={[0.13, 0.13, 0.05]} />
        <meshStandardMaterial
          color={element}
          emissive={element}
          emissiveIntensity={0.6}
        />
      </mesh>
    </group>
  )
}

/** Le socle : deux gradins de pierre et un liseré lumineux à la couleur du camp. */
export function Plinth({
  side,
  selected,
}: {
  side: 'A' | 'B'
  selected: boolean
}) {
  const glow = selected ? '#f59e0b' : SIDE_COLOR[side]
  return (
    <group rotation-y={Math.PI / 6}>
      <mesh position-y={0.04} castShadow receiveShadow>
        <cylinderGeometry args={[0.76, 0.81, 0.08, 6]} />
        <meshStandardMaterial color="#565066" flatShading />
      </mesh>
      <mesh position-y={0.075}>
        <cylinderGeometry args={[0.735, 0.735, 0.03, 6]} />
        <meshBasicMaterial fog={false} color={glow} />
      </mesh>
      <mesh position-y={0.14} castShadow receiveShadow>
        <cylinderGeometry args={[0.5, 0.58, 0.12, 6]} />
        <meshStandardMaterial color="#7d778e" flatShading />
      </mesh>
    </group>
  )
}
