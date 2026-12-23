import { useFrame } from '@react-three/fiber'
import {
  BallCollider,
  Physics,
  type RapierRigidBody,
  RigidBody,
  TrimeshCollider,
} from '@react-three/rapier'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

import {
  type CapsuleKind,
  MINI_CAPSULE_RADIUS,
} from '../../capsule/capsuleConfig'
import { MiniCapsule } from '../../capsule/MiniCapsule'
import type { MachineAnim, Tank } from './machineAnim'

export type GlobeCapsule = {
  id: string
  pos: [number, number, number]
  rot: [number, number, number]
  color: string
}

// Le verre a une épaisseur ; le fond d'une boule est aplati au niveau de la
// trémie, pour que les capsules reposent en cuvette.
const GLASS = 0.012
const BOWL = 0.77

function wallGeometry({ r, height, square }: Tank): THREE.BufferGeometry {
  const wall = r - GLASS
  if (!height) {
    const sphere = new THREE.SphereGeometry(wall, 24, 18)
    const position = sphere.attributes.position
    for (let i = 0; i < position.count; i++) {
      position.setY(i, Math.max(-r * BOWL, position.getY(i)))
    }
    return sphere
  }
  return square
    ? new THREE.BoxGeometry(wall * 2, height, wall * 2)
    : new THREE.CylinderGeometry(wall, wall, height, 24)
}

function wallMesh(tank: Tank): [Float32Array, Uint32Array] {
  const geometry = wallGeometry(tank)
  const vertices = Float32Array.from(geometry.attributes.position.array)
  const indices = Uint32Array.from(geometry.index?.array ?? [])
  geometry.dispose()
  return [vertices, indices]
}

// Ramène un point (relatif au centre) là où une capsule tient dans la cuve
function clampInside(p: THREE.Vector3, { r, height, square }: Tank) {
  const max = r - GLASS - MINI_CAPSULE_RADIUS + 0.015
  if (!height) {
    return p.clampLength(0, max)
  }
  const half = height / 2 - MINI_CAPSULE_RADIUS + 0.015
  p.y = THREE.MathUtils.clamp(p.y, -half, half)
  if (square) {
    p.x = THREE.MathUtils.clamp(p.x, -max, max)
    p.z = THREE.MathUtils.clamp(p.z, -max, max)
    return p
  }
  const k = Math.min(1, max / Math.max(1e-6, Math.hypot(p.x, p.z)))
  p.x *= k
  p.z *= k
  return p
}

const here = new THREE.Vector3()
const inside = new THREE.Vector3()

// Filet de sécurité : une capsule qui traverse le maillage est ramenée à
// l'intérieur et perd sa vitesse sortante.
function confine(body: RapierRigidBody, tank: Tank) {
  const p = body.translation()
  here.set(p.x, p.y - tank.y, p.z)
  clampInside(inside.copy(here), tank)
  const normal = here.sub(inside)
  if (normal.lengthSq() < 1e-10) {
    return
  }
  normal.normalize()
  body.setTranslation({ x: inside.x, y: inside.y + tank.y, z: inside.z }, true)
  const v = body.linvel()
  const out = v.x * normal.x + v.y * normal.y + v.z * normal.z
  if (out > 0) {
    body.setLinvel(
      {
        x: v.x - out * normal.x,
        y: v.y - out * normal.y,
        z: v.z - out * normal.z,
      },
      true,
    )
  }
}

// Tourbillon : chaque capsule est entraînée autour de l'axe et soulevée par
// vagues, d'autant plus fort que `swirl` est haut. À 0, la physique reprend la
// main et le tas retombe tout seul.
const SPIN = 7

function swirlBody(
  body: RapierRigidBody,
  index: number,
  swirl: number,
  t: number,
  delta: number,
) {
  const p = body.translation()
  const v = body.linvel()
  const pull = Math.min(1, swirl * delta * 9)
  const lift = 0.9 + 1.5 * Math.sin(t * 5 + index * 2.4)
  body.setLinvel(
    {
      x: THREE.MathUtils.lerp(v.x, p.z * SPIN - p.x * 1.5, pull),
      y: THREE.MathUtils.lerp(v.y, lift, pull),
      z: THREE.MathUtils.lerp(v.z, -p.x * SPIN - p.z * 1.5, pull),
    },
    true,
  )
}

function jiggle(body: RapierRigidBody, strength: number) {
  const v = body.linvel()
  if (Math.hypot(v.x, v.y, v.z) > 1) {
    return
  }
  body.applyImpulse(
    {
      x: (Math.random() - 0.5) * strength,
      y: Math.random() * strength * 0.4,
      z: (Math.random() - 0.5) * strength,
    },
    true,
  )
}

function Stirrer({
  bodies,
  anim,
  tank,
}: {
  tank: Tank
  bodies: React.RefObject<Map<string, RapierRigidBody>>
  anim: MachineAnim
}) {
  const prevAzimuth = useRef<number | null>(null)

  useFrame(({ camera, clock }, delta) => {
    // Faire tourner la machine au doigt secoue aussi les capsules
    const azimuth = Math.atan2(camera.position.x, camera.position.z)
    const turned = Math.abs(azimuth - (prevAzimuth.current ?? azimuth))
    prevAzimuth.current = azimuth
    const shake =
      turned > 0.005 ? Math.min(turned * 0.3, 0.015) : anim.flash * 0.004

    let i = 0
    for (const body of bodies.current.values()) {
      confine(body, tank)
      if (anim.swirl > 0.01) {
        swirlBody(body, i, anim.swirl, clock.elapsedTime, Math.min(delta, 0.05))
      } else if (shake > 0) {
        jiggle(body, shake)
      }
      i++
    }
  })

  return null
}

export function GlobePhysics({
  capsules,
  swallowed,
  kind,
  anim,
  tank,
}: {
  tank: Tank
  capsules: GlobeCapsule[]
  /** Capsule avalée : masquée, son corps reste en place dans la physique. */
  swallowed: GlobeCapsule | null
  kind: CapsuleKind
  anim: MachineAnim
}) {
  const bodies = useRef(new Map<string, RapierRigidBody>())
  const wall = useMemo(() => wallMesh(tank), [tank])

  return (
    <Physics gravity={[0, -9.81, 0]}>
      <RigidBody
        type="fixed"
        colliders={false}
        position={[0, tank.y, 0]}
        friction={0.4}
      >
        <TrimeshCollider args={wall} />
      </RigidBody>
      {capsules.map((c) => (
        <RigidBody
          key={c.id}
          ref={(body) => {
            if (body) {
              bodies.current.set(c.id, body)
            }
          }}
          position={c.pos}
          rotation={c.rot}
          colliders={false}
          restitution={0.25}
          friction={0.5}
          linearDamping={0.6}
          angularDamping={1.2}
        >
          <BallCollider args={[MINI_CAPSULE_RADIUS]} />
          <group visible={c !== swallowed}>
            <MiniCapsule kind={kind} color={c.color} />
          </group>
        </RigidBody>
      ))}
      <Stirrer bodies={bodies} anim={anim} tank={tank} />
    </Physics>
  )
}
