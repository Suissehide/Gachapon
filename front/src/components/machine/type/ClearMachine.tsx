import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { type ReactNode, useRef } from 'react'
import * as THREE from 'three'

import { type BodyProps, createGashapon } from './gashapon/createGashapon'
import type { MachineAnim, Tank } from './gashapon/machineAnim'
import {
  Bulge,
  Coin,
  CoinSlot,
  Crank,
  GlassSkin,
  LedRing,
} from './gashapon/parts'
import {
  Chute,
  Enamel,
  FACING,
  gear,
  latheOf,
  Metal,
  Neon,
  type Vec3,
} from './shared/parts'

// Translucide : la machine a elle-même la forme d'une capsule. Dôme clair,
// coque teintée où l'on voit tourner les engrenages de la molette.

const WHITE = '#f7fafc'
const AQUA = '#12b5d6'
const CORAL = '#ff7d52'
const SUN = '#ffd23f'
const PINK = '#ff4f9a'

const TANK: Tank = { y: 0.4, r: 0.45, height: 0.66 }

const dome = (r: number, h: number, from: number): [number, number][] =>
  Array.from({ length: 14 }, (_, i) => {
    const a = ((i + 1) / 14) * (Math.PI / 2)
    return [Math.cos(a) * r + 0.0001, from + Math.sin(a) * h]
  })
const GLASS = latheOf(
  [[0.45, -0.34], [0.455, 0], [0.455, 0.2], ...dome(0.455, 0.42, 0.2)],
  64,
)
const SHELL = latheOf(
  [
    [0.36, -0.83],
    [0.43, -0.8],
    [0.475, -0.73],
    [0.495, -0.6],
    [0.5, -0.4],
    [0.5, -0.02],
  ],
  64,
)
const BELT = latheOf(
  [
    [0.46, -0.05],
    [0.515, -0.05],
    [0.525, 0],
    [0.515, 0.05],
    [0.455, 0.065],
    [0, 0.055],
  ],
  64,
)

const BIG = gear(0.19, 14, 0.05)
const SMALL = gear(0.125, 9, 0.05)

const KNOB: Vec3 = [0, -0.255, 0.485]
const SLOT: Vec3 = [0.315, -0.235, 0.425]

// Engrenage mené par la molette ; `ratio` négatif : il tourne à contresens
function Gear({
  anim,
  at,
  ratio,
  geometry,
  children,
}: {
  anim: MachineAnim
  at: Vec3
  ratio: number
  geometry: THREE.BufferGeometry
  children: ReactNode
}) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.z =
        -(anim.knobRot * 1.4 + clock.elapsedTime * 0.12) * ratio
    }
  })
  return (
    <group ref={ref} position={at}>
      <mesh geometry={geometry} castShadow>
        {children}
      </mesh>
    </group>
  )
}

function ClearBody({ anim, lightColor }: BodyProps) {
  return (
    <>
      <GlassSkin anim={anim} geometry={GLASS} y={0.4} />
      <mesh position={[0, 1.03, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.15, 0.05, 40]} />
        <Enamel color={CORAL} />
      </mesh>
      <mesh position={[0, 1.075, 0]} castShadow>
        <sphereGeometry args={[0.052, 28, 20]} />
        <Enamel color={WHITE} />
      </mesh>
      <Bulge anim={anim} at={0.4} amount={0.08}>
        <mesh geometry={BELT} castShadow receiveShadow>
          <Enamel color={CORAL} />
        </mesh>
        <LedRing anim={anim} color={lightColor} y={0} radius={0.522} />
      </Bulge>

      <Bulge anim={anim} at={0.8} amount={0.07}>
        {/* Mécanique : colonne centrale lumineuse et train d'engrenages */}
        <mesh position={[0, -0.42, -0.1]}>
          <cylinderGeometry args={[0.055, 0.055, 0.74, 24]} />
          <Neon color={lightColor} />
        </mesh>
        <Gear anim={anim} at={[-0.27, -0.24, 0.12]} ratio={1} geometry={BIG}>
          <Enamel color={SUN} />
        </Gear>
        <Gear
          anim={anim}
          at={[-0.3, -0.53, 0.12]}
          ratio={-14 / 9}
          geometry={SMALL}
        >
          <Enamel color={PINK} />
        </Gear>
        <Gear anim={anim} at={[0.27, -0.5, 0.1]} ratio={-1} geometry={BIG}>
          <Enamel color={WHITE} />
        </Gear>
        <Gear
          anim={anim}
          at={[0.29, -0.2, 0.1]}
          ratio={14 / 9}
          geometry={SMALL}
        >
          <Enamel color={PINK} />
        </Gear>

        <mesh geometry={SHELL} renderOrder={2}>
          <meshPhysicalMaterial
            color={AQUA}
            transparent
            opacity={0.22}
            roughness={0.08}
            clearcoat={1}
            clearcoatRoughness={0.03}
            envMapIntensity={1.3}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, -0.82, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.46, 0.5, 0.06, 64]} />
          <Enamel color={CORAL} />
        </mesh>
        <RoundedBox
          args={[0.44, 0.68, 0.12]}
          radius={0.055}
          smoothness={6}
          position={[0, -0.41, 0.41]}
          castShadow
          receiveShadow
        >
          <Enamel color={WHITE} />
        </RoundedBox>
        {/* Molette : anneau de lumière et bille */}
        <Crank anim={anim} at={KNOB}>
          <mesh rotation={FACING} castShadow>
            <cylinderGeometry args={[0.13, 0.14, 0.05, 48]} />
            <Metal color="#dfe8ee" metalness={0.5} />
          </mesh>
          <mesh position={[0, 0, 0.026]}>
            <torusGeometry args={[0.108, 0.009, 10, 48]} />
            <Neon color={lightColor} />
          </mesh>
          <mesh position={[0, 0.062, 0.05]} castShadow>
            <sphereGeometry args={[0.04, 28, 20]} />
            <Enamel color={CORAL} />
          </mesh>
        </Crank>
        <CoinSlot at={SLOT} plate={<Enamel color={WHITE} />} />
        <Coin anim={anim} at={SLOT} />
        <Chute
          anim={anim}
          frame={<Metal color="#dfe8ee" metalness={0.5} />}
          tray={<Enamel color={WHITE} />}
          door="#a9ecf7"
        />
      </Bulge>
    </>
  )
}

export const ClearMachine = createGashapon({
  Body: ClearBody,
  tank: TANK,
  lamp: { position: [0, 0.75, 0.2], color: '#7ff0ff' },
})
