// Une unité sur le plateau : sa figure, ses gestes, sa bulle, sa fin.
import { Html } from '@react-three/drei'
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Color, type Group, type Mesh, type MeshBasicMaterial } from 'three'

import type { Fighter } from '../replay.ts'
import { cellWorld, followPath, type Point } from '../sceneMath.ts'
import { TILE_TOP } from '../scenery/BoardTiles.tsx'
import { FACING } from './camera.ts'
import { type UnitFace, useUnitFace } from './cardTexture.tsx'
import {
  type Anim,
  elementColor,
  type FloatFx,
  LEAP_SEC,
  SHIELD_COLOR,
  type TagFx,
} from './choreography.ts'
import { nowSec, pulse } from './clock.ts'
import {
  CARD_H,
  CARD_W,
  CardFigure,
  CutoutFigure,
  SIDE_COLOR,
  SideRing,
} from './figure.tsx'
import { gesturePose, recoil, timingOf } from './motion.ts'
import { shatterGeometry, shatterMaterial, wardMaterial } from './shaders.ts'
import { UnitFx, UnitHud, UnitStats } from './UnitHud.tsx'

/** Un boss tient sur une case, mais sa figure est géante ; sa carte, encore plus. */
const BOSS_SCALE = 1.5
const BOSS_CARD_SCALE = 1.8
/** Où se tient la jauge : devant l'unité, côté caméra. */
const HUD_SPOT = [-0.62, 0, 0.62] as const
/** Largeur de scène à partir de laquelle l'habillage des unités est à taille pleine. */
const HUD_FULL_WIDTH = 820
/** Inclinaison d'une carte au repos : elle se présente à la caméra. */
const REST_TILT = -0.08
/** Durée du bris d'une carte, en secondes. */
const SHATTER_SEC = 1.05
const FACE_COS = Math.cos(FACING)
const FACE_SIN = Math.sin(FACING)
const HIT_TINT = new Color('#ff5a78')
const BUFF_TINT = new Color('#6ee7b7')
const DEBUFF_TINT = new Color('#a78bfa')

const shards = (() => {
  let made: ReturnType<typeof shatterGeometry> | null = null
  return () => {
    made ??= shatterGeometry(CARD_W, CARD_H)
    return made
  }
})()

/** La figure brisée : ses éclats volent, puis la case se libère. */
function Shatter({ anim, face }: { anim: Anim; face: UnitFace }) {
  const { texture, width, height } = face
  const mesh = useRef<Mesh>(null)
  const material = useMemo(() => shatterMaterial(texture), [texture])
  useEffect(() => () => material.dispose(), [material])
  useFrame(() => {
    const t = anim.deadAt ? pulse(nowSec(), anim.deadAt, SHATTER_SEC) : -1
    if (mesh.current) {
      mesh.current.visible = t >= 0
    }
    material.uniforms.uT.value = Math.max(0, t)
  })
  return (
    <mesh
      ref={mesh}
      geometry={shards()}
      material={material}
      scale={[width / CARD_W, height / CARD_H, 1]}
      dispose={null}
      frustumCulled={false}
      visible={false}
    />
  )
}

export function UnitPiece({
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
  const ring = useRef<Group>(null)
  const body = useRef<Group>(null)
  const facing = useRef<Group>(null)
  const tilt = useRef<Group>(null)
  const figure = useRef<Group>(null)
  const art = useRef<MeshBasicMaterial>(null)
  const bubble = useRef<Mesh>(null)
  const face = useUnitFace(
    fighter.imageUrl,
    fighter.rarity,
    SIDE_COLOR[fighter.side],
  )
  const ward = useMemo(() => wardMaterial(SHIELD_COLOR), [])
  useEffect(() => () => ward.dispose(), [ward])
  const element = elementColor(fighter)
  const bossScale = face?.cutout ? BOSS_SCALE : BOSS_CARD_SCALE
  const size = fighter.boss ? bossScale : 1
  const tall = (face?.height ?? CARD_H) * size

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
    const foot = ring.current
    if (!(g && b && t && foot && facing.current && figure.current)) {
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
    const [mx, mz] = [tx - g.position.x, tz - g.position.z]
    g.position.x += mx * k
    g.position.z += mz * k
    const dist = Math.hypot(tx - g.position.x, tz - g.position.z)
    const shoved = now - anim.shoveAt < 0.5
    const stride = shoved ? 0 : Math.sin(Math.min(1, dist / 1.7) * Math.PI)
    const hop = leaping
      ? Math.sin(Math.min(1, dist / 5) * Math.PI) * 2.4
      : stride * 0.45

    anim.cast += ((casting ? 1 : 0) - anim.cast) * ease(7)
    const { chant } = timingOf(tickMs)
    // Le sort part : la carte se jette en avant, puis se reprend.
    const thrust = recoil((now - anim.castAt - chant) / 0.5)

    const pose = gesturePose(
      anim.gesture,
      Math.max(0, pulse(now, anim.attackAt, anim.attackDur)),
    )
    const lunge = pose.along * anim.reach + pose.push
    const hit = pulse(now, anim.hitAt, 0.42)
    const knock = recoil(hit) * anim.hitForce
    const shake =
      hit < 0 ? 0 : Math.sin(hit * 46) * 0.05 * anim.hitForce * (1 - hit)
    const lift = pose.lift + anim.cast * 0.55 + (selected ? 0.35 : 0)

    b.position.set(
      anim.dirX * lunge + anim.hitX * knock * 0.24 + shake * FACE_COS,
      hop + lift + Math.sin(now * 2 + anim.phase) * 0.018 + 0.018,
      anim.dirZ * lunge + anim.hitZ * knock * 0.24 - shake * FACE_SIN,
    )
    // Une direction du plateau, dans le repère de la carte : à droite, devant.
    const local = (x: number, z: number) => [
      x * FACE_COS - z * FACE_SIN,
      x * FACE_SIN + z * FACE_COS,
    ]
    const [aimX, aimZ] = local(anim.dirX, anim.dirZ)
    const [hurtX, hurtZ] = local(anim.hitX, anim.hitZ)
    const [walkX, walkZ] = local(mx, mz)
    const walk = Math.min(0.16, dist * 0.12) / (Math.hypot(mx, mz) || 1)
    const idle = Math.sin(now * 1.3 + anim.phase * 2) * 0.018
    t.rotation.x =
      REST_TILT +
      aimZ * pose.lean +
      hurtZ * knock * 0.34 +
      walkZ * walk +
      thrust * 0.4 -
      anim.cast * 0.1
    t.rotation.z = idle - aimX * pose.lean - hurtX * knock * 0.34 - walkX * walk
    facing.current.rotation.y = FACING + pose.spin

    const born = Math.min(1, (now - anim.bornAt) / 0.45)
    const wide =
      size *
      (1 + anim.cast * 0.16 + (selected ? 0.1 : 0)) *
      Math.max(0.001, born)
    const squash = pose.squash + knock * 0.07
    t.scale.set(wide * (1 + squash * 0.6), wide * (1 - squash), wide)

    // Brisée, la carte laisse place à ses éclats, et son hexagone se referme.
    const broken = anim.deadAt > 0 && now >= anim.deadAt
    figure.current.visible = !broken
    const sunk = broken ? Math.min(1, (now - anim.deadAt) / SHATTER_SEC) : 0
    foot.scale.setScalar(Math.max(0.001, born * (1 - sunk)))
    foot.visible = sunk < 1

    // Coup reçu : l'illustration blanchit une image, puis vire au rouge.
    const ink = art.current
    if (ink) {
      ink.color.set('#fff')
      const marked = pulse(now, anim.statusAt, 0.6)
      if (hit >= 0 && hit < 0.16) {
        ink.color.setScalar(2.4)
      } else if (hit >= 0) {
        ink.color.lerp(HIT_TINT, Math.min(1, anim.hitForce) * (1 - hit))
      } else if (marked >= 0) {
        ink.color.lerp(
          anim.statusGood ? BUFF_TINT : DEBUFF_TINT,
          (1 - marked) * 0.75,
        )
      }
    }
    if (bubble.current) {
      const on = ward.uniforms.uOn
      on.value += ((fighter.shield > 0 ? 1 : 0) - on.value) * ease(9)
      const absorb = pulse(now, anim.absorbAt, 0.45)
      ward.uniforms.uT.value = now
      ward.uniforms.uHit.value = absorb < 0 ? 0 : 1 - absorb
      bubble.current.visible = on.value > 0.02 && !broken
      bubble.current.scale.setScalar((tall / CARD_H) * (0.9 + on.value * 0.1))
    }
  })

  const width = useThree((state) => state.size.width)
  const hudScale = Math.min(1, Math.max(0.5, width / HUD_FULL_WIDTH))

  // Survol d'une de nos cartes : ses stats à côté de sa jauge.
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
      <group ref={ring}>
        <SideRing side={fighter.side} selected={selected} />
      </group>
      <group ref={body}>
        {/* Seule la carte se clique : la bulle du bouclier, invisible et plus
            large qu'elle, cacherait les cases de derrière. */}
        <group ref={facing} rotation-y={FACING} {...pick}>
          <group ref={tilt}>
            <group ref={figure}>
              {fighter.turret ? (
                <mesh position-y={0.85} castShadow>
                  <octahedronGeometry args={[0.6, 0]} />
                  <meshStandardMaterial color={element} flatShading />
                </mesh>
              ) : (
                face &&
                (face.cutout ? (
                  <CutoutFigure {...face} art={art} />
                ) : (
                  <CardFigure texture={face.texture} art={art} />
                ))
              )}
            </group>
            {face && !(fighter.alive || fighter.turret) && (
              <Shatter anim={anim} face={face} />
            )}
          </group>
        </group>
        <mesh
          ref={bubble}
          position-y={tall / 2}
          material={ward}
          renderOrder={4}
          visible={false}
          raycast={() => null}
        >
          <sphereGeometry args={[1.12, 40, 28]} />
        </mesh>
      </group>
      <Html
        center
        position={HUD_SPOT}
        zIndexRange={[30, 0]}
        style={{ pointerEvents: 'none' }}
      >
        {/* L'habillage suit l'échelle du plateau : sur un petit écran les
            jauges ne doivent pas recouvrir les cartes voisines. */}
        <div style={{ transform: `scale(${hudScale})` }}>
          <UnitHud fighter={fighter} floats={floats} placing={placing} />
        </div>
      </Html>
      {/* Les annonces naissent sur la tête de l'unité, devant toutes les jauges. */}
      <Html
        center
        position={[0, tall * 0.8, 0]}
        zIndexRange={[35, 31]}
        style={{ pointerEvents: 'none' }}
      >
        <div style={{ transform: `scale(${hudScale})` }}>
          <UnitFx floats={floats} tags={tags} />
        </div>
      </Html>
      {/* Une étiquette à part, au-dessus de tout l'habillage : drei ne recalcule
          le z-index qu'au déplacement, celle-ci naît donc devant les autres. */}
      {hovered && stats && fighter.alive && (
        <Html
          center
          position={HUD_SPOT}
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
