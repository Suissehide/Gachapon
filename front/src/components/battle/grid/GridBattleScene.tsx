// Scène three.js du combat de grille et du placement d'équipe :
// plateau d'hexagones vu en isométrie, cartes dressées comme des figurines,
// effets de sorts en WebGL, barres et nombres en HTML par-dessus pour rester
// nets. Fond transparent : la scène se pose sur la page.
import { Html, Line, Trail } from '@react-three/drei'
import { Canvas, type ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import {
  CircleHelp,
  HeartPulse,
  Megaphone,
  Shield,
  ShieldOff,
} from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CanvasTexture,
  Color,
  DoubleSide,
  type Group,
  ImageLoader,
  type Mesh,
  type MeshBasicMaterial,
  type PointLight,
  Shape,
  SRGBColorSpace,
  Vector3,
} from 'three'

import type { GridBoard } from '../../../api/combat.api.ts'
import placeholderImg from '../../../assets/data/not-found.png'
import { ARCHETYPE_ICONS } from '../../../constants/archetypes.constant.ts'
import { ELEMENT_COLOR } from '../../../constants/card.constant.ts'
import { cn } from '../../../libs/utils.ts'
import { STAT_DEFS } from '../../shared/tcg-card/config.ts'
import {
  type CardStats,
  STAT_ICONS,
} from '../../shared/tcg-card/TcgCardFace.tsx'
import { type BoardTheme, themeOf } from './boardThemes.ts'
import {
  type Affliction,
  boardCells,
  type Cell,
  cell,
  cellId,
  deployIds,
  type Fighter,
  type FxEvent,
  hexDist,
  obstacleCells,
  rimCells,
  type TickFx,
} from './replay.ts'
import {
  followPath,
  type PinchView,
  type Point,
  passesOver,
  pinchView,
} from './sceneMath.ts'
import { STATUS_ICON } from './statusIcons.ts'

// ── Repère du plateau ────────────────────────────────────────────────────────

const SQ3 = Math.sqrt(3)
const TILE_TOP = 0.13
const CARD_W = 1.15
const CARD_H = 1.72
/** Un boss tient sur une case, mais sa carte est géante. */
const BOSS_SCALE = 1.8

/**
 * Silhouette de la carte, aux coins arrondis. Tracée dans le carré unité (les UV suivent d'eux-mêmes), puis étirée à la taille de la carte.
 */
const CARD_SHAPE = (() => {
  const rx = 0.05 / CARD_W
  const ry = 0.05 / CARD_H
  return new Shape()
    .moveTo(rx, 0)
    .lineTo(1 - rx, 0)
    .quadraticCurveTo(1, 0, 1, ry)
    .lineTo(1, 1 - ry)
    .quadraticCurveTo(1, 1, 1 - rx, 1)
    .lineTo(rx, 1)
    .quadraticCurveTo(0, 1, 0, 1 - ry)
    .lineTo(0, ry)
    .quadraticCurveTo(0, 0, rx, 0)
})()

/**
 * Vue isométrique : caméra orthographique fixe, tournée de 45° autour du
 * plateau. Ton équipe est en bas à gauche, l'adversaire en haut à droite.
 */
const CAM_POS = new Vector3(-20, 18, 20)
const CAM_LOOK = new Vector3(0, 1, 0)
/** Étendue de la scène à l'écran, en unités monde : la caméra s'y ajuste. */
const VIEW_W = 18.5
const VIEW_H = 13
/** Rayon du socle de l'hexagone de rayon 3 : la vue de référence. */
const BASE_REACH = 8
/** Ce que le socle dépasse de la case de terre la plus lointaine. */
const SOCLE_MARGIN = 1.1
/** L'étendue autour du plateau, en rayons de socle : assez pour couvrir la vue. */
const GAP_SPREAD = 12
/** Un petit plateau ne grossit pas au-delà : les cartes resteraient lisibles. */
const MAX_FIT = 1.2
/** Part de la hauteur dont le plateau remonte, pour dégager le bas de l'écran. */
const LIFT = 0.06
/** Retard d'allumage d'une case de zone, par case de distance au lanceur. */
const ZONE_WAVE = 0.09
const CAM_BACK = 40
/** Largeur de scène à partir de laquelle l'habillage des unités est à taille pleine. */
const HUD_FULL_WIDTH = 820
/** Les cartes font face à la caméra. */
const FACING = -Math.PI / 4
const FACE_COS = Math.cos(FACING)
const FACE_SIN = Math.sin(FACING)

const SIDE_COLOR = { A: '#34d399', B: '#fb7185' } as const
const HEAL_COLOR = '#10b981'
const SHIELD_COLOR = '#0ea5e9'
const HIT_COLOR = '#f43f5e'
const TAUNT_COLOR = '#f97316'
const HIT_TINT = new Color('#ff5a78')
const BLAST_COLOR = '#f97316'
const ARRIVAL_COLOR = '#a855f7'
const DUST_COLOR = '#d6c7a8'
/** Statuts : vert pour un bonus, violet pour un malus, gris pour un statut repoussé. */
const BUFF_COLOR = '#059669'
const DEBUFF_COLOR = '#7c3aed'
const RESIST_COLOR = '#64748b'
const BUFF_TINT = new Color('#6ee7b7')
const DEBUFF_TINT = new Color('#a78bfa')
/** Durée de l'annonce d'un statut à vitesse normale, en ms. */
const STAMP_MS = 1500
/** Durée de l'arc d'un bond, en secondes. */
const LEAP_SEC = 0.7

/** Les statuts qui servent leur porteur ; les autres sont des malus. */
const BUFFS = new Set([
  'ATK_UP',
  'DEF_UP',
  'SPD_UP',
  'IMMUNITY',
  'INVINCIBLE',
  'ENDURE',
  'REGEN',
  'COUNTER',
  'REFLECT',
  'SHIELD',
])

const statusColor = (status: string) =>
  BUFFS.has(status) ? BUFF_COLOR : DEBUFF_COLOR

function cellWorld({ c, r }: Cell): [number, number] {
  return [c * 1.5 - 4.5, (r + (c % 2 ? 0.5 : 0) - 3.5) * SQ3]
}

const nowSec = () => performance.now() / 1000
const elementColor = (f: Fighter) =>
  f.element ? ELEMENT_COLOR[f.element] : '#f59e0b'

const pulse = (now: number, at: number, dur: number) => {
  const t = (now - at) / dur
  return t >= 0 && t <= 1 ? t : -1
}

// ── État d'animation par unité (muté hors React, lu dans useFrame) ───────────

type Anim = {
  attackAt: number
  attackDur: number
  dirX: number
  dirZ: number
  reach: number
  hitAt: number
  absorbAt: number
  /** Statut reçu : la carte prend brièvement sa teinte. */
  statusAt: number
  statusTint: Color
  cast: number
  dead: number
  phase: number
  /** Bond : la carte décrit un grand arc jusqu'à sa case d'arrivée. */
  leapAt: number
  /** Poussée, attraction : la carte glisse au sol, sans saut de pion. */
  shoveAt: number
  /** Entrée en jeu d'une invocation : la carte grandit depuis le sol. */
  bornAt: number
}

const newAnim = (): Anim => ({
  attackAt: -10,
  attackDur: 0.4,
  dirX: 0,
  dirZ: 0,
  reach: 0,
  hitAt: -10,
  absorbAt: -10,
  statusAt: -10,
  statusTint: DEBUFF_TINT,
  cast: 0,
  dead: 0,
  phase: Math.random() * 6,
  leapAt: -10,
  shoveAt: -10,
  bornAt: -10,
})

function getAnim(anims: Map<string, Anim>, id: string): Anim {
  let anim = anims.get(id)
  if (!anim) {
    anim = newAnim()
    anims.set(id, anim)
  }
  return anim
}

type Effect = {
  id: number
  kind: 'proj' | 'ring' | 'rise' | 'zone'
  from: [number, number]
  to: [number, number]
  color: string
  at: number
  dur: number
  size: number
  /** Tir qui passe au-dessus d'un rocher : sa courbe monte plus haut que lui. */
  high?: boolean
}
type FloatFx = FxEvent & { id: number; slot: number; delayMs: number }
/** Annonce d'un statut : `stack` range les annonces simultanées d'une unité. */
type TagFx = Affliction & {
  id: number
  stack: number
  delayMs: number
  durMs: number
}

/**
 * Ce que le sol montre d'un statut : un bonus monte en colonne, un malus
 * s'étale en onde, un statut repoussé ne laisse qu'une petite onde grise.
 */
function statusGround(
  af: Affliction,
  at: [number, number],
  start: number,
): Omit<Effect, 'id'> {
  const lands = !af.resisted
  return {
    kind: lands && BUFFS.has(af.status) ? 'rise' : 'ring',
    from: at,
    to: at,
    color: lands ? statusColor(af.status) : RESIST_COLOR,
    at: start,
    dur: 0.7,
    size: lands ? 1.35 : 0.9,
  }
}

// ── Texture d'une carte ──────────────────────────────────────────────────────

const FACE_W = 384
const FACE_H = Math.round((FACE_W * CARD_H) / CARD_W)

function roundRect(
  ctx: CanvasRenderingContext2D,
  inset: number,
  radius: number,
): void {
  ctx.beginPath()
  ctx.roundRect(inset, inset, FACE_W - inset * 2, FACE_H - inset * 2, radius)
}

/**
 * Face de la carte, dessinée comme dans la collection : l'illustration
 * « cover, calée en haut », puis le double filet blanc et ses coins.
 */
function drawCardFace(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
): void {
  ctx.clearRect(0, 0, FACE_W, FACE_H)
  ctx.save()
  roundRect(ctx, 0, 17)
  ctx.clip()
  ctx.fillStyle = '#1b1726'
  ctx.fillRect(0, 0, FACE_W, FACE_H)
  if (img) {
    const scale = Math.max(FACE_W / img.width, FACE_H / img.height)
    const w = img.width * scale
    const h = img.height * scale
    ctx.drawImage(img, (FACE_W - w) / 2, (FACE_H - h) * 0.2, w, h)
  }
  ctx.restore()

  // Double filet blanc et coins.
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  roundRect(ctx, 14, 8)
  ctx.stroke()
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(255,255,255,0.2)'
  roundRect(ctx, 22, 6)
  ctx.stroke()
  ctx.lineWidth = 5
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  const a = 14
  const l = 26
  for (const [x, y, dx, dy] of [
    [a, a, 1, 1],
    [FACE_W - a, a, -1, 1],
    [a, FACE_H - a, 1, -1],
    [FACE_W - a, FACE_H - a, -1, -1],
  ]) {
    ctx.beginPath()
    ctx.moveTo(x, y + dy * l)
    ctx.lineTo(x, y)
    ctx.lineTo(x + dx * l, y)
    ctx.stroke()
  }
}

function useCardTexture(imageUrl: string | null): CanvasTexture {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = FACE_W
    canvas.height = FACE_H
    const tex = new CanvasTexture(canvas)
    tex.colorSpace = SRGBColorSpace
    tex.anisotropy = 4
    return tex
  }, [])
  useEffect(() => () => texture.dispose(), [texture])

  useEffect(() => {
    const ctx = (texture.image as HTMLCanvasElement).getContext('2d')
    if (!ctx) {
      return
    }
    const paint = (img: HTMLImageElement | null) => {
      drawCardFace(ctx, img)
      texture.needsUpdate = true
    }
    paint(null)
    const loader = new ImageLoader().setCrossOrigin('anonymous')
    const sources = [
      imageUrl?.replace(/\.png$/i, '-640.webp'),
      imageUrl,
      placeholderImg,
    ].filter((s): s is string => !!s)
    let cancelled = false
    const tryLoad = (i: number) => {
      const src = sources[i]
      if (!src) {
        return
      }
      loader.load(
        src,
        (img) => {
          if (!cancelled) {
            paint(img)
          }
        },
        undefined,
        () => tryLoad(i + 1),
      )
    }
    tryLoad(0)
    return () => {
      cancelled = true
    }
  }, [imageUrl, texture])
  return texture
}

// ── Cases ────────────────────────────────────────────────────────────────────

type Zone = 'A' | 'B' | null
const ZONE_COLOR = { A: '#f7dfa3', B: '#f4c3cd' } as const
/** Sort de l'unité choisie : sa zone, et la portée de ses attaques. */
const MARK_COLOR = { zone: '#a78bfa', reach: '#ddd6fe' } as const
type Mark = keyof typeof MARK_COLOR | null

function Tile({
  at,
  zone,
  mark,
  neutral,
  placeable,
  onClick,
}: {
  at: Cell
  /** Le camp dont c'est une case de départ. */
  zone: Zone
  mark: Mark
  /** Couleur d'une case hors des camps : celle du thème. */
  neutral: string
  placeable: boolean
  onClick: () => void
}) {
  const [hovered, setHovered] = useState(false)
  const [x, z] = cellWorld(at)
  // Objet three.js, pas un élément DOM : les gestionnaires de pointeur de
  // react-three-fiber passent en objet, la règle a11y du DOM ne s'y applique
  // pas. `stopPropagation` : le rayon traverse tout, seule la case la plus
  // proche de la caméra doit répondre.
  const pointer = placeable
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
      rotation-y={Math.PI / 6}
      receiveShadow
      {...pointer}
    >
      <cylinderGeometry args={[0.95, 0.95, TILE_TOP * 2, 6]} />
      <meshStandardMaterial
        color={
          hovered && placeable
            ? '#fbbf24'
            : mark
              ? MARK_COLOR[mark]
              : zone
                ? ZONE_COLOR[zone]
                : neutral
        }
        roughness={0.85}
      />
    </mesh>
  )
}

// ── Décor : la terre suit la silhouette du plateau, le thème l'habille ───────

/** Un nombre stable dans [0, 1[ pour une case : le décor ne bouge pas. */
const rand = (at: Cell, salt: number) => {
  const n = Math.sin(at.c * 127.1 + at.r * 311.7 + salt * 74.7) * 43758.5453
  return n - Math.floor(n)
}

function Flat({ color }: { color: string }) {
  return <meshStandardMaterial color={color} flatShading roughness={0.9} />
}

/** Ce qui pousse sur le pourtour, bâti de formes simples. */
function Prop({ theme, pick }: { theme: BoardTheme; pick: number }) {
  const [a, b] = theme.propColors
  const color = pick < 0.5 ? a : b
  switch (theme.prop) {
    case 'dead':
      return (
        <>
          <mesh position-y={0.8} castShadow>
            <cylinderGeometry args={[0.07, 0.16, 1.6, 5]} />
            <Flat color={theme.trunk} />
          </mesh>
          <mesh position={[0.28, 1.35, 0]} rotation-z={-0.9} castShadow>
            <cylinderGeometry args={[0.04, 0.07, 0.8, 5]} />
            <Flat color={theme.trunk} />
          </mesh>
          <mesh position={[-0.22, 1.1, 0.1]} rotation-z={0.8} castShadow>
            <cylinderGeometry args={[0.04, 0.06, 0.6, 5]} />
            <Flat color={theme.trunk} />
          </mesh>
          <mesh position={[0.3, 0.12, 0.3]}>
            <dodecahedronGeometry args={[0.16, 0]} />
            <meshBasicMaterial color={b} />
          </mesh>
        </>
      )
    case 'reed':
      return (
        <>
          {[-0.2, 0, 0.22].map((dx, i) => (
            <group key={dx} position={[dx, 0, i * 0.12]}>
              <mesh position-y={0.55 + i * 0.12} castShadow>
                <cylinderGeometry args={[0.03, 0.04, 1.1 + i * 0.24, 4]} />
                <Flat color={theme.trunk} />
              </mesh>
              <mesh position-y={1.15 + i * 0.24} castShadow>
                <icosahedronGeometry args={[0.13, 0]} />
                <Flat color={i === 1 ? b : a} />
              </mesh>
            </group>
          ))}
        </>
      )
    case 'crystal':
      return (
        <>
          <mesh position-y={0.9} scale={[0.4, 1.1, 0.4]} castShadow>
            <octahedronGeometry args={[1, 0]} />
            <Flat color={color} />
          </mesh>
          <mesh
            position={[0.42, 0.45, 0.1]}
            rotation-z={-0.45}
            scale={[0.25, 0.6, 0.25]}
            castShadow
          >
            <octahedronGeometry args={[1, 0]} />
            <Flat color={pick < 0.5 ? b : a} />
          </mesh>
        </>
      )
    case 'pine':
      return (
        <>
          <mesh position-y={0.3} castShadow>
            <cylinderGeometry args={[0.1, 0.14, 0.6, 6]} />
            <Flat color={theme.trunk} />
          </mesh>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position-y={0.9 + i * 0.5} castShadow>
              <coneGeometry args={[0.75 - i * 0.2, 0.8, 6]} />
              <Flat color={i === 2 ? b : a} />
            </mesh>
          ))}
        </>
      )
    case 'cactus':
      return (
        <>
          <mesh position-y={0.8} castShadow>
            <cylinderGeometry args={[0.2, 0.22, 1.6, 6]} />
            <Flat color={theme.trunk} />
          </mesh>
          <mesh position={[0.38, 0.95, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.12, 0.7, 6]} />
            <Flat color={theme.trunk} />
          </mesh>
          <mesh position={[-0.36, 0.7, 0]} castShadow>
            <cylinderGeometry args={[0.11, 0.11, 0.5, 6]} />
            <Flat color={theme.trunk} />
          </mesh>
          <mesh position-y={1.66}>
            <icosahedronGeometry args={[0.12, 0]} />
            <Flat color={b} />
          </mesh>
        </>
      )
    case 'column': {
      // Une colonne sur deux est brisée.
      const height = pick < 0.5 ? 2.2 : 1.1
      return (
        <>
          <mesh position-y={0.1} castShadow>
            <boxGeometry args={[0.8, 0.2, 0.8]} />
            <Flat color={b} />
          </mesh>
          <mesh position-y={0.2 + height / 2} castShadow>
            <cylinderGeometry args={[0.26, 0.3, height, 8]} />
            <Flat color={a} />
          </mesh>
          {pick < 0.5 && (
            <mesh position-y={0.3 + height} castShadow>
              <boxGeometry args={[0.76, 0.2, 0.76]} />
              <Flat color={b} />
            </mesh>
          )}
        </>
      )
    }
    case 'tomb':
      return (
        <>
          <mesh position-y={0.45} castShadow>
            <boxGeometry args={[0.7, 0.9, 0.2]} />
            <Flat color={color} />
          </mesh>
          <mesh position-y={0.9} rotation-x={Math.PI / 2} castShadow>
            <cylinderGeometry
              args={[0.35, 0.35, 0.2, 8, 1, false, 0, Math.PI]}
            />
            <Flat color={color} />
          </mesh>
        </>
      )
    default:
      return (
        <>
          <mesh position-y={0.5} castShadow>
            <cylinderGeometry args={[0.1, 0.16, 1, 6]} />
            <meshStandardMaterial color={theme.trunk} roughness={1} />
          </mesh>
          <mesh position-y={1.45} castShadow>
            <icosahedronGeometry args={[0.8, 0]} />
            <Flat color={color} />
          </mesh>
          <mesh position={[0.3, 2.1, -0.1]} castShadow>
            <icosahedronGeometry args={[0.5, 0]} />
            <Flat color={color} />
          </mesh>
        </>
      )
  }
}

/** L'étendue du thème, la terre sous chaque case, et le décor du pourtour. */
function Scenery({
  theme,
  land,
  rim,
  reach,
}: {
  theme: BoardTheme
  /** Toutes les cases qui portent de la terre, pourtour compris. */
  land: Cell[]
  rim: Cell[]
  /** Rayon du socle. */
  reach: number
}) {
  return (
    <>
      {/* L'étendue du thème (eau, lave, herbe) déborde largement de la vue :
          on n'en voit jamais le bord. */}
      <mesh position-y={-0.63} rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[reach * GAP_SPREAD, 6]} />
        {theme.gapGlows ? (
          <meshBasicMaterial color={theme.gap} />
        ) : (
          <meshStandardMaterial color={theme.gap} roughness={1} />
        )}
      </mesh>
      {land.map((at) => {
        const [x, z] = cellWorld(at)
        return (
          <mesh
            key={cellId(at)}
            position={[x, -0.43, z]}
            rotation-y={Math.PI / 6}
            receiveShadow
          >
            <cylinderGeometry args={[1.02, 1.02, 0.6, 6]} />
            <meshStandardMaterial color={theme.land} roughness={1} />
          </mesh>
        )
      })}
      {rim.map((at) => {
        const [x, z] = cellWorld(at)
        const pick = rand(at, 1)
        // Du côté de la caméra, rien de haut : le décor cacherait le plateau.
        const tall = z - x < 1 && rand(at, 2) < 0.65
        if (!tall && rand(at, 3) > 0.4) {
          return null
        }
        return tall ? (
          <group
            key={cellId(at)}
            position={[x, -0.13, z]}
            rotation-y={pick * 6}
            scale={0.85 + pick * 0.35}
          >
            <Prop theme={theme} pick={pick} />
          </group>
        ) : (
          <mesh key={cellId(at)} position={[x, -0.05, z]} castShadow>
            <dodecahedronGeometry args={[0.2 + pick * 0.2, 0]} />
            <Flat color={theme.rock} />
          </mesh>
        )
      })}
    </>
  )
}

// Un empilement plus haut qu'une carte : l'obstacle se lit même derrière une
// unité. [x, y, z, rayon, rotation]
const BOULDERS: [number, number, number, number, number][] = [
  [-0.05, 0.72, 0, 0.8, 0.6],
  [0.12, 1.62, -0.08, 0.52, 1.4],
  [0.46, 0.38, 0.4, 0.36, 1.9],
]

function Blocker({ theme }: { theme: BoardTheme }) {
  switch (theme.obstacle) {
    case 'crystal':
      return (
        <>
          <mesh position-y={1.1} scale={[0.5, 1.2, 0.5]} castShadow>
            <octahedronGeometry args={[1, 0]} />
            <Flat color={theme.rock} />
          </mesh>
          <mesh
            position={[0.45, 0.6, 0.2]}
            rotation-z={-0.5}
            scale={[0.3, 0.75, 0.3]}
            castShadow
          >
            <octahedronGeometry args={[1, 0]} />
            <Flat color={theme.propColors[1]} />
          </mesh>
          <mesh
            position={[-0.4, 0.5, -0.15]}
            rotation-z={0.5}
            scale={[0.26, 0.6, 0.26]}
            castShadow
          >
            <octahedronGeometry args={[1, 0]} />
            <Flat color={theme.rock} />
          </mesh>
        </>
      )
    case 'ice':
      return (
        <>
          <mesh position-y={0.7} rotation-y={0.4} castShadow>
            <boxGeometry args={[1.05, 1.2, 0.95]} />
            <Flat color={theme.rock} />
          </mesh>
          <mesh position={[0.1, 1.6, 0]} rotation-y={1} castShadow>
            <boxGeometry args={[0.65, 0.7, 0.6]} />
            <Flat color={theme.rock} />
          </mesh>
        </>
      )
    case 'pillar':
      return (
        <>
          <mesh position-y={0.25} castShadow>
            <boxGeometry args={[1.1, 0.3, 1.1]} />
            <Flat color={theme.propColors[1]} />
          </mesh>
          <mesh position-y={1.15} castShadow>
            <cylinderGeometry args={[0.38, 0.44, 1.6, 8]} />
            <Flat color={theme.rock} />
          </mesh>
          <mesh position={[0.5, 0.3, 0.45]} rotation-z={1.3} castShadow>
            <cylinderGeometry args={[0.3, 0.3, 0.6, 8]} />
            <Flat color={theme.rock} />
          </mesh>
        </>
      )
    case 'stele':
      return (
        <>
          <mesh position-y={1} rotation-y={0.5} castShadow>
            <boxGeometry args={[0.9, 1.9, 0.35]} />
            <Flat color={theme.rock} />
          </mesh>
          <mesh position={[0.4, 0.3, 0.4]} castShadow>
            <dodecahedronGeometry args={[0.32, 0]} />
            <Flat color={theme.propColors[1]} />
          </mesh>
        </>
      )
    default:
      return (
        <>
          {BOULDERS.map(([bx, by, bz, radius, turn]) => (
            <mesh
              key={radius}
              position={[bx, by, bz]}
              rotation-y={turn}
              castShadow
            >
              <dodecahedronGeometry args={[radius, 0]} />
              <Flat color={theme.rock} />
            </mesh>
          ))}
        </>
      )
  }
}

/** Une case bloquée : un obstacle sur sa dalle, que personne ne traverse. */
function Obstacle({ at, theme }: { at: Cell; theme: BoardTheme }) {
  const [x, z] = cellWorld(at)
  return (
    <group position={[x, 0, z]}>
      <mesh rotation-y={Math.PI / 6} receiveShadow>
        <cylinderGeometry args={[0.95, 0.95, TILE_TOP * 2, 6]} />
        <meshStandardMaterial color={theme.slab} roughness={1} />
      </mesh>
      <Blocker theme={theme} />
    </group>
  )
}

// ── Unité : une carte dressée ────────────────────────────────────────────────

const FLOAT_STYLE: Record<FxEvent['kind'], { color: string; stroke: string }> =
  {
    damage: { color: '#ffffff', stroke: '#be123c' },
    absorb: { color: '#e0f2fe', stroke: '#0369a1' },
    heal: { color: '#d1fae5', stroke: '#047857' },
    shield: { color: '#e0f2fe', stroke: '#0369a1' },
  }
const FLOAT_ICON = { heal: HeartPulse, shield: Shield, absorb: ShieldOff }

function floatSize(fx: FloatFx): string {
  if (fx.big) {
    return 'text-[30px]'
  }
  return fx.crit ? 'text-[24px]' : 'text-[18px]'
}

function FloatLabel({ fx }: { fx: FloatFx }) {
  const style = fx.crit
    ? { color: '#fde68a', stroke: '#92400e' }
    : FLOAT_STYLE[fx.kind]
  const Icon = fx.kind === 'damage' ? null : FLOAT_ICON[fx.kind]
  const gains = fx.kind === 'heal' || fx.kind === 'shield'
  return (
    <span
      className={cn(
        'absolute bottom-full left-1/2 inline-flex items-center gap-0.5 whitespace-nowrap font-display font-extrabold tabular-nums',
        floatSize(fx),
      )}
      style={{
        color: style.color,
        WebkitTextStroke: `4px ${style.stroke}`,
        paintOrder: 'stroke fill',
        marginLeft: (fx.slot - 1) * 26,
        animation: `gridPop 1200ms ${fx.delayMs}ms ease-out both`,
      }}
    >
      {Icon && (
        <Icon
          className="h-[0.7em] w-[0.7em]"
          style={{ color: style.stroke }}
          strokeWidth={3}
        />
      )}
      {gains ? '+' : '-'}
      {fx.value}
      {fx.crit && '!'}
    </span>
  )
}

/**
 * Le statut posé s'annonce en tampon sur la carte, sous sa jauge, puis remonte
 * se ranger dans sa pastille : on voit ce qui vient d'arriver, et où le retrouver.
 */
function StatusTag({ tag }: { tag: TagFx }) {
  const { t } = useTranslation('combat')
  const [Icon, Trend] = STATUS_ICON[tag.status] ?? [CircleHelp]
  const tone = tag.resisted ? RESIST_COLOR : statusColor(tag.status)
  const label = t(`grid.status.${tag.status}`, tag.status)
  return (
    <span
      className={cn(
        'grid-stamp absolute top-full left-1/2 flex items-center gap-1 whitespace-nowrap rounded-full border-2 border-white py-0.5 pr-2 pl-0.5 font-display text-[13px] leading-none font-extrabold text-white shadow-[0_3px_10px_rgba(27,23,38,0.45)]',
        tag.resisted && 'resisted',
      )}
      style={{
        backgroundColor: tone,
        marginTop: 26 + tag.stack * 25,
        animationDelay: `${tag.delayMs}ms`,
        animationDuration: `${tag.durMs}ms`,
      }}
    >
      <span
        className="flex h-[18px] items-center justify-center rounded-full bg-white px-[3px]"
        style={{ color: tone }}
      >
        <Icon className="h-3 w-3" strokeWidth={3} />
        {Trend && <Trend className="-ml-px h-3 w-3" strokeWidth={3.5} />}
      </span>
      {tag.resisted ? (
        <>
          <span className="line-through decoration-2 opacity-70">{label}</span>
          {t('grid.resisted')}
        </>
      ) : (
        label
      )}
    </span>
  )
}

function UnitHud({
  fighter,
  floats,
  tags,
  placing,
}: {
  fighter: Fighter
  floats: FloatFx[]
  tags: TagFx[]
  placing: boolean
}) {
  const { t } = useTranslation('combat')
  // Archétype dans une pastille à la couleur de l'élément.
  const Icon = ARCHETYPE_ICONS[fighter.archetype]
  const badge = (
    <span
      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white text-white shadow-[0_2px_6px_rgba(27,23,38,0.35)]"
      style={{ backgroundColor: elementColor(fighter) }}
    >
      <Icon className="h-3 w-3" strokeWidth={2.5} />
    </span>
  )
  // Au placement, rien ne se joue encore : on montre le niveau, pas les PV.
  if (placing) {
    return (
      <div className="flex items-center gap-1">
        {badge}
        {/* Un monstre n'a pas de niveau : sa pastille suffit. */}
        {fighter.level !== undefined && (
          <div className="whitespace-nowrap rounded-full border border-white bg-[#1b1726] px-2 py-0.5 font-display text-[11px] font-extrabold text-white shadow-[0_2px_6px_rgba(27,23,38,0.35)]">
            {t('grid.level', { level: fighter.level })}
          </div>
        )}
      </div>
    )
  }
  // Le bouclier se lit déjà sur la barre de PV : pas de pastille pour lui.
  const chips = fighter.statuses.filter((st) => st.id !== 'SHIELD')
  // Le bouclier prolonge la barre : PV et bouclier partagent la même échelle.
  const scale = Math.max(fighter.maxHp, fighter.hp + fighter.shield)
  return (
    <div className="relative flex w-[5.5rem] items-center gap-1">
      {floats.map((fx) => (
        <FloatLabel key={fx.id} fx={fx} />
      ))}
      {tags.map((tag) => (
        <StatusTag key={tag.id} tag={tag} />
      ))}
      {fighter.alive && chips.some((s) => s.id === 'TAUNT') && (
        // La provocation change la cible : elle se lit de loin, pas en pastille.
        <span
          className="absolute bottom-full left-1/2 mb-1 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-white px-1.5 py-px font-display text-[10px] font-extrabold whitespace-nowrap text-white shadow-[0_2px_6px_rgba(27,23,38,0.4)]"
          style={{ backgroundColor: TAUNT_COLOR }}
        >
          <Megaphone className="h-[10px] w-[10px]" strokeWidth={2.75} />
          {t('grid.status.TAUNT')}
        </span>
      )}
      {fighter.alive && chips.length > 0 && (
        <div className="absolute top-full left-0 mt-0.5 flex w-max max-w-[6rem] flex-wrap gap-0.5">
          {chips.map((s) => {
            const [StatusIcon, Trend] = STATUS_ICON[s.id] ?? [CircleHelp]
            return (
              // Clé par échéance : un statut reposé rejoue son entrée.
              <span
                key={`${s.id}:${s.until}`}
                role="img"
                aria-label={t(`grid.status.${s.id}`, s.id)}
                className="grid-chip flex h-[17px] items-center rounded-[5px] border border-white px-[2px] text-white shadow-[0_1px_3px_rgba(27,23,38,0.35)]"
                style={{ backgroundColor: statusColor(s.id) }}
              >
                <StatusIcon className="h-[11px] w-[11px]" strokeWidth={2.75} />
                {Trend && (
                  <Trend
                    className="-ml-px h-[10px] w-[10px]"
                    strokeWidth={3.5}
                  />
                )}
              </span>
            )
          })}
        </div>
      )}
      {fighter.alive && badge}
      {fighter.alive && (
        <div className="flex min-w-0 flex-1 flex-col gap-px rounded-[5px] bg-[#1b1726] p-[2px] shadow-[0_2px_6px_rgba(27,23,38,0.35)]">
          <div className="flex h-[7px] overflow-hidden rounded-[3px] bg-white/15">
            <div
              className="h-full transition-[width] duration-300"
              style={{
                width: `${(fighter.hp / scale) * 100}%`,
                backgroundColor: SIDE_COLOR[fighter.side],
              }}
            />
            <div
              className="h-full transition-[width] duration-300"
              style={{
                width: `${(fighter.shield / scale) * 100}%`,
                backgroundColor: SHIELD_COLOR,
              }}
            />
          </div>
          <div className="h-[3px] overflow-hidden rounded-[2px] bg-white/15">
            <div
              className={cn(
                'h-full bg-primary transition-[width] duration-300',
                fighter.energy >= 100 && 'bg-white',
              )}
              style={{ width: `${fighter.energy}%` }}
            />
          </div>
        </div>
      )}
    </div>
  )
}

function UnitStats({ stats }: { stats: CardStats }) {
  return (
    <div className="absolute top-0 left-full ml-2 flex flex-col gap-0.5 rounded-md border border-border bg-card px-2 py-1 shadow-[0_2px_6px_rgba(27,23,38,0.35)]">
      {STAT_DEFS.map(({ key, color }) => {
        const Icon = STAT_ICONS[key]
        return (
          <span
            key={key}
            className="flex items-center gap-1 font-display text-[11px] font-extrabold whitespace-nowrap text-text tabular-nums"
          >
            <Icon
              className="h-3 w-3"
              style={{ color }}
              fill="currentColor"
              strokeWidth={2.5}
            />
            {stats[key].toLocaleString()}
          </span>
        )
      })}
    </div>
  )
}

function UnitPiece({
  fighter,
  anim,
  casting,
  selected,
  placing,
  tickMs,
  floats,
  tags,
  onClick,
}: {
  fighter: Fighter
  anim: Anim
  casting: boolean
  selected: boolean
  placing: boolean
  tickMs: number
  floats: FloatFx[]
  tags: TagFx[]
  onClick?: () => void
}) {
  const root = useRef<Group>(null)
  const body = useRef<Group>(null)
  const tilt = useRef<Group>(null)
  const art = useRef<MeshBasicMaterial>(null)
  const bubble = useRef<MeshBasicMaterial>(null)
  const light = useRef<PointLight>(null)
  const texture = useCardTexture(fighter.imageUrl)
  const element = elementColor(fighter)
  const size = fighter.boss ? BOSS_SCALE : 1

  // Posée une seule fois sur sa case : ensuite c'est useFrame qui la déplace,
  // sinon un échange de cartes la téléporterait au lieu de l'animer.
  const spawn = useRef(cellWorld(fighter))
  const path = useRef<Point[]>([])
  useLayoutEffect(() => {
    root.current?.position.set(spawn.current[0], TILE_TOP, spawn.current[1])
  }, [])

  useFrame((_, dt) => {
    const g = root.current
    const b = body.current
    const t = tilt.current
    if (!(g && b && t)) {
      return
    }
    const now = nowSec()
    const ease = (rate: number) => 1 - Math.exp(-dt * rate)

    // Déplacement : glisse de case en case, avec un petit saut de pion.
    const leaping = now - anim.leapAt < LEAP_SEC
    path.current = followPath(
      path.current,
      [g.position.x, g.position.z],
      cellWorld(fighter),
      leaping,
    )
    const [tx, tz] = path.current[0]
    // Un bond prend son temps : c'est l'arc qu'on doit voir, pas l'arrivée.
    // En retard de plusieurs cases, l'unité presse le pas.
    const k = ease(
      leaping ? 5 : Math.min(14, 3200 / tickMs) * path.current.length,
    )
    g.position.x += (tx - g.position.x) * k
    g.position.z += (tz - g.position.z) * k
    const dist = Math.hypot(tx - g.position.x, tz - g.position.z)
    const shoved = now - anim.shoveAt < 0.5
    const hop = leaping
      ? Math.sin(Math.min(1, dist / 5) * Math.PI) * 2.4
      : shoved
        ? 0
        : Math.sin(Math.min(1, dist / 1.7) * Math.PI) * 0.45

    anim.cast += ((casting ? 1 : 0) - anim.cast) * ease(7)
    anim.dead += ((fighter.alive ? 0 : 1) - anim.dead) * ease(5)

    const attack = pulse(now, anim.attackAt, anim.attackDur)
    const lunge = attack < 0 ? 0 : Math.sin(attack * Math.PI) * anim.reach
    const hit = pulse(now, anim.hitAt, 0.35)
    const shake = hit < 0 ? 0 : Math.sin(hit * 40) * 0.08 * (1 - hit)
    const lift = anim.cast * 0.9 + (selected ? 0.35 : 0)

    b.position.set(
      anim.dirX * lunge + shake * FACE_COS,
      hop + lift + Math.sin(now * 2 + anim.phase) * 0.03,
      anim.dirZ * lunge - shake * FACE_SIN,
    )
    // Penchée dans le sens du coup, vue de la caméra ; tombe en arrière à la mort.
    const sideways = anim.dirX * FACE_COS - anim.dirZ * FACE_SIN
    t.rotation.x = -0.08 - anim.dead * 1.3
    t.rotation.z = -sideways * lunge * 0.35
    // La carte tombée s'efface en rétrécissant plutôt qu'en transparence.
    const gone = Math.min(1, Math.max(0, (anim.dead - 0.75) * 4))
    const born = Math.min(1, (now - anim.bornAt) / 0.45)
    t.scale.setScalar(
      size * (1 + anim.cast * 0.3 + (selected ? 0.1 : 0)) * (1 - gone) * born,
    )

    // Coup reçu : l'illustration vire brièvement au rouge.
    if (art.current?.map) {
      art.current.color.set('#fff')
      const marked = pulse(now, anim.statusAt, 0.6)
      if (hit >= 0) {
        art.current.color.lerp(HIT_TINT, 1 - hit)
      } else if (marked >= 0) {
        art.current.color.lerp(anim.statusTint, (1 - marked) * 0.75)
      }
    }
    if (light.current) {
      light.current.intensity = anim.cast * 25
    }
    if (bubble.current) {
      const absorb = pulse(now, anim.absorbAt, 0.4)
      bubble.current.opacity =
        fighter.shield > 0 ? 0.22 + (absorb < 0 ? 0 : (1 - absorb) * 0.5) : 0
    }
  })

  const width = useThree((state) => state.size.width)
  const hudScale = Math.min(1, Math.max(0.5, width / HUD_FULL_WIDTH))

  // Survol d'une de nos cartes : ses stats au-dessus de sa jauge.
  const [hovered, setHovered] = useState(false)
  const stats = fighter.side === 'A' ? fighter.stats : undefined
  const pick = {
    ...(onClick && {
      onClick: (e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation()
        onClick()
      },
    }),
    ...(stats && {
      onPointerOver: (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        setHovered(true)
      },
      onPointerOut: () => setHovered(false),
    }),
  }

  return (
    <group ref={root}>
      <mesh
        rotation-x={-Math.PI / 2}
        position-y={0.012}
        visible={fighter.alive}
      >
        <ringGeometry args={[0.6, 0.8, 6]} />
        <meshBasicMaterial
          color={selected ? '#f59e0b' : SIDE_COLOR[fighter.side]}
        />
      </mesh>
      <group ref={body}>
        {/* Seule la carte se clique : la bulle du bouclier, invisible et plus
            large qu'elle, cacherait les cases de derrière. */}
        <group rotation-y={FACING} {...pick}>
          <group ref={tilt}>
            {fighter.turret ? (
              <mesh position-y={0.85} castShadow>
                <octahedronGeometry args={[0.6, 0]} />
                <meshStandardMaterial color={element} flatShading />
              </mesh>
            ) : (
              <mesh
                position-x={-CARD_W / 2}
                scale={[CARD_W, CARD_H, 1]}
                castShadow
              >
                <shapeGeometry args={[CARD_SHAPE]} />
                <meshBasicMaterial
                  ref={art}
                  map={texture}
                  transparent
                  side={DoubleSide}
                />
              </mesh>
            )}
          </group>
        </group>
        <mesh position-y={CARD_H / 2} rotation-y={Math.PI / 6}>
          <cylinderGeometry args={[0.95, 0.95, CARD_H + 0.3, 6, 1, true]} />
          <meshBasicMaterial
            ref={bubble}
            color={SHIELD_COLOR}
            transparent
            opacity={0}
            depthWrite={false}
            side={DoubleSide}
          />
        </mesh>
        <pointLight
          ref={light}
          position={[-0.7, 1, 0.7]}
          color={element}
          intensity={0}
          distance={7}
        />
      </group>
      <Html
        center
        position={[0, CARD_H * size + 0.45, 0]}
        zIndexRange={[30, 0]}
        style={{ pointerEvents: 'none' }}
      >
        {/* L'habillage suit l'échelle du plateau : sur un petit écran les
            jauges ne doivent pas recouvrir les cartes voisines. */}
        <div style={{ transform: `scale(${hudScale})` }}>
          <UnitHud
            fighter={fighter}
            floats={floats}
            tags={tags}
            placing={placing}
          />
        </div>
      </Html>
      {/* Une étiquette à part, au-dessus de tout l'habillage : drei ne recalcule
          le z-index qu'au déplacement, celle-ci naît donc devant les autres. */}
      {hovered && stats && fighter.alive && (
        <Html
          center
          position={[0, CARD_H * size + 0.45, 0]}
          zIndexRange={[40, 40]}
          style={{ pointerEvents: 'none' }}
        >
          <div style={{ transform: `scale(${hudScale})` }}>
            {/* La place de la jauge : la fiche se range à sa droite. */}
            <div className="relative h-5 w-[5.5rem]">
              <UnitStats stats={stats} />
            </div>
          </div>
        </Html>
      )}
    </group>
  )
}

// ── Provocation ──────────────────────────────────────────────────────────────

/** Un trait tendu au sol entre chaque unité provoquée et celle qui la force à la viser. */
function TauntLinks({ fighters }: { fighters: Fighter[] }) {
  return fighters.flatMap((f) => {
    const taunt = f.alive && f.statuses.find((s) => s.id === 'TAUNT')
    const by = taunt && fighters.find((o) => o.id === taunt.source && o.alive)
    if (!by) {
      return []
    }
    const [ax, az] = cellWorld(f)
    const [bx, bz] = cellWorld(by)
    return (
      <Line
        key={f.id}
        points={[
          [ax, TILE_TOP + 0.06, az],
          [bx, TILE_TOP + 0.06, bz],
        ]}
        color={TAUNT_COLOR}
        lineWidth={4}
        dashed
        dashSize={0.35}
        gapSize={0.2}
        transparent
        opacity={0.9}
      />
    )
  })
}

// ── Effets de sorts ──────────────────────────────────────────────────────────

function EffectView({ fx }: { fx: Effect }) {
  const mesh = useRef<Mesh>(null)
  const mat = useRef<MeshBasicMaterial>(null)
  const color = useMemo(() => new Color(fx.color), [fx.color])
  // Démonté à la fin : une traînée de projectile arrêté resterait à l'écran.
  const [done, setDone] = useState(false)

  useFrame(() => {
    const m = mesh.current
    if (!m) {
      return
    }
    const now = nowSec()
    if (now > fx.at + fx.dur) {
      setDone(true)
      return
    }
    const t = pulse(now, fx.at, fx.dur)
    m.visible = t >= 0
    if (t < 0) {
      return
    }
    if (fx.kind === 'proj') {
      m.position.set(
        fx.from[0] + (fx.to[0] - fx.from[0]) * t,
        1.1 + Math.sin(t * Math.PI) * (fx.high ? 2.8 : 0.9),
        fx.from[1] + (fx.to[1] - fx.from[1]) * t,
      )
      return
    }
    if (fx.kind === 'zone') {
      m.position.set(fx.to[0], TILE_TOP + 0.02, fx.to[1])
      if (mat.current) {
        mat.current.opacity = Math.sin(t * Math.PI) * 0.6
      }
      return
    }
    const rising = fx.kind === 'rise'
    m.position.set(fx.to[0], rising ? 0.3 + t * 1.7 : TILE_TOP + 0.03, fx.to[1])
    m.scale.setScalar(fx.size * (rising ? 1 - t * 0.25 : 0.5 + t * 1.6))
    if (mat.current) {
      mat.current.opacity = 1 - t * t
    }
  })

  if (done) {
    return null
  }
  if (fx.kind === 'proj') {
    return (
      <Trail
        width={fx.size * 3}
        length={3}
        color={color}
        attenuation={(w) => w * w}
      >
        <mesh ref={mesh}>
          <sphereGeometry args={[fx.size, 16, 16]} />
          <meshBasicMaterial color={color} />
        </mesh>
      </Trail>
    )
  }
  if (fx.kind === 'zone') {
    return (
      <mesh ref={mesh} rotation-x={-Math.PI / 2} visible={false}>
        <circleGeometry args={[0.88, 6]} />
        <meshBasicMaterial
          ref={mat}
          color={color}
          transparent
          depthWrite={false}
        />
      </mesh>
    )
  }
  return (
    <mesh ref={mesh} rotation-x={-Math.PI / 2} visible={false}>
      <ringGeometry args={[fx.size > 2 ? 0.74 : 0.62, 0.8, 64]} />
      <meshBasicMaterial
        ref={mat}
        color={color}
        transparent
        depthWrite={false}
        side={DoubleSide}
      />
    </mesh>
  )
}

// ── Caméra : isométrique et fixe, cadrée une fois sur le plateau ─────────────

function IsoCamera({
  shakeAt,
  fit,
}: {
  shakeAt: { current: number }
  /** Facteur de cadrage : sous 1 pour un grand plateau, au-dessus pour un petit. */
  fit: number
}) {
  const view = usePinchZoom()
  useFrame(({ camera, size }) => {
    camera.position.copy(CAM_POS)
    // Seul mouvement automatique : une brève secousse latérale quand un ultime touche.
    const shake = pulse(nowSec(), shakeAt.current, 0.3)
    if (shake >= 0) {
      const s = Math.sin(shake * 50) * 0.1 * (1 - shake)
      camera.position.x += s
      camera.position.z += s
    }
    const base = Math.min(size.width / VIEW_W, size.height / VIEW_H) * fit
    const { scale, x, y } = view.current
    const zoom = base * scale
    camera.zoom = zoom
    camera.lookAt(CAM_LOOK)
    // Le plateau remonte dans le cadre : le bas de l'écran porte les cartes du
    // joueur, et un écran plus haut que le plateau ne laisse pas de vide en haut.
    const spare = Math.max(0, size.height - (VIEW_H / fit) * base)
    const lift = size.height * LIFT + spare * 0.3
    view.anchor = [size.width / 2, size.height / 2 - lift]
    view.size = [size.width, size.height]
    // Le zoom à deux doigts grossit autour du point ci-dessus, puis décale.
    camera.translateY(-(lift - y) / zoom)
    camera.translateX(-x / zoom)
    // Reculée sur son axe (vue orthographique : rien ne change de taille), pour
    // que le sol au bas d'un écran haut ne passe pas derrière la caméra.
    camera.translateZ(CAM_BACK)
    camera.updateProjectionMatrix()
  })
  return null
}

/**
 * Pincer à deux doigts zoome sur le plateau, les glisser le déplace ; à la
 * souris, la molette zoome vers le curseur. Un doigt seul garde son rôle
 * (toucher une case, faire défiler la page) ; un geste à deux doigts ne vaut
 * jamais toucher une case.
 */
function usePinchZoom() {
  const el = useThree((s) => s.gl.domElement)
  const [state] = useState(() => ({
    current: { scale: 1, x: 0, y: 0 } as PinchView,
    anchor: [0, 0] as Point,
    size: [1, 1] as Point,
  }))
  useEffect(() => {
    const touches = new Map<number, Point>()
    let start: { view: PinchView; mid: Point; dist: number } | null = null
    // Vrai du deuxième doigt posé jusqu'au dernier levé.
    let pinching = false
    const local = (e: MouseEvent): Point => {
      const r = el.getBoundingClientRect()
      return [e.clientX - r.left, e.clientY - r.top]
    }
    const measure = () => {
      const [a, b] = [...touches.values()]
      return {
        mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as Point,
        dist: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])),
      }
    }
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') {
        return
      }
      touches.set(e.pointerId, local(e))
      if (touches.size === 2) {
        pinching = true
        start = { view: state.current, ...measure() }
      }
      if (pinching) {
        e.stopPropagation()
      }
    }
    const move = (e: PointerEvent) => {
      if (!touches.has(e.pointerId)) {
        return
      }
      touches.set(e.pointerId, local(e))
      if (!pinching) {
        return
      }
      e.stopPropagation()
      if (start && touches.size === 2) {
        state.current = pinchView(
          start.view,
          start,
          measure(),
          state.anchor,
          state.size,
        )
      }
    }
    const up = (e: PointerEvent) => {
      if (!touches.delete(e.pointerId)) {
        return
      }
      if (pinching) {
        e.stopPropagation()
      }
      start = null
      if (touches.size === 0) {
        pinching = false
      }
    }
    const wheel = (e: WheelEvent) => {
      // Chrome et Edge livrent le pincement du trackpad en molette avec Ctrl, à
      // petits pas : il zoome toujours le plateau, jamais la page.
      const pinch = e.ctrlKey
      // En vue normale, descendre fait défiler la page comme ailleurs.
      if (!pinch && state.current.scale <= 1 && e.deltaY > 0) {
        return
      }
      e.preventDefault()
      // Molette en lignes (Firefox) : ramenée en pixels.
      const delta = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY
      const at = local(e)
      state.current = pinchView(
        state.current,
        { mid: at, dist: 1 },
        { mid: at, dist: Math.exp(-delta * (pinch ? 0.01 : 0.002)) },
        state.anchor,
        state.size,
      )
    }
    // En capture sur le canevas : les gestes à deux doigts n'atteignent pas
    // les cases, dont les écouteurs sont sur le conteneur.
    const opts = { capture: true }
    el.addEventListener('pointerdown', down, opts)
    el.addEventListener('pointermove', move, opts)
    el.addEventListener('pointerup', up, opts)
    el.addEventListener('pointercancel', up, opts)
    el.addEventListener('wheel', wheel, { passive: false })
    // Le navigateur garde le défilement à un doigt mais laisse le pincement.
    el.style.touchAction = 'pan-x pan-y'
    return () => {
      el.removeEventListener('pointerdown', down, opts)
      el.removeEventListener('pointermove', move, opts)
      el.removeEventListener('pointerup', up, opts)
      el.removeEventListener('pointercancel', up, opts)
      el.removeEventListener('wheel', wheel)
    }
  }, [el, state])
  return state
}

// ── Scène ────────────────────────────────────────────────────────────────────

type Props = {
  /** Le plateau joué : ses cases bloquées portent un rocher. */
  board: GridBoard
  fighters: Fighter[]
  frame: { tick: number; fx: TickFx | null }
  tickMs: number
  placing: boolean
  selected: string | null
  casting: Fighter | null
  onCellClick: (at: Cell) => void
  /** Cases teintées par le sort de l'unité choisie, en `cellId`. */
  marks?: { reach: Set<string>; zone: Set<string> }
  /** Appelé quand le canevas est prêt à dessiner. */
  onReady?: () => void
}

export function GridBattleScene({
  board,
  fighters,
  frame,
  tickMs,
  placing,
  selected,
  casting,
  onCellClick,
  marks,
  onReady,
}: Props) {
  const anims = useRef(new Map<string, Anim>())
  const nextId = useRef(0)
  const shakeAt = useRef(-10)
  const slots = useRef<Record<string, number>>({})
  const [effects, setEffects] = useState<Effect[]>([])
  const [floats, setFloats] = useState<FloatFx[]>([])
  const [tags, setTags] = useState<TagFx[]>([])
  const cells = useMemo(() => boardCells(board), [board])
  const obstacles = useMemo(() => obstacleCells(board), [board])
  const theme = themeOf(board.theme)
  const layout = useMemo(() => {
    const rim = rimCells(board)
    const land = [...cells, ...obstacles, ...rim]
    // Le socle déborde du terrain ; la vue se règle sur lui.
    const reach =
      Math.max(...land.map((at) => Math.hypot(...cellWorld(at)))) + SOCLE_MARGIN
    return {
      rim,
      land,
      reach,
      fit: Math.min(MAX_FIT, BASE_REACH / reach),
      zoneA: deployIds(board, 'A'),
      zoneB: deployIds(board, 'B'),
    }
  }, [board, cells, obstacles])

  // Traduit les effets du pas de temps en animations, sorts et nombres.
  // `frame` change d'identité à chaque pas de temps, `fighters` est stable
  // pendant un combat : l'effet joue donc une fois par pas.
  useEffect(() => {
    const fx = frame.fx
    if (!fx) {
      setEffects((prev) => (prev.length > 0 ? [] : prev))
      setFloats((prev) => (prev.length > 0 ? [] : prev))
      setTags((prev) => (prev.length > 0 ? [] : prev))
      return
    }
    const animOf = (id: string) => getAnim(anims.current, id)
    const now = nowSec()
    // Les gestes durent plus qu'un pas de temps : c'est ce qui lie les coups.
    const beat = Math.max(0.18, (tickMs / 1000) * 1.1)
    const byId = (id: string) => fighters.find((f) => f.id === id)
    const rocks = obstacles.map(cellWorld)
    const spawned: Effect[] = []
    const delays: Record<string, number> = {}
    const add = (e: Omit<Effect, 'id'>) =>
      spawned.push({ ...e, id: nextId.current++ })

    for (const hit of fx.hits) {
      const from = byId(hit.from)
      const to = byId(hit.to)
      if (!(from && to)) {
        continue
      }
      const a = cellWorld(from)
      const b = cellWorld(to)
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const anim = animOf(from.id)
      anim.attackAt = now
      anim.attackDur = beat
      anim.dirX = (b[0] - a[0]) / len
      anim.dirZ = (b[1] - a[1]) / len
      anim.reach = hit.ranged ? -0.2 : hit.ult ? 1 : 0.6
      const travel = hit.ranged ? beat * 0.7 : beat * 0.4
      delays[to.id] = travel
      if (hit.ranged) {
        add({
          kind: 'proj',
          from: a,
          to: b,
          color: elementColor(from),
          at: now,
          dur: travel,
          size: hit.ult ? 0.3 : 0.16,
          high: passesOver(a, b, rocks),
        })
      }
      if (hit.ult) {
        shakeAt.current = now + travel
      }
    }

    // Sorts de zone : les cases couvertes s'allument à la couleur du lanceur.
    for (const zone of fx.zones) {
      const caster = byId(zone.caster)
      for (const at of zone.cells) {
        const to = cellWorld(at)
        add({
          kind: 'zone',
          from: to,
          to,
          color: caster ? elementColor(caster) : HIT_COLOR,
          // La zone part du lanceur : chaque case s'allume à son tour, de
          // la plus proche à la plus lointaine.
          at: now + (caster ? hexDist(caster, at) * ZONE_WAVE : 0),
          dur: 0.9,
          size: 1,
        })
      }
    }
    for (const shove of fx.shoves) {
      const moved = byId(shove.id)
      if (!moved) {
        continue
      }
      const to = cellWorld(moved)
      const anim = animOf(moved.id)
      // Un échange de places n'a pas de trajet : en arc, comme un bond, pour
      // passer au-dessus d'un rocher plutôt qu'au travers.
      if (shove.kind === 'LEAP' || shove.kind === 'SWAP') {
        anim.leapAt = now
        // L'onde part quand la carte retombe.
        add({
          kind: 'ring',
          from: to,
          to,
          color: elementColor(moved),
          at: now + LEAP_SEC * 0.8,
          dur: 0.5,
          size: 1.5,
        })
      } else {
        anim.shoveAt = now
        anim.hitAt = now
        add({
          kind: 'ring',
          from: to,
          to,
          color: DUST_COLOR,
          at: now + 0.15,
          dur: 0.5,
          size: 1.1,
        })
      }
    }
    for (const id of fx.arrivals) {
      const arrived = byId(id)
      if (!arrived) {
        continue
      }
      const to = cellWorld(arrived)
      animOf(id).bornAt = now
      const base = { from: to, to, color: ARRIVAL_COLOR, at: now }
      add({ ...base, kind: 'ring', dur: 0.7, size: 1.6 })
      add({ ...base, kind: 'rise', dur: 0.9, size: 1.2 })
    }
    for (const id of fx.blasts) {
      const hit = byId(id)
      if (!hit) {
        continue
      }
      const to = cellWorld(hit)
      add({
        kind: 'ring',
        from: to,
        to,
        color: BLAST_COLOR,
        at: now,
        dur: 0.6,
        size: 2.4,
      })
      shakeAt.current = now
    }

    const labels = fx.events.map((ev): FloatFx => {
      const delay = delays[ev.target] ?? 0.1
      const target = byId(ev.target)
      const at = target ? cellWorld(target) : ([0, 0] as [number, number])
      const ring = { from: at, to: at, at: now + delay, size: ev.big ? 1.7 : 1 }
      if (ev.kind === 'damage') {
        animOf(ev.target).hitAt = now + delay
        add({ ...ring, kind: 'ring', color: HIT_COLOR, dur: 0.45 })
      } else if (ev.kind === 'absorb') {
        animOf(ev.target).absorbAt = now + delay
      } else {
        add({
          ...ring,
          kind: 'rise',
          color: ev.kind === 'heal' ? HEAL_COLOR : SHIELD_COLOR,
          dur: 0.8,
        })
      }
      // Emplacement tournant par unité, d'un pas de temps à l'autre : deux
      // nombres rapprochés ne se recouvrent pas.
      const slot = slots.current[ev.target] ?? 0
      slots.current[ev.target] = slot + 1
      return {
        ...ev,
        id: nextId.current++,
        slot: slot % 3,
        delayMs: delay * 1000,
      }
    })

    // Statuts : le tampon part après le coup qui les porte, l'un après l'autre.
    const stamp = Math.max(900, (STAMP_MS * tickMs) / 250)
    const stacks: Record<string, number> = {}
    const stamped = fx.afflictions.map((af): TagFx => {
      const stack = stacks[af.target] ?? 0
      stacks[af.target] = stack + 1
      const delay = (delays[af.target] ?? 0) + 0.12 + stack * 0.14
      const target = byId(af.target)
      if (target) {
        if (!af.resisted) {
          const anim = animOf(af.target)
          anim.statusAt = now + delay
          anim.statusTint = BUFFS.has(af.status) ? BUFF_TINT : DEBUFF_TINT
        }
        add(statusGround(af, cellWorld(target), now + delay))
      }
      return {
        ...af,
        id: nextId.current++,
        stack: stack % 3,
        delayMs: delay * 1000,
        durMs: stamp,
      }
    })

    setEffects((prev) => [
      ...prev.filter((e) => e.at + e.dur > now - 0.3),
      ...spawned,
    ])
    setTags((prev) => [...prev.slice(-20), ...stamped])
    // Les nombres vivent 1,2 s : on garde ceux des derniers pas de temps.
    setFloats((prev) => [...prev.slice(-30), ...labels])
  }, [frame, fighters, tickMs, obstacles])

  // Annonce d'un ultime : une onde part du lanceur, à la couleur de son élément.
  useEffect(() => {
    if (!casting) {
      return
    }
    const at = cellWorld(casting)
    setEffects((prev) => [
      ...prev,
      {
        id: nextId.current++,
        kind: 'ring',
        from: at,
        to: at,
        color: elementColor(casting),
        at: nowSec(),
        dur: 0.9,
        size: 2.6,
      },
    ])
  }, [casting])

  return (
    <>
      <style>{`@keyframes gridPop {
        0% { transform: translate(-50%, 10px) scale(0.3); opacity: 0 }
        14% { transform: translate(-50%, -14px) scale(1.3); opacity: 1 }
        28% { transform: translate(-50%, -10px) scale(1); opacity: 1 }
        75% { transform: translate(-50%, -30px) scale(1); opacity: 1 }
        100% { transform: translate(-50%, -44px) scale(0.9); opacity: 0 }
      }
      @keyframes gridStamp {
        0% { transform: translate(-50%, -22px) scale(1.9) rotate(-8deg); opacity: 0 }
        9% { transform: translate(-50%, 0) scale(0.9) rotate(-3deg); opacity: 1 }
        16% { transform: translate(-50%, 0) scale(1.08) rotate(-2deg) }
        24% { transform: translate(-50%, 0) scale(1) rotate(-2deg) }
        74% { transform: translate(-50%, 0) scale(1) rotate(-2deg); opacity: 1 }
        100% { transform: translate(-50%, -30px) scale(0.25) rotate(0); opacity: 0 }
      }
      @keyframes gridResist {
        0% { transform: translate(-50%, -22px) scale(1.9) rotate(-8deg); opacity: 0 }
        9% { transform: translate(-50%, 0) scale(0.9) rotate(-3deg); opacity: 1 }
        20% { transform: translate(calc(-50% - 5px), 0) rotate(-2deg) }
        28% { transform: translate(calc(-50% + 5px), 0) rotate(-2deg) }
        36% { transform: translate(-50%, 0) rotate(-2deg) }
        70% { transform: translate(-50%, 0) rotate(-2deg); opacity: 1 }
        100% { transform: translate(-50%, 16px) rotate(-2deg); opacity: 0 }
      }
      @keyframes gridFade {
        0%, 100% { transform: translate(-50%, 0); opacity: 0 }
        15%, 75% { transform: translate(-50%, 0); opacity: 1 }
      }
      @keyframes gridChipIn {
        0% { transform: scale(0); }
        60% { transform: scale(1.35); }
        100% { transform: scale(1); }
      }
      .grid-stamp { animation: gridStamp 1500ms cubic-bezier(0.2, 0.8, 0.3, 1) both }
      .grid-stamp.resisted { animation-name: gridResist }
      .grid-chip { animation: gridChipIn 420ms ease-out both }
      @media (prefers-reduced-motion: reduce) {
        .grid-stamp, .grid-stamp.resisted { animation-name: gridFade }
        .grid-chip { animation: none }
      }`}</style>
      <Canvas
        orthographic
        flat
        shadows
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: true }}
        camera={{ position: CAM_POS.toArray(), near: 0.1, far: 120 + CAM_BACK }}
        onCreated={onReady}
        // Hors flux : un canevas dans le flux garde sa hauteur en pixels et
        // empêche son conteneur de rétrécir avec la fenêtre.
        style={{ background: 'transparent', position: 'absolute', inset: 0 }}
      >
        <ambientLight intensity={1.5} />
        <directionalLight
          position={[-8, 16, 4]}
          intensity={1.9}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-12}
          shadow-camera-right={12}
          shadow-camera-top={12}
          shadow-camera-bottom={-12}
        />
        <IsoCamera shakeAt={shakeAt} fit={layout.fit} />

        <Scenery
          theme={theme}
          land={layout.land}
          rim={layout.rim}
          reach={layout.reach}
        />
        {obstacles.map((at) => (
          <Obstacle key={`${at.c}-${at.r}`} at={at} theme={theme} />
        ))}
        {cells.map((at) => (
          <Tile
            key={`${at.c}-${at.r}`}
            at={at}
            zone={
              layout.zoneA.has(cellId(at))
                ? 'A'
                : layout.zoneB.has(cellId(at))
                  ? 'B'
                  : null
            }
            mark={
              marks?.zone.has(cellId(at))
                ? 'zone'
                : marks?.reach.has(cellId(at))
                  ? 'reach'
                  : null
            }
            neutral={theme.tile}
            placeable={placing && layout.zoneA.has(cellId(at))}
            onClick={() => onCellClick(at)}
          />
        ))}

        {fighters.map((f) => (
          <UnitPiece
            key={f.id}
            fighter={f}
            anim={getAnim(anims.current, f.id)}
            casting={casting?.id === f.id}
            selected={selected === f.id}
            placing={placing}
            tickMs={placing ? 400 : tickMs}
            floats={floats.filter((fl) => fl.target === f.id)}
            tags={tags.filter((tag) => tag.target === f.id)}
            onClick={placing ? () => onCellClick(cell(f.c, f.r)) : undefined}
          />
        ))}
        <TauntLinks fighters={fighters} />
        {effects.map((fx) => (
          <EffectView key={fx.id} fx={fx} />
        ))}
      </Canvas>
    </>
  )
}
