// La carte d'une unité, dressée sur sa case, et l'hexagone à la couleur de son
// camp tracé au sol.
import { type Ref, useMemo } from 'react'
import {
  type BufferGeometry,
  type MeshBasicMaterial,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
} from 'three'

import cardBack from '../../../../assets/data/card-back/trefle.webp'

export const CARD_W = 1.15
export const CARD_H = 1.72
export const SIDE_COLOR = { A: '#34d399', B: '#fb7185' } as const

const CORNER = 0.05

let face: BufferGeometry | null = null
/** La silhouette aux coins ronds, dont les UV couvrent l'illustration entière. */
const faceGeometry = (): BufferGeometry => {
  if (face) {
    return face
  }
  const x = CARD_W / 2
  const shape = new Shape()
    .moveTo(-x + CORNER, 0)
    .lineTo(x - CORNER, 0)
    .quadraticCurveTo(x, 0, x, CORNER)
    .lineTo(x, CARD_H - CORNER)
    .quadraticCurveTo(x, CARD_H, x - CORNER, CARD_H)
    .lineTo(-x + CORNER, CARD_H)
    .quadraticCurveTo(-x, CARD_H, -x, CARD_H - CORNER)
    .lineTo(-x, CORNER)
    .quadraticCurveTo(-x, 0, -x + CORNER, 0)
  face = new ShapeGeometry(shape, 6)
  const { position, uv } = face.attributes
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, position.getX(i) / CARD_W + 0.5, position.getY(i) / CARD_H)
  }
  return face
}

let back: Texture | null = null
/** Le dos des cartes, vu seulement quand l'une d'elles pirouette. */
const backTexture = (): Texture => {
  if (!back) {
    back = new TextureLoader().load(cardBack)
    back.colorSpace = SRGBColorSpace
  }
  return back
}

/** La carte seule : elle se penche, bondit et se brise au-dessus de sa case. */
export function CardFigure({
  texture,
  art,
}: {
  texture: Texture
  art: Ref<MeshBasicMaterial>
}) {
  const verso = useMemo(backTexture, [])
  return (
    <>
      <mesh geometry={faceGeometry()} dispose={null} castShadow>
        <meshBasicMaterial fog={false} ref={art} map={texture} transparent />
      </mesh>
      <mesh geometry={faceGeometry()} dispose={null} rotation-y={Math.PI}>
        <meshBasicMaterial fog={false} map={verso} />
      </mesh>
    </>
  )
}

/** L'hexagone au sol, à la couleur du camp. */
export function SideRing({
  side,
  selected,
}: {
  side: 'A' | 'B'
  selected: boolean
}) {
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0.012}>
      <ringGeometry args={[0.6, 0.8, 6]} />
      <meshBasicMaterial
        fog={false}
        color={selected ? '#f59e0b' : SIDE_COLOR[side]}
      />
    </mesh>
  )
}
