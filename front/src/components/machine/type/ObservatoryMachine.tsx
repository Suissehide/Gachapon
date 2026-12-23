import { useFrame } from '@react-three/fiber'
import type gsap from 'gsap'
import { forwardRef, useMemo, useRef } from 'react'
import * as THREE from 'three'

import { capsuleAudio } from '../capsule/capsuleAudio'
import { machineLightColor } from '../capsule/capsuleConfig'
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
  Enamel,
  FACING,
  latheOf,
  MachineRig,
  Metal,
  Neon,
  Specks,
  StockCapsule,
  type Vec3,
} from './shared/parts'

// Observatoire : les capsules tournent comme des planètes sous une coupole
// étoilée. Les anneaux s'alignent, l'une tombe dans la lunette, qui bascule
// vers le joueur et la tire.

const NIGHT = '#232c66'
const NIGHT_DEEP = '#141a40'
const BRASS = '#f5c56b'

const SKY: Vec3 = [0, 0.5, 0]
const DOME_R = 0.74
const PLANET_SCALE = 0.8

// Anneaux : rayon, inclinaison, vitesse de croisière, planètes. L'ordre sert
// aussi de numéro de capsule ; la choisie est la première du grand anneau.
const RINGS = [
  { r: 0.27, tilt: [0.5, 0.25], speed: 0.5, planets: [3] },
  { r: 0.44, tilt: [-0.32, -0.3], speed: -0.34, planets: [1, 5] },
  { r: 0.61, tilt: [0.18, 0.2], speed: 0.24, planets: [0, 4, 7] },
] as const
// Alignés, les anneaux penchent ensemble vers le joueur
const TILT = 0.3
const FRONT_Y = SKY[1] - Math.sin(TILT) * RINGS[2].r
const FRONT_Z = Math.cos(TILT) * RINGS[2].r

// Lunette : pivot, longueur, et inclinaisons au repos puis face au joueur
const PIVOT: Vec3 = [0, -0.36, 0.44]
const TUBE = 0.36
const UP = 1.28
const AIMED = 0.2

const PEDESTAL = latheOf([
  [0, -0.85],
  [0.52, -0.85],
  [0.54, -0.82],
  [0.52, -0.77],
  [0.44, -0.74],
  [0.36, -0.66],
  [0.27, -0.48],
  [0.235, -0.32],
  [0.27, -0.26],
  [0.36, -0.23],
  [0.37, -0.19],
  [0.2, -0.16],
  [0, -0.15],
])
const PEDESTAL_RINGS = [
  { r: 0.5, y: -0.765, tube: 0.014 },
  { r: 0.243, y: -0.34, tube: 0.018 },
  { r: 0.37, y: -0.21, tube: 0.014 },
]
const DOME = new THREE.SphereGeometry(DOME_R, 56, 36, Math.PI, Math.PI)
// Demi-cercle du pôle au pôle, plaqué sur le fond de la coupole
const MERIDIAN = new THREE.TorusGeometry(DOME_R - 0.004, 0.012, 8, 48, Math.PI)
MERIDIAN.rotateZ(Math.PI / 2)
const BARREL = latheOf([
  [0, -0.1],
  [0.085, -0.1],
  [0.1, -0.08],
  [0.122, -0.05],
  [0.122, 0.2],
  [0.114, 0.2],
  [0.114, -0.04],
  [0, -0.05],
])
const NOZZLE = latheOf([
  [0.111, 0.02],
  [0.111, TUBE - 0.03],
  [0.138, TUBE - 0.025],
  [0.142, TUBE],
  [0.128, TUBE + 0.005],
  [0.104, TUBE - 0.03],
  [0.104, 0.02],
])
const LEDS = Array.from({ length: 28 }, (_, i): Vec3 => {
  const a = (i / 28) * Math.PI * 2
  return [Math.sin(a) * 0.485, -0.735, Math.cos(a) * 0.485]
})

type SkyAnim = typeof RIG_REST & {
  // Anneaux (0 = chacun de travers, 1 = tous alignés)
  align: number
  // Lunette : élévation, tirage du fût, place de la capsule dans le tube
  aim: number
  extend: number
  load: number
}

function choreograph(
  tl: gsap.core.Timeline,
  anim: SkyAnim,
  orbits: number[],
  pose: DispensedPose,
) {
  // La mécanique s'emballe, puis chaque anneau se cale face au joueur
  tl.call(() => capsuleAudio.crank())
  tl.to(anim, { party: 1, duration: 0.5 })
  tl.to(anim, { squash: 0.35, duration: 0.12, yoyo: true, repeat: 1 }, '<')
  RINGS.forEach((ring, i) => {
    const way = Math.sign(ring.speed)
    tl.to(
      orbits,
      {
        [i]: () =>
          (Math.round(orbits[i] / (Math.PI * 2)) + way * 2) * Math.PI * 2,
        duration: 1.7 + i * 0.16,
        ease: 'power2.inOut',
      },
      0.1,
    )
  })
  tl.to(anim, { align: 1, duration: 1.3, ease: 'back.out(1.4)' }, 0.75)
  tl.call(() => capsuleAudio.crank(), undefined, 1.6)

  // La planète se décroche et tombe dans la lunette
  tl.addLabel('drop', 2.12)
  tl.fromTo(anim, { flash: 1 }, { flash: 0, duration: 0.4 }, 'drop')
  tl.set(
    pose,
    {
      ...DISPENSED_REST,
      visible: true,
      y: FRONT_Y,
      z: FRONT_Z,
      scale: PLANET_SCALE,
    },
    'drop',
  )
  tl.to(
    pose,
    {
      y: PIVOT[1] + Math.sin(UP) * TUBE,
      z: PIVOT[2] + Math.cos(UP) * TUBE,
      roll: 1.2,
      duration: 0.3,
      ease: 'power2.in',
    },
    'drop',
  )

  // Elle suit ensuite le tube : la lunette encaisse, bascule, s'arme et tire
  const seat = () => {
    pose.y = PIVOT[1] + Math.sin(anim.aim) * anim.load
    pose.z = PIVOT[2] + Math.cos(anim.aim) * anim.load
  }
  tl.fromTo(
    anim,
    { load: TUBE },
    { load: 0.07, duration: 0.1, ease: 'none', onUpdate: seat },
    'drop+=0.3',
  )
  tl.call(() => capsuleAudio.dispense(), undefined, 'drop+=0.36')
  tl.to(anim, { squash: 0.6, duration: 0.1, yoyo: true, repeat: 1 }, '<')
  tl.to(
    anim,
    { aim: AIMED, duration: 0.55, ease: 'back.inOut(1.5)', onUpdate: seat },
    'drop+=0.46',
  )
  tl.to(anim, { extend: -0.09, duration: 0.2, ease: 'power2.out' })
  tl.addLabel('fire')
  tl.call(() => capsuleAudio.crank(), undefined, 'fire')
  tl.to(anim, { extend: 0.07, duration: 0.08, ease: 'power3.out' }, 'fire')
  tl.to(anim, { extend: 0, duration: 0.5, ease: 'elastic.out(1, 0.4)' })
  tl.fromTo(
    anim,
    { squash: -0.7 },
    { squash: 0, duration: 0.5, ease: 'elastic.out(1.1, 0.4)' },
    'fire',
  )
  tl.to(
    anim,
    { load: 0.5, duration: 0.26, ease: 'power2.out', onUpdate: seat },
    'fire',
  )
  tl.to(pose, { scale: 1, duration: 0.2 }, 'fire')
  addLeap(tl, anim, pose, 'fire+=0.3')
}

function Sun({ color }: { color: string }) {
  const halo = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    halo.current?.scale.setScalar(1 + Math.sin(clock.elapsedTime * 2) * 0.06)
  })
  return (
    <>
      <mesh>
        <sphereGeometry args={[0.085, 32, 24]} />
        <Neon color="#fff0c2" />
      </mesh>
      <mesh ref={halo}>
        <sphereGeometry args={[0.112, 32, 24]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.35}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </>
  )
}

export const ObservatoryMachine = forwardRef<MachineHandle, MachineProps>(
  ({ capsuleKind = 'classic' }, ref) => {
    const anim = useMemo<SkyAnim>(
      () => ({ ...RIG_REST, align: 0, aim: UP, extend: 0, load: TUBE }),
      [],
    )
    // À part d'`anim` : le tirage part de l'angle où en sont les planètes
    const orbits = useMemo(() => [0.9, 2.2, 0.7], [])
    const pose = useMemo(() => ({ ...DISPENSED_REST }), [])
    const rings = useRef<(THREE.Group | null)[]>([])
    const tube = useRef<THREE.Group>(null)
    const nozzle = useRef<THREE.Group>(null)
    const lightColor = machineLightColor(capsuleKind, '#ffc46b')

    useMachineRun(ref, anim, pose, (tl) => choreograph(tl, anim, orbits, pose))

    useFrame((_, delta) => {
      RINGS.forEach((ring, i) => {
        if (anim.party === 0) {
          orbits[i] += ring.speed * Math.min(delta, 0.05)
        }
        const free = 1 - anim.align
        rings.current[i]?.rotation.set(
          THREE.MathUtils.lerp(TILT, ring.tilt[0], free),
          0,
          ring.tilt[1] * free,
        )
        const spin = rings.current[i]?.children[0]
        if (spin) {
          spin.rotation.y = orbits[i]
        }
      })
      if (tube.current) {
        tube.current.rotation.x = -anim.aim
      }
      if (nozzle.current) {
        nozzle.current.position.z = anim.extend
      }
    })

    return (
      <MachineRig
        anim={anim}
        pose={pose}
        kind={capsuleKind}
        lamp={{ position: [0, 0.5, 0.05], color: lightColor, distance: 2.2 }}
      >
        <mesh geometry={PEDESTAL} castShadow receiveShadow>
          <Enamel color={NIGHT} />
        </mesh>
        {PEDESTAL_RINGS.map((ring) => (
          <mesh key={ring.y} position={[0, ring.y, 0]} rotation={FACING}>
            <torusGeometry args={[ring.r, ring.tube, 12, 56]} />
            <Metal color={BRASS} metalness={0.45} />
          </mesh>
        ))}
        <Bulbs points={LEDS} anim={anim} color={lightColor} size={0.013} />

        {/* Coupole ouverte vers le joueur, ciel à l'intérieur */}
        <group position={SKY} rotation={[-0.14, 0, 0]}>
          <mesh geometry={DOME} receiveShadow castShadow>
            <meshPhysicalMaterial
              color={NIGHT_DEEP}
              roughness={0.85}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh castShadow>
            <torusGeometry args={[DOME_R, 0.032, 16, 80]} />
            <Metal color={BRASS} metalness={0.45} />
          </mesh>
          {[-0.62, 0, 0.62].map((x) => (
            <mesh
              key={x}
              geometry={MERIDIAN}
              rotation={[0, x - Math.PI / 2, 0]}
            >
              <Metal color={BRASS} metalness={0.45} />
            </mesh>
          ))}
          <Specks
            count={90}
            color="#cfe0ff"
            center={[0, 0, -0.36]}
            radii={[0.55, 0.55, 0.2]}
            size={34}
          />
        </group>

        {/* Mécanique céleste */}
        <mesh position={[0, 0.13, 0]} castShadow>
          <cylinderGeometry args={[0.016, 0.03, 0.62, 16]} />
          <Metal color={BRASS} metalness={0.45} />
        </mesh>
        <group position={SKY}>
          <Sun color={lightColor} />
          {RINGS.map((ring, i) => (
            <group
              key={ring.r}
              ref={(g) => {
                rings.current[i] = g
              }}
            >
              <group>
                <mesh rotation={FACING}>
                  <torusGeometry args={[ring.r, 0.009, 10, 96]} />
                  <Metal color={BRASS} metalness={0.45} />
                </mesh>
                {ring.planets.map((index, n) => {
                  const a = (n / ring.planets.length) * Math.PI * 2
                  return (
                    <StockCapsule
                      key={index}
                      index={index}
                      kind={capsuleKind}
                      position={[Math.sin(a) * ring.r, 0, Math.cos(a) * ring.r]}
                      picked={index === 0 ? pose : undefined}
                      scale={PLANET_SCALE}
                    />
                  )
                })}
              </group>
            </group>
          ))}
        </group>

        {/* Lunette sur sa fourche */}
        <mesh position={[0, -0.47, 0.32]} rotation={[-0.85, 0, 0]} castShadow>
          <cylinderGeometry args={[0.035, 0.05, 0.3, 16]} />
          <Metal color={BRASS} metalness={0.45} />
        </mesh>
        {[-0.14, 0.14].map((x) => (
          <mesh
            key={x}
            position={[x, PIVOT[1], PIVOT[2]]}
            rotation={[0, 0, Math.PI / 2]}
            castShadow
          >
            <cylinderGeometry args={[0.055, 0.055, 0.03, 24]} />
            <Metal color={BRASS} metalness={0.45} />
          </mesh>
        ))}
        <group ref={tube} position={PIVOT}>
          <mesh geometry={BARREL} rotation={FACING} castShadow>
            <Enamel color={NIGHT} />
          </mesh>
          <group ref={nozzle}>
            <mesh geometry={NOZZLE} rotation={FACING} castShadow>
              <Metal color={BRASS} metalness={0.45} />
            </mesh>
          </group>
        </group>
      </MachineRig>
    )
  },
)

ObservatoryMachine.displayName = 'ObservatoryMachine'
