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
import { GLOBE_R, GLOBE_Y, type MachineAnim } from './machineAnim'

export type GlobeCapsule = {
  id: string
  pos: [number, number, number]
  rot: [number, number, number]
  color: string
}

// Paroi du globe : maillage sphérique fixe, fond aplati au niveau de la
// trémie, pour que les capsules reposent en cuvette.
const WALL_R = GLOBE_R - 0.012
const FLOOR_Y = -0.4

function wallMesh(): [Float32Array, Uint32Array] {
  const sphere = new THREE.SphereGeometry(WALL_R, 24, 18)
  const position = sphere.attributes.position
  const vertices = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i++) {
    vertices[i * 3] = position.getX(i)
    vertices[i * 3 + 1] = Math.max(FLOOR_Y, position.getY(i))
    vertices[i * 3 + 2] = position.getZ(i)
  }
  const indices = Uint32Array.from(sphere.index?.array ?? [])
  sphere.dispose()
  return [vertices, indices]
}

// Filet de sécurité : une capsule qui traverse le maillage est ramenée à
// l'intérieur et perd sa vitesse sortante.
const MAX_R = WALL_R - MINI_CAPSULE_RADIUS + 0.015

function confine(body: RapierRigidBody) {
  const p = body.translation()
  const y = p.y - GLOBE_Y
  const dist = Math.hypot(p.x, y, p.z)
  if (dist <= MAX_R) {
    return
  }
  const nx = p.x / dist
  const ny = y / dist
  const nz = p.z / dist
  body.setTranslation(
    { x: nx * MAX_R, y: ny * MAX_R + GLOBE_Y, z: nz * MAX_R },
    true,
  )
  const v = body.linvel()
  const out = v.x * nx + v.y * ny + v.z * nz
  if (out > 0) {
    body.setLinvel(
      { x: v.x - out * nx, y: v.y - out * ny, z: v.z - out * nz },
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
}: {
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
      confine(body)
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
}: {
  capsules: GlobeCapsule[]
  /** Capsule avalée : masquée, son corps reste en place dans la physique. */
  swallowed: GlobeCapsule | null
  kind: CapsuleKind
  anim: MachineAnim
}) {
  const bodies = useRef(new Map<string, RapierRigidBody>())
  const wall = useMemo(wallMesh, [])

  return (
    <Physics gravity={[0, -9.81, 0]}>
      <RigidBody
        type="fixed"
        colliders={false}
        position={[0, GLOBE_Y, 0]}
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
      <Stirrer bodies={bodies} anim={anim} />
    </Physics>
  )
}
