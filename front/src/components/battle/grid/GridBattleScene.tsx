// Scène three.js du combat de grille et du placement d'équipe :
// plateau d'hexagones vu en isométrie, cartes dressées comme des figurines,
// effets de sorts en WebGL, barres et nombres en HTML par-dessus pour rester
// nets. Fond transparent : la scène se pose sur la page.
import { Html, Trail } from '@react-three/drei'
import { Canvas, type ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import {
  Bomb,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  Crosshair,
  Flame,
  FlipHorizontal2,
  HeartOff,
  HeartPulse,
  type LucideIcon,
  Megaphone,
  Shield,
  ShieldCheck,
  ShieldOff,
  ShieldPlus,
  Snowflake,
  Sprout,
  Sword,
  Undo2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Color,
  DoubleSide,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type PointLight,
  Shape,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector3,
} from 'three'

import type { GridBoard } from '../../../api/combat.api.ts'
import placeholderImg from '../../../assets/data/not-found.png'
import { ARCHETYPE_ICONS } from '../../../constants/archetypes.constant.ts'
import { ELEMENT_COLOR } from '../../../constants/card.constant.ts'
import { cn } from '../../../libs/utils.ts'
import {
  ALLY_COLS,
  boardCells,
  type Cell,
  cell,
  type Fighter,
  type FxEvent,
  obstacleCells,
  type TickFx,
} from './replay.ts'
import { followPath, type Point, passesOver } from './sceneMath.ts'

// ── Repère du plateau ────────────────────────────────────────────────────────

const SQ3 = Math.sqrt(3)
const TILE_TOP = 0.13
const CARD_W = 1.15
const CARD_H = 1.72
/** Un boss tient sur une case, mais sa carte est géante. */
const BOSS_SCALE = 1.8

/**
 * Carte sans cadre : l'illustration seule, aux coins arrondis. Tracée dans le
 * carré unité (les UV suivent d'eux-mêmes), puis étirée à la taille de la carte.
 */
const CARD_SHAPE = (() => {
  const rx = 0.09 / CARD_W
  const ry = 0.09 / CARD_H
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
/** Largeur de scène à partir de laquelle l'habillage des unités est à taille pleine. */
const HUD_FULL_WIDTH = 820
/** Les cartes font face à la caméra. */
const FACING = -Math.PI / 4
const FACE_COS = Math.cos(FACING)
const FACE_SIN = Math.sin(FACING)

const INK = '#1b1726'
const SIDE_COLOR = { A: '#34d399', B: '#fb7185' } as const
const HEAL_COLOR = '#10b981'
const SHIELD_COLOR = '#0ea5e9'
const HIT_COLOR = '#f43f5e'
const HIT_TINT = new Color('#ff5a78')
const BLAST_COLOR = '#f97316'
const ARRIVAL_COLOR = '#a855f7'
const DUST_COLOR = '#d6c7a8'
/** Durée de l'arc d'un bond, en secondes. */
const LEAP_SEC = 0.7

/** Pastille d'un statut : son icône, et une flèche pour un bonus ou un malus de stat. */
const STATUS_ICON: Record<string, [LucideIcon, LucideIcon?]> = {
  ATK_UP: [Sword, ChevronUp],
  DEF_UP: [Shield, ChevronUp],
  SPD_UP: [Wind, ChevronUp],
  ATK_DOWN: [Sword, ChevronDown],
  DEF_DOWN: [Shield, ChevronDown],
  SPD_DOWN: [Wind, ChevronDown],
  MARK: [Crosshair],
  ANTI_HEAL: [HeartOff],
  STUN: [Zap],
  FREEZE: [Snowflake],
  SILENCE: [VolumeX],
  TAUNT: [Megaphone],
  IMMUNITY: [ShieldCheck],
  INVINCIBLE: [ShieldPlus],
  ENDURE: [HeartPulse],
  REGEN: [Sprout],
  COUNTER: [Undo2],
  REFLECT: [FlipHorizontal2],
  DOT: [Flame],
  BOMB: [Bomb],
}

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

// ── Texture d'une carte ──────────────────────────────────────────────────────

/** Illustration recadrée « cover, calée en haut » sur le rectangle de la carte. */
function useCardTexture(imageUrl: string | null): Texture | null {
  const [texture, setTexture] = useState<Texture | null>(null)
  useEffect(() => {
    const loader = new TextureLoader().setCrossOrigin('anonymous')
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
        (tex) => {
          if (cancelled) {
            return
          }
          const aspect = tex.image.width / tex.image.height
          const wanted = CARD_W / CARD_H
          if (aspect > wanted) {
            tex.repeat.x = wanted / aspect
            tex.offset.x = (1 - tex.repeat.x) / 2
          } else {
            tex.repeat.y = aspect / wanted
            tex.offset.y = 1 - tex.repeat.y
          }
          tex.colorSpace = SRGBColorSpace
          setTexture(tex)
        },
        undefined,
        () => tryLoad(i + 1),
      )
    }
    tryLoad(0)
    return () => {
      cancelled = true
    }
  }, [imageUrl])
  return texture
}

// ── Cases ────────────────────────────────────────────────────────────────────

function zoneColor(c: number): string {
  if (c < ALLY_COLS) {
    return '#f7dfa3'
  }
  return c > ALLY_COLS ? '#f4c3cd' : '#f1ebdf'
}

function Tile({
  at,
  placeable,
  onClick,
}: {
  at: Cell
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
        color={hovered && placeable ? '#fbbf24' : zoneColor(at.c)}
        roughness={0.85}
      />
    </mesh>
  )
}

// ── Décor : une prairie en plateau, arbres aux couleurs du site ──────────────

// Le socle est un hexagone, comme le plateau : sommets en haut et en bas.
const TREES: [number, number, number, string][] = [
  [-6.3, -3.6, 0.9, '#f6b34a'],
  [-3.2, -5.6, 1, '#f48fb1'],
  [0, -7.2, 1.2, '#f6b34a'],
  [3.2, -5.6, 0.9, '#f48fb1'],
  [6.3, -3.6, 1.1, '#f6b34a'],
  [6.5, 0, 0.9, '#f48fb1'],
  [6.3, 3.6, 1, '#f6b34a'],
]
const ROCKS: [number, number, number][] = [
  [-6.4, 0.2, 0.3],
  [-6.2, 3.5, 0.4],
  [-3.2, 5.6, 0.28],
  [0, 7.1, 0.36],
  [3.3, 5.5, 0.24],
]

function Scenery() {
  return (
    <>
      <mesh position={[0, -0.48, 0]} receiveShadow>
        <cylinderGeometry args={[8, 8, 0.7, 6]} />
        <meshStandardMaterial color="#cfe0b3" roughness={1} />
      </mesh>
      <mesh position={[0, -1.5, 0]}>
        <cylinderGeometry args={[7.6, 6.9, 1.4, 6]} />
        <meshStandardMaterial color="#c9a888" roughness={1} />
      </mesh>
      {TREES.map(([x, z, s, color]) => (
        <group key={`${x}${z}`} position={[x, -0.13, z]} scale={s}>
          <mesh position-y={0.5} castShadow>
            <cylinderGeometry args={[0.1, 0.16, 1, 6]} />
            <meshStandardMaterial color="#6b587f" roughness={1} />
          </mesh>
          <mesh position-y={1.45} castShadow>
            <icosahedronGeometry args={[0.8, 0]} />
            <meshStandardMaterial color={color} flatShading roughness={0.9} />
          </mesh>
          <mesh position={[0.3, 2.1, -0.1]} castShadow>
            <icosahedronGeometry args={[0.5, 0]} />
            <meshStandardMaterial color={color} flatShading roughness={0.9} />
          </mesh>
        </group>
      ))}
      {ROCKS.map(([x, z, r]) => (
        <mesh key={`${x}${z}`} position={[x, -0.05, z]} castShadow>
          <dodecahedronGeometry args={[r, 0]} />
          <meshStandardMaterial color="#cfc8dc" flatShading roughness={1} />
        </mesh>
      ))}
    </>
  )
}

// Un empilement plus haut qu'une carte : le rocher se lit même derrière une
// unité. [x, y, z, rayon, rotation]
const BOULDERS: [number, number, number, number, number][] = [
  [-0.05, 0.72, 0, 0.8, 0.6],
  [0.12, 1.62, -0.08, 0.52, 1.4],
  [0.46, 0.38, 0.4, 0.36, 1.9],
]

/** Une case bloquée : un rocher sur sa dalle, que personne ne traverse. */
function Obstacle({ at }: { at: Cell }) {
  const [x, z] = cellWorld(at)
  return (
    <group position={[x, 0, z]}>
      <mesh rotation-y={Math.PI / 6} receiveShadow>
        <cylinderGeometry args={[0.95, 0.95, TILE_TOP * 2, 6]} />
        <meshStandardMaterial color="#a9a0bd" roughness={1} />
      </mesh>
      {BOULDERS.map(([bx, by, bz, radius, turn]) => (
        <mesh key={radius} position={[bx, by, bz]} rotation-y={turn} castShadow>
          <dodecahedronGeometry args={[radius, 0]} />
          <meshStandardMaterial color="#b9b1c9" flatShading roughness={1} />
        </mesh>
      ))}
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

function UnitHud({
  fighter,
  floats,
  placing,
}: {
  fighter: Fighter
  floats: FloatFx[]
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
        <div className="whitespace-nowrap rounded-full border border-white bg-[#1b1726] px-2 py-0.5 font-display text-[11px] font-extrabold text-white shadow-[0_2px_6px_rgba(27,23,38,0.35)]">
          {t('grid.level', { level: fighter.level })}
        </div>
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
      {fighter.alive && chips.length > 0 && (
        <div className="absolute top-full left-0 mt-0.5 flex w-max max-w-[6rem] flex-wrap gap-0.5">
          {chips.map((s) => {
            const [StatusIcon, Trend] = STATUS_ICON[s.id] ?? [CircleHelp]
            return (
              <span
                key={s.id}
                role="img"
                aria-label={t(`grid.status.${s.id}`, s.id)}
                className={cn(
                  'flex h-[15px] items-center rounded-[4px] border border-white px-[2px] text-white shadow-[0_1px_3px_rgba(27,23,38,0.35)]',
                  BUFFS.has(s.id) ? 'bg-[#047857]' : 'bg-[#be123c]',
                )}
              >
                <StatusIcon className="h-[10px] w-[10px]" strokeWidth={2.75} />
                {Trend && (
                  <Trend className="-ml-px h-[9px] w-[9px]" strokeWidth={3.5} />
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

function UnitPiece({
  fighter,
  anim,
  casting,
  selected,
  placing,
  tickMs,
  floats,
  onClick,
}: {
  fighter: Fighter
  anim: Anim
  casting: boolean
  selected: boolean
  placing: boolean
  tickMs: number
  floats: FloatFx[]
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
      if (hit >= 0) {
        art.current.color.lerp(HIT_TINT, 1 - hit)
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

  const pick = onClick
    ? {
        onClick: (e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation()
          onClick()
        },
      }
    : {}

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
                {/* `key` : un matériau compilé sans texture ne la prend pas après coup. */}
                <meshBasicMaterial
                  ref={art}
                  key={texture ? 'art' : 'blank'}
                  map={texture}
                  color={texture ? '#fff' : INK}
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
          <UnitHud fighter={fighter} floats={floats} placing={placing} />
        </div>
      </Html>
    </group>
  )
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

// ── Caméra : isométrique et fixe, jamais de zoom ─────────────────────────────

function IsoCamera({ shakeAt }: { shakeAt: { current: number } }) {
  useFrame(({ camera, size }) => {
    camera.position.copy(CAM_POS)
    // Seul mouvement toléré : une brève secousse latérale quand un ultime touche.
    const shake = pulse(nowSec(), shakeAt.current, 0.3)
    if (shake >= 0) {
      const s = Math.sin(shake * 50) * 0.1 * (1 - shake)
      camera.position.x += s
      camera.position.z += s
    }
    camera.zoom = Math.min(size.width / VIEW_W, size.height / VIEW_H)
    camera.lookAt(CAM_LOOK)
    camera.updateProjectionMatrix()
  })
  return null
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
}: Props) {
  const anims = useRef(new Map<string, Anim>())
  const nextId = useRef(0)
  const shakeAt = useRef(-10)
  const slots = useRef<Record<string, number>>({})
  const [effects, setEffects] = useState<Effect[]>([])
  const [floats, setFloats] = useState<FloatFx[]>([])
  const cells = useMemo(() => boardCells(board), [board])
  const obstacles = useMemo(() => obstacleCells(board), [board])

  // Traduit les effets du pas de temps en animations, sorts et nombres.
  // `frame` change d'identité à chaque pas de temps, `fighters` est stable
  // pendant un combat : l'effet joue donc une fois par pas.
  useEffect(() => {
    const fx = frame.fx
    if (!fx) {
      setEffects((prev) => (prev.length > 0 ? [] : prev))
      setFloats((prev) => (prev.length > 0 ? [] : prev))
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
          at: now,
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

    setEffects((prev) => [
      ...prev.filter((e) => e.at + e.dur > now - 0.3),
      ...spawned,
    ])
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
      }`}</style>
      <Canvas
        orthographic
        flat
        shadows
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: true }}
        camera={{ position: CAM_POS.toArray(), near: 0.1, far: 120 }}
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
        <IsoCamera shakeAt={shakeAt} />

        <Scenery />
        {obstacles.map((at) => (
          <Obstacle key={`${at.c}-${at.r}`} at={at} />
        ))}
        {cells.map((at) => (
          <Tile
            key={`${at.c}-${at.r}`}
            at={at}
            placeable={placing && at.c < ALLY_COLS}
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
            onClick={
              placing && f.side === 'A'
                ? () => onCellClick(cell(f.c, f.r))
                : undefined
            }
          />
        ))}
        {effects.map((fx) => (
          <EffectView key={fx.id} fx={fx} />
        ))}
      </Canvas>
    </>
  )
}
