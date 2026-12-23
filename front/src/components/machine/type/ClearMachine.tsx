import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { type ReactNode, useMemo, useRef } from 'react'
import * as THREE from 'three'

import { CLASSIC_SHELL_COLOR } from '../capsule/capsuleMaterials'
import { MiniCapsule } from '../capsule/MiniCapsule'
import { type BodyProps, createGashapon } from './gashapon/createGashapon'
import type { MachineAnim, Tank } from './gashapon/machineAnim'
import { Bulge, Coin, CoinSlot, Crank, LedRing } from './gashapon/parts'
import {
  Chute,
  Enamel,
  FACING,
  gear,
  latheOf,
  Metal,
  Neon,
  tubeOf,
  type Vec3,
} from './shared/parts'

// Translucide : le plastique teinté des consoles des années 90. Une seule
// coque en forme de gourde, sans rien d'opaque autour : on voit le toboggan,
// les engrenages, le circuit et les câbles, et la capsule qui descend.

const TINT = '#7a2fe0'
const LIME = '#b6f22e'
const SUN = '#ffc51f'
const CYAN = '#19c9e6'
const RED = '#ff4757'
const BOARD = '#0d9b62'
const COPPER = '#e8894a'

const TANK: Tank = { y: 0.52, r: 0.47, count: 20 }

// Profil lissé d'une pièce : globe, taille pincée, base ronde
const SHELL = latheOf(
  new THREE.SplineCurve(
    [
      [0.3, -0.8],
      [0.45, -0.74],
      [0.525, -0.55],
      [0.52, -0.3],
      [0.43, -0.06],
      [0.385, 0.08],
      [0.44, 0.26],
      [0.495, 0.5],
      [0.45, 0.76],
      [0.3, 0.93],
      [0.12, 0.99],
      [0.001, 1],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  )
    .getPoints(72)
    .map((p) => [Math.max(0.001, p.x), p.y]),
  72,
)

// Poignée de transport
const HANDLE = tubeOf(
  [
    [-0.34, 0.86, 0],
    [-0.36, 1.06, 0],
    [-0.2, 1.2, 0],
    [0, 1.225, 0],
    [0.2, 1.2, 0],
    [0.36, 1.06, 0],
    [0.34, 0.86, 0],
  ],
  0.042,
  64,
  18,
)

// Toboggan : une hélice qui part sous le globe et finit derrière la trappe
const TURNS = 1.75
const slide = (k: number, r = 0.29): Vec3 => {
  const a = Math.PI / 2 - (1 - k) * TURNS * Math.PI * 2
  return [Math.cos(a) * r, 0.02 - k * 0.55, Math.sin(a) * r]
}
const RAIL = (r: number) =>
  tubeOf(
    Array.from({ length: 49 }, (_, i) => slide(i / 48, r)),
    0.013,
    140,
    8,
  )
const RAILS = [RAIL(0.2), RAIL(0.37)]

const CABLES: [string, Vec3[]][] = [
  [
    RED,
    [
      [-0.12, -0.12, -0.3],
      [-0.36, -0.2, -0.18],
      [-0.42, -0.45, 0.02],
      [-0.2, -0.7, 0.1],
    ],
  ],
  [
    SUN,
    [
      [-0.06, -0.12, -0.3],
      [-0.33, -0.3, -0.24],
      [-0.38, -0.55, -0.02],
      [-0.12, -0.72, 0.08],
    ],
  ],
  [
    CYAN,
    [
      [0.12, -0.12, -0.3],
      [0.37, -0.24, -0.16],
      [0.43, -0.5, 0.0],
      [0.2, -0.7, 0.1],
    ],
  ],
]
const CABLE_TUBES = CABLES.map(
  ([color, points]) => [color, tubeOf(points, 0.013, 40)] as const,
)

const BIG = gear(0.15, 13, 0.045)
const SMALL = gear(0.095, 8, 0.045)

const KNOB: Vec3 = [0, -0.225, 0.51]
const SLOT: Vec3 = [0.235, -0.225, 0.475]

// ── Plastique teinté ──────────────────────────────────────────────────────

// La couleur se concentre là où le regard traverse le plus de matière : claire
// de face, saturée sur la tranche, avec un filet clair tout au bord.
const plasticFrag = /* glsl */ `
  uniform vec3 uTint;
  uniform float uDepth;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    float f = max(0.0, 1.0 - abs(dot(normalize(vN), normalize(vV))));
    float thick = pow(f, 1.8);
    float rim = smoothstep(0.86, 0.97, f);
    vec3 col = mix(uTint, uTint * 0.62, thick);
    col = mix(col, vec3(0.93, 0.86, 1.0), rim * 0.55);
    float a = (0.13 + thick * 0.72) * uDepth;
    gl_FragColor = vec4(col, min(0.94, a));
    #include <colorspace_fragment>
  }
`
const plasticVert = /* glsl */ `
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vN = normalMatrix * normal;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`

function Plastic({ geometry }: { geometry: THREE.BufferGeometry }) {
  const [inner, outer] = useMemo(
    () =>
      [0.7, 1].map((depth) => ({
        uTint: { value: new THREE.Color(TINT) },
        uDepth: { value: depth },
      })),
    [],
  )
  return (
    <>
      {/* Paroi du fond, vue par l'intérieur */}
      <mesh geometry={geometry} renderOrder={-1}>
        <shaderMaterial
          vertexShader={plasticVert}
          fragmentShader={plasticFrag}
          uniforms={inner}
          side={THREE.BackSide}
          transparent
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={geometry} renderOrder={3}>
        <shaderMaterial
          vertexShader={plasticVert}
          fragmentShader={plasticFrag}
          uniforms={outer}
          transparent
          depthWrite={false}
        />
      </mesh>
      {/* Reflets du studio sur le poli */}
      <mesh geometry={geometry} renderOrder={4}>
        <meshPhysicalMaterial
          color="#ffffff"
          transparent
          opacity={0.07}
          roughness={0.03}
          clearcoat={1}
          clearcoatRoughness={0}
          envMapIntensity={2}
          depthWrite={false}
        />
      </mesh>
    </>
  )
}

// ── Mécanique ─────────────────────────────────────────────────────────────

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
        -(anim.knobRot * 1.4 + clock.elapsedTime * 0.25) * ratio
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

// La capsule avalée dévale le toboggan jusqu'à la trappe
function Slide({ anim, kind }: Pick<BodyProps, 'anim' | 'kind'>) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    const k = (anim.gulp + 0.3) / 1.5
    const ball = ref.current
    if (!ball) {
      return
    }
    ball.visible = k > 0 && k < 1
    const [x, y, z] = slide(THREE.MathUtils.clamp(k, 0, 1))
    ball.position.set(x, y + 0.09, z)
    ball.rotation.set(k * 14, k * 9, 0)
  })
  return (
    <>
      {RAILS.map((rail) => (
        <mesh key={rail.uuid} geometry={rail} castShadow>
          <Enamel color={LIME} />
        </mesh>
      ))}
      <group ref={ref} visible={false} scale={0.85}>
        <MiniCapsule kind={kind} color={CLASSIC_SHELL_COLOR} />
      </group>
    </>
  )
}

// Circuit imprimé dressé au fond, puces, pistes et voyants
function Board({ lightColor }: { lightColor: string }) {
  return (
    <group position={[0, -0.36, -0.36]}>
      <RoundedBox args={[0.46, 0.5, 0.02]} radius={0.01}>
        <Enamel color={BOARD} />
      </RoundedBox>
      {[-0.16, -0.05, 0.06, 0.17].map((x, i) => (
        <mesh key={x} position={[x, 0, 0.012]}>
          <boxGeometry args={[0.012, 0.3 + (i % 2) * 0.12, 0.004]} />
          <Metal color={COPPER} />
        </mesh>
      ))}
      <RoundedBox
        args={[0.17, 0.12, 0.03]}
        radius={0.008}
        position={[0, 0.1, 0.022]}
      >
        <Enamel color="#231a33" />
      </RoundedBox>
      <mesh position={[-0.17, 0.19, 0.02]}>
        <sphereGeometry args={[0.018, 16, 12]} />
        <Neon color={lightColor} />
      </mesh>
      <mesh position={[0.17, 0.19, 0.02]}>
        <sphereGeometry args={[0.018, 16, 12]} />
        <Neon color={LIME} />
      </mesh>
    </group>
  )
}

const FEET: [number, number, string][] = [
  [-0.27, 0.27, LIME],
  [0.27, 0.27, SUN],
  [-0.27, -0.27, CYAN],
  [0.27, -0.27, RED],
]

function ClearBody({ anim, lightColor, kind }: BodyProps) {
  return (
    <>
      <Bulge anim={anim} at={0.35} amount={0.06}>
        <Plastic geometry={SHELL} />
      </Bulge>
      <Plastic geometry={HANDLE} />
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * 0.34, 0.86, 0]}
          rotation={[0, 0, side * -0.5]}
          castShadow
        >
          <cylinderGeometry args={[0.058, 0.064, 0.07, 28]} />
          <Enamel color={LIME} />
        </mesh>
      ))}

      {/* Plancher du globe, percé pour laisser tomber la capsule */}
      <mesh position={[0, 0.075, 0]} rotation={FACING} receiveShadow>
        <torusGeometry args={[0.27, 0.09, 12, 56]} />
        <Enamel color={SUN} />
      </mesh>
      <LedRing anim={anim} color={lightColor} y={0.085} radius={0.366} />

      <Board lightColor={lightColor} />
      {CABLE_TUBES.map(([color, geometry]) => (
        <mesh key={color} geometry={geometry} castShadow>
          <Enamel color={color} />
        </mesh>
      ))}
      <mesh position={[0, -0.36, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 0.8, 24]} />
        <Metal color="#eef1f6" metalness={0.6} />
      </mesh>
      <Slide anim={anim} kind={kind} />
      <Gear anim={anim} at={[-0.3, -0.42, 0.24]} ratio={1} geometry={BIG}>
        <Enamel color={SUN} />
      </Gear>
      <Gear
        anim={anim}
        at={[-0.27, -0.645, 0.24]}
        ratio={-13 / 8}
        geometry={SMALL}
      >
        <Enamel color={RED} />
      </Gear>
      <Gear anim={anim} at={[0.3, -0.48, 0.24]} ratio={-1} geometry={BIG}>
        <Enamel color={CYAN} />
      </Gear>

      <mesh position={[0, -0.785, 0]} receiveShadow>
        <cylinderGeometry args={[0.32, 0.29, 0.05, 56]} />
        <Enamel color={TINT} />
      </mesh>
      {FEET.map(([x, z, color]) => (
        <mesh key={color} position={[x, -0.785, z]} castShadow>
          <sphereGeometry args={[0.085, 28, 20]} />
          <Enamel color={color} />
        </mesh>
      ))}

      {/* Molette, fente et trappe, posées sur la coque sans façade */}
      <mesh position={[KNOB[0], KNOB[1], KNOB[2] - 0.03]} rotation={FACING}>
        <cylinderGeometry args={[0.14, 0.15, 0.03, 48]} />
        <Metal color="#eef1f6" metalness={0.6} />
      </mesh>
      <Crank anim={anim} at={KNOB}>
        <mesh rotation={FACING} castShadow>
          <cylinderGeometry args={[0.112, 0.122, 0.045, 48]} />
          <Enamel color={LIME} />
        </mesh>
        <RoundedBox
          args={[0.2, 0.05, 0.06]}
          radius={0.024}
          smoothness={4}
          position={[0, 0, 0.045]}
          castShadow
        >
          <Enamel color={TINT} />
        </RoundedBox>
      </Crank>
      <CoinSlot at={SLOT} plate={<Enamel color={SUN} />} />
      <Coin anim={anim} at={SLOT} />
      <group position={[0, 0, 0.03]}>
        <Chute
          anim={anim}
          frame={<Enamel color={LIME} />}
          tray={<Enamel color={TINT} />}
          door="#d9c2ff"
        />
      </group>
    </>
  )
}

export const ClearMachine = createGashapon({
  Body: ClearBody,
  tank: TANK,
  lamp: { position: [0, 0.1, 0.1], color: '#d58bff' },
})
