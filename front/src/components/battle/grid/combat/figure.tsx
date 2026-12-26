// La figure d'une unité, dressée sur sa case : son personnage détouré ou sa
// carte, et l'anneau à la couleur de son camp tracé au sol.
import { type Ref, useMemo } from 'react'
import {
  type BufferGeometry,
  CanvasTexture,
  DoubleSide,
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

/** Le personnage détouré, debout sur sa case. */
export function CutoutFigure({
  texture,
  width,
  height,
  art,
}: {
  texture: Texture
  width: number
  height: number
  art: Ref<MeshBasicMaterial>
}) {
  return (
    <mesh position-y={height / 2} castShadow>
      <planeGeometry args={[width, height]} />
      {/* Le seuil sert aussi à l'ombre : elle épouse la silhouette. */}
      <meshBasicMaterial
        fog={false}
        ref={art}
        map={texture}
        transparent
        alphaTest={0.4}
        side={DoubleSide}
      />
    </mesh>
  )
}

const SELECTED_COLOR = '#f59e0b'
const RING_SIZE = 512
/** Demi-côté du plan de l'anneau, en unités monde. */
const RING_HALF = 0.98

const rings = new Map<string, Texture>()

/**
 * L'anneau peint : un hexagone lumineux cerné d'un filet blanc, dont la couleur
 * fond vers le centre, et l'ombre du personnage à ses pieds.
 */
function ringTexture(color: string): Texture {
  const known = rings.get(color)
  if (known) {
    return known
  }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = RING_SIZE
  const ctx = canvas.getContext('2d')
  const mid = RING_SIZE / 2
  if (ctx) {
    const hexagon = (radius: number) => {
      ctx.beginPath()
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3
        ctx.lineTo(mid + Math.cos(a) * radius, mid + Math.sin(a) * radius)
      }
      ctx.closePath()
    }
    const glow = (from: number, to: number, stops: [string, string]) => {
      const fade = ctx.createRadialGradient(mid, mid, from, mid, mid, to)
      fade.addColorStop(0, stops[0])
      fade.addColorStop(1, stops[1])
      ctx.fillStyle = fade
    }
    ctx.shadowColor = color
    ctx.shadowBlur = 38
    ctx.strokeStyle = color
    ctx.lineWidth = 26
    hexagon(206)
    ctx.stroke()
    ctx.stroke()
    ctx.shadowBlur = 0
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 5
    hexagon(222)
    ctx.stroke()
    hexagon(194)
    ctx.globalAlpha = 0.8
    glow(90, 200, [`${color}00`, color])
    ctx.fill()
    ctx.globalAlpha = 1
    glow(10, 120, ['rgba(15,11,26,0.5)', 'rgba(15,11,26,0)'])
    ctx.fillRect(0, 0, RING_SIZE, RING_SIZE)
  }
  const made = new CanvasTexture(canvas)
  made.colorSpace = SRGBColorSpace
  made.anisotropy = 4
  rings.set(color, made)
  return made
}

/** L'anneau au sol, à la couleur du camp. */
export function SideRing({
  side,
  selected,
}: {
  side: 'A' | 'B'
  selected: boolean
}) {
  const map = ringTexture(selected ? SELECTED_COLOR : SIDE_COLOR[side])
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0.02}>
      <planeGeometry args={[RING_HALF * 2, RING_HALF * 2]} />
      <meshBasicMaterial fog={false} map={map} transparent depthWrite={false} />
    </mesh>
  )
}
