import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import type gsap from 'gsap'
import { forwardRef, useMemo, useRef } from 'react'
import * as THREE from 'three'

import { capsuleAudio } from '../capsule/capsuleAudio'
import {
  MINI_CAPSULE_RADIUS,
  machineLightColor,
} from '../capsule/capsuleConfig'
import {
  addLeap,
  DISPENSED_REST,
  type DispensedPose,
  type MachineHandle,
  type MachineProps,
  RIG_REST,
  useMachineRun,
} from './shared/machineRun'
import {
  Bulbs,
  FACING,
  latheOf,
  MachineRig,
  Metal,
  StockCapsule,
  type Vec3,
} from './shared/parts'

// Horlogerie : une grande roue dentée porte les capsules et avance cran par
// cran. Celle du bas est lâchée sur un tapis, qui l'amène au piston.

const WOOD = '#5c3626'
const WOOD_DEEP = '#3d2218'
const COPPER = '#e08a5a'
const BRASS = '#f2c266'
const STEEL = '#b9bcc8'

const WHEEL: Vec3 = [-0.16, 0.5, 0.1]
const WHEEL_R = 0.42
const SOCKETS = 8
const STEP = (Math.PI * 2) / SOCKETS

const BELT_Y = -0.2
const BELT_Z = 0.24
const BELT = 1.02
const BALL_ON_BELT = BELT_Y + 0.045 + MINI_CAPSULE_RADIUS
const EXIT_X = 0.36

// Roue dentée percée, face vers le joueur
function gear(radius: number, teeth: number, depth: number, hole = 0.3) {
  const shape = new THREE.Shape()
  const tooth = Math.min(0.055, radius * 0.22)
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2
    const w = (Math.PI * 2) / teeth
    const corners: [number, number][] = [
      [radius - tooth, a],
      [radius, a + w * 0.18],
      [radius, a + w * 0.42],
      [radius - tooth, a + w * 0.6],
    ]
    for (const [r, at] of corners) {
      if (i === 0 && at === 0) {
        shape.moveTo(r, 0)
      } else {
        shape.lineTo(Math.cos(at) * r, Math.sin(at) * r)
      }
    }
  }
  shape.closePath()
  // Fenêtres entre les rayons
  const inner = radius * hole
  const outer = radius - tooth * 2.1
  const spokes = 5
  if (outer > inner + 0.02) {
    for (let i = 0; i < spokes; i++) {
      const from = (i / spokes) * Math.PI * 2 + 0.16
      const to = ((i + 1) / spokes) * Math.PI * 2 - 0.16
      const window = new THREE.Path()
      window.absarc(0, 0, outer, from, to, false)
      window.absarc(0, 0, inner, to, from, true)
      window.closePath()
      shape.holes.push(window)
    }
  }
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 10,
  })
  geometry.translate(0, 0, -depth / 2)
  return geometry
}

const BIG_GEAR = gear(0.6, 36, 0.05, 0.28)
// Petites roues : place, rayon, dents, rapport au grand engrenage, matière
const GEARS: {
  at: Vec3
  geometry: THREE.BufferGeometry
  ratio: number
  color: string
}[] = [
  {
    at: [0.44, 0.84, 0.03],
    geometry: gear(0.21, 14, 0.05),
    ratio: -36 / 14,
    color: BRASS,
  },
  {
    at: [-0.3, -0.52, 0.41],
    geometry: gear(0.19, 16, 0.035),
    ratio: 2.2,
    color: BRASS,
  },
  {
    at: [0, -0.6, 0.41],
    geometry: gear(0.135, 11, 0.035),
    ratio: -3.2,
    color: COPPER,
  },
  {
    at: [0.22, -0.49, 0.41],
    geometry: gear(0.115, 9, 0.035),
    ratio: 3.9,
    color: STEEL,
  },
]

const CHIMNEY = latheOf([
  [0.075, 0],
  [0.075, 0.78],
  [0.1, 0.8],
  [0.11, 0.84],
  [0.1, 0.88],
  [0.08, 0.88],
  [0.06, 0.83],
])
const BOILER = latheOf([
  [0, -0.02],
  [0.15, 0],
  [0.17, 0.03],
  [0.17, 0.42],
  [0.15, 0.5],
  [0.08, 0.55],
  [0, 0.56],
])
const RIVETS: Vec3[] = [-0.33, -0.8].flatMap((y) =>
  Array.from({ length: 13 }, (_, i): Vec3 => [-0.6 + i * 0.1, y, 0.425]),
)
const RIVET = new THREE.SphereGeometry(0.013, 10, 8)

const LAMPS: Vec3[] = Array.from({ length: 9 }, (_, i) => [
  -0.52 + i * 0.13,
  -0.275,
  0.4,
])

const SLATS = Array.from({ length: 17 }, (_, i) => i)

type GearAnim = typeof RIG_REST & {
  // Crans parcourus par la grande roue pendant le tirage
  turn: number
  // Mâchoire du bas (0 = fermée)
  clamp: number
  // Défilement du tapis, course du piston
  belt: number
  piston: number
  steam: number
}

// À chaque cran, l'échappement dépasse un peu et revient
function escapement(t: number) {
  const beat = Math.floor(t)
  const u = Math.min(1, (t - beat) / 0.22)
  const c = 1.9
  return beat + 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2
}

function choreograph(
  tl: gsap.core.Timeline,
  anim: GearAnim,
  pose: DispensedPose,
  beat: { t: number },
) {
  // La roue file de cran en cran, de moins en moins vite, jusqu'à amener la
  // capsule choisie en bas : autant de crans qu'il en manque, trois au moins.
  const missing = SOCKETS - 1 - (Math.floor(beat.t) % SOCKETS)
  const steps = missing < 3 ? missing + SOCKETS : missing
  tl.to(beat, { t: Math.floor(beat.t) + 0.9, duration: 0.1 })
  tl.to(anim, { party: 1, steam: 1, duration: 0.3 })
  for (let i = 0; i < steps; i++) {
    const at = 0.12 + 1.15 * (i / steps) ** 1.5
    tl.call(() => capsuleAudio.crank(), undefined, at)
    tl.to(anim, { turn: i + 1, duration: 0.7 / steps, ease: 'back.out(2)' }, at)
    tl.to(
      anim,
      { lean: (i % 2 ? -1 : 1) * 0.014, duration: 0.1, ease: 'power2.out' },
      at,
    )
    tl.fromTo(
      anim,
      { squash: 0 },
      { squash: 0.4, duration: 0.07, yoyo: true, repeat: 1 },
      at,
    )
  }
  tl.to(anim, { lean: 0, duration: 0.15 }, 1.25)

  tl.addLabel('open', 1.42)
  tl.to(anim, { clamp: 1, duration: 0.12, ease: 'back.out(3)' }, 'open')
  tl.set(
    pose,
    {
      ...DISPENSED_REST,
      visible: true,
      x: WHEEL[0],
      y: WHEEL[1] - WHEEL_R,
      z: BELT_Z,
    },
    'open',
  )
  tl.to(
    pose,
    { y: BALL_ON_BELT, duration: 0.2, ease: 'power2.in' },
    'open+=0.08',
  )
  tl.to(anim, { clamp: 0, duration: 0.3 }, 'open+=0.4')

  tl.addLabel('land', 'open+=0.28')
  tl.call(() => capsuleAudio.dispense(), undefined, 'land')
  tl.to(
    pose,
    { y: '+=0.06', duration: 0.09, yoyo: true, repeat: 1, ease: 'power2.out' },
    'land',
  )
  // Tapis : il l'emporte jusqu'au piston
  const ride = EXIT_X - WHEEL[0]
  tl.to(
    anim,
    { belt: ride, duration: 0.75, ease: 'power2.inOut' },
    'land+=0.12',
  )
  tl.to(
    pose,
    {
      x: EXIT_X,
      yaw: 0.6,
      duration: 0.75,
      ease: 'power2.inOut',
    },
    'land+=0.12',
  )
  tl.call(() => capsuleAudio.rattle(), undefined, 'land+=0.15')

  // Le piston s'arme, siffle, et pousse
  tl.addLabel('push', 'land+=1.02')
  tl.to(
    anim,
    { piston: -0.3, duration: 0.16, ease: 'power2.out' },
    'push-=0.16',
  )
  tl.call(() => capsuleAudio.crank(), undefined, 'push')
  tl.to(anim, { piston: 1, duration: 0.12, ease: 'power3.in' }, 'push')
  tl.fromTo(
    anim,
    { squash: -0.7 },
    { squash: 0, duration: 0.5, ease: 'elastic.out(1.1, 0.4)' },
    'push+=0.08',
  )
  tl.to(
    pose,
    { z: 0.58, roll: 2, duration: 0.32, ease: 'power2.out' },
    'push+=0.06',
  )
  tl.to(
    pose,
    { y: '+=0.07', duration: 0.16, yoyo: true, repeat: 1, ease: 'sine.out' },
    'push+=0.06',
  )
  tl.to(anim, { piston: 0, duration: 0.4 }, 'push+=0.3')
  addLeap(tl, anim, pose, 'push+=0.36')
  tl.to(anim, { steam: 0, duration: 0.5 }, 'leap')
}

function Steam({ anim }: { anim: GearAnim }) {
  const puffs = useRef<(THREE.Mesh | null)[]>([])
  useFrame(({ clock }) => {
    puffs.current.forEach((puff, i) => {
      if (!puff) {
        return
      }
      const t = (clock.elapsedTime * 0.38 + i / 6) % 1
      puff.position.set(
        Math.sin(t * 5 + i) * 0.03 + t * 0.05,
        t * (0.24 + anim.steam * 0.12),
        0,
      )
      puff.scale.setScalar(0.03 + t * 0.07)
      ;(puff.material as THREE.MeshStandardMaterial).opacity =
        Math.sin(t * Math.PI) * (0.18 + anim.steam * 0.4)
    })
  })
  return (
    <group position={[0.46, 1.08, -0.2]}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh
          key={i}
          ref={(m) => {
            puffs.current[i] = m
          }}
        >
          <sphereGeometry args={[1, 16, 12]} />
          <meshStandardMaterial
            color="#ffffff"
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  )
}

// Tapis : lattes qui passent en boucle
function Belt({ anim }: { anim: GearAnim }) {
  const slats = useRef<(THREE.Mesh | null)[]>([])
  const rollers = useRef<(THREE.Mesh | null)[]>([])
  useFrame(() => {
    slats.current.forEach((slat, i) => {
      if (slat) {
        slat.position.x =
          (((i / SLATS.length) * BELT + anim.belt) % BELT) - BELT / 2
      }
    })
    for (const roller of rollers.current) {
      if (roller) {
        roller.rotation.y = -anim.belt / 0.05
      }
    }
  })
  return (
    <group position={[0, BELT_Y, BELT_Z]}>
      {SLATS.map((i) => (
        <mesh
          key={i}
          ref={(m) => {
            slats.current[i] = m
          }}
          position={[0, 0.035, 0]}
          receiveShadow
        >
          <boxGeometry args={[BELT / SLATS.length - 0.008, 0.016, 0.26]} />
          <meshStandardMaterial color="#4a3b3a" roughness={0.6} />
        </mesh>
      ))}
      {[-BELT / 2, 0, BELT / 2].map((x, i) => (
        <mesh
          key={x}
          ref={(m) => {
            rollers.current[i] = m
          }}
          position={[x, -0.012, 0]}
          rotation={FACING}
          castShadow
        >
          <cylinderGeometry args={[0.045, 0.045, 0.3, 8]} />
          <Metal color={COPPER} metalness={0.42} />
        </mesh>
      ))}
      {/* Longeron avant, ouvert devant le piston */}
      <mesh position={[-0.17, 0, 0.145]} castShadow>
        <boxGeometry args={[0.76, 0.06, 0.02]} />
        <Metal color={BRASS} metalness={0.42} />
      </mesh>
      <mesh position={[EXIT_X, 0.012, 0.21]} rotation={[0.12, 0, 0]} castShadow>
        <boxGeometry args={[0.28, 0.016, 0.16]} />
        <Metal color={COPPER} metalness={0.42} />
      </mesh>
    </group>
  )
}

function Gauge({ at, anim }: { at: Vec3; anim: GearAnim }) {
  const needle = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (needle.current) {
      const shiver = Math.sin(clock.elapsedTime * 21) * 0.05
      needle.current.rotation.z =
        1.1 - anim.party * 2.1 + shiver * (0.3 + anim.party)
    }
  })
  return (
    <group position={at}>
      <mesh rotation={FACING} castShadow>
        <cylinderGeometry args={[0.085, 0.085, 0.03, 36]} />
        <Metal color={BRASS} metalness={0.42} />
      </mesh>
      <mesh position={[0, 0, 0.0165]}>
        <circleGeometry args={[0.068, 36]} />
        <meshStandardMaterial color="#fff6e2" roughness={0.5} />
      </mesh>
      <group ref={needle} position={[0, 0, 0.022]}>
        <mesh position={[0, 0.024, 0]}>
          <boxGeometry args={[0.007, 0.056, 0.004]} />
          <meshStandardMaterial color="#3a2a4a" />
        </mesh>
      </group>
    </group>
  )
}

export const ClockworkMachine = forwardRef<MachineHandle, MachineProps>(
  ({ capsuleKind = 'classic' }, ref) => {
    const anim = useMemo<GearAnim>(
      () => ({
        ...RIG_REST,
        turn: 0,
        clamp: 0,
        belt: 0,
        piston: 0,
        steam: 0,
      }),
      [],
    )
    const pose = useMemo(() => ({ ...DISPENSED_REST }), [])
    const wheel = useRef<THREE.Group>(null)
    const pinions = useRef<(THREE.Group | null)[]>([])
    const jaws = useRef<(THREE.Group | null)[]>([])
    const piston = useRef<THREE.Group>(null)
    // Au repos la roue bat la seconde ; le tirage part du cran où elle en est
    const beat = useMemo(() => ({ t: 0 }), [])
    const lightColor = machineLightColor(capsuleKind, '#ffd9a0')

    useMachineRun(ref, anim, pose, (tl) => choreograph(tl, anim, pose, beat))

    useFrame((_, delta) => {
      if (anim.party === 0) {
        beat.t += Math.min(delta, 0.05) * 0.8
      }
      const turned = escapement(beat.t) + anim.turn
      const angle = turned * STEP
      if (wheel.current) {
        wheel.current.rotation.z = angle
        wheel.current.children.forEach((child) => {
          // Les capsules restent droites, comme des nacelles
          if (child.name === 'nacelle') {
            child.rotation.z = -angle
          }
        })
      }
      pinions.current.forEach((pinion, i) => {
        if (pinion) {
          pinion.rotation.z = angle * GEARS[i].ratio
        }
      })
      jaws.current.forEach((jaw, i) => {
        if (jaw) {
          jaw.rotation.z = (i === 0 ? -1 : 1) * anim.clamp * 0.7
        }
      })
      if (piston.current) {
        piston.current.position.z = 0.04 + anim.piston * 0.13
      }
    })

    return (
      <MachineRig
        anim={anim}
        pose={pose}
        kind={capsuleKind}
        lamp={{ position: [0.1, 0.1, 1], color: lightColor, distance: 1.8 }}
      >
        {/* Coffre en bois cerclé de cuivre */}
        <RoundedBox
          args={[1.36, 0.5, 0.8]}
          radius={0.035}
          smoothness={4}
          position={[0, -0.56, 0]}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial color={WOOD} roughness={0.5} clearcoat={0.5} />
        </RoundedBox>
        {[-0.33, -0.8].map((y) => (
          <RoundedBox
            key={y}
            args={[1.4, 0.06, 0.84]}
            radius={0.012}
            position={[0, y, 0]}
            castShadow
          >
            <Metal color={COPPER} metalness={0.42} />
          </RoundedBox>
        ))}
        {RIVETS.map((p) => (
          <mesh key={p.join()} geometry={RIVET} position={p}>
            <Metal color={BRASS} metalness={0.42} />
          </mesh>
        ))}
        <RoundedBox
          args={[0.82, 0.36, 0.02]}
          radius={0.008}
          position={[-0.12, -0.565, 0.395]}
          receiveShadow
        >
          <meshStandardMaterial color={WOOD_DEEP} roughness={0.8} />
        </RoundedBox>
        <Gauge at={[0.49, -0.56, 0.415]} anim={anim} />

        {/* Portique */}
        {[-0.62, 0.3].map((x) => (
          <mesh
            key={x}
            position={[(x + WHEEL[0]) / 2, 0.1, -0.06]}
            rotation={[0, 0, Math.atan2(WHEEL[0] - x, -0.8)]}
            castShadow
          >
            <boxGeometry args={[0.07, 0.95, 0.07]} />
            <meshPhysicalMaterial
              color={WOOD}
              roughness={0.5}
              clearcoat={0.5}
            />
          </mesh>
        ))}

        {/* Grande roue */}
        <group ref={wheel} position={WHEEL}>
          <mesh geometry={BIG_GEAR} castShadow receiveShadow>
            <Metal color={COPPER} metalness={0.42} />
          </mesh>
          <mesh rotation={FACING} castShadow>
            <cylinderGeometry args={[0.1, 0.12, 0.13, 32]} />
            <Metal color={BRASS} metalness={0.42} />
          </mesh>
          {Array.from({ length: SOCKETS }, (_, i) => {
            // Prise 0 en bas tous les huit crans
            const a = -Math.PI / 2 - i * STEP
            return (
              <group
                key={a}
                name="nacelle"
                position={[
                  Math.cos(a) * WHEEL_R,
                  Math.sin(a) * WHEEL_R,
                  BELT_Z - WHEEL[2],
                ]}
              >
                <StockCapsule
                  index={i}
                  kind={capsuleKind}
                  picked={i === 0 ? pose : undefined}
                  scale={0.98}
                />
                <mesh position={[0, 0, -0.1]} rotation={FACING}>
                  <cylinderGeometry args={[0.03, 0.045, 0.06, 16]} />
                  <Metal color={BRASS} metalness={0.42} />
                </mesh>
              </group>
            )
          })}
        </group>

        {/* Mâchoire sous la roue */}
        {[-1, 1].map((side, i) => (
          <group
            key={side}
            ref={(g) => {
              jaws.current[i] = g
            }}
            position={[
              WHEEL[0] + side * 0.16,
              WHEEL[1] - WHEEL_R + 0.02,
              BELT_Z,
            ]}
          >
            <mesh
              position={[-side * 0.02, -0.09, 0]}
              rotation={[0, 0, side * 0.7]}
              castShadow
            >
              <boxGeometry args={[0.025, 0.16, 0.05]} />
              <Metal color={STEEL} metalness={0.7} />
            </mesh>
          </group>
        ))}

        {GEARS.map((g, i) => (
          <group
            key={g.at.join()}
            ref={(el) => {
              pinions.current[i] = el
            }}
            position={g.at}
          >
            <mesh geometry={g.geometry} castShadow>
              <Metal color={g.color} metalness={0.42} />
            </mesh>
            <mesh rotation={FACING}>
              <cylinderGeometry args={[0.028, 0.028, 0.07, 20]} />
              <Metal color={STEEL} metalness={0.7} />
            </mesh>
          </group>
        ))}

        <Belt anim={anim} />

        {/* Chaudière, cheminée et piston */}
        <group position={[0.46, -0.3, -0.2]}>
          <mesh geometry={BOILER} castShadow receiveShadow>
            <Metal color={COPPER} metalness={0.42} />
          </mesh>
          {[0.08, 0.38].map((y) => (
            <mesh key={y} position={[0, y, 0]} rotation={FACING}>
              <torusGeometry args={[0.172, 0.012, 10, 48]} />
              <Metal color={BRASS} metalness={0.42} />
            </mesh>
          ))}
          <mesh geometry={CHIMNEY} position={[0, 0.5, 0]} castShadow>
            <Metal color={BRASS} metalness={0.42} />
          </mesh>
        </group>
        <Steam anim={anim} />
        <group ref={piston} position={[EXIT_X, BALL_ON_BELT, 0.04]}>
          <mesh rotation={FACING} position={[0, 0, -0.1]} castShadow>
            <cylinderGeometry args={[0.03, 0.03, 0.26, 18]} />
            <Metal color={STEEL} metalness={0.75} />
          </mesh>
          <mesh rotation={FACING} position={[0, 0, 0.03]} castShadow>
            <cylinderGeometry args={[0.1, 0.1, 0.035, 32]} />
            <Metal color={BRASS} metalness={0.42} />
          </mesh>
        </group>

        <Bulbs points={LAMPS} anim={anim} color={lightColor} size={0.022} />
      </MachineRig>
    )
  },
)
ClockworkMachine.displayName = 'ClockworkMachine'
