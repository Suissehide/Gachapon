import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { type ReactNode, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

import { CLASSIC_SHELL_COLOR } from '../capsule/capsuleMaterials'
import { MiniCapsule } from '../capsule/MiniCapsule'
import { type BodyProps, createGashapon } from './gashapon/createGashapon'
import { GLOBE_R, GLOBE_Y, type MachineAnim } from './gashapon/machineAnim'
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
  tubeOf,
  type Vec3,
} from './shared/parts'

// Translucide : le gashapon classique, moulé dans un acrylique épais. Tout ce
// qui était peint devient transparent, on voit la mécanique et le toboggan où
// la capsule dévale jusqu'à la trappe.

const CORAL = '#ff6a4d'
const SUN = '#ffb52e'
const AQUA = '#1fb8d9'
const PINK = '#f2548c'
const STEEL = '#eef2f7'

const COLLAR = latheOf(
  [
    [0.36, -0.1],
    [0.47, -0.08],
    [0.505, -0.03],
    [0.5, 0.025],
    [0.465, 0.06],
    [0.425, 0.09],
    [0.395, 0.14],
    [0.37, 0.165],
  ],
  64,
)
const CAP = latheOf(
  [
    [0.33, 0.935],
    [0.35, 0.95],
    [0.345, 0.985],
    [0.31, 1.03],
    [0.24, 1.085],
    [0.14, 1.12],
    [0.07, 1.13],
    [0.055, 1.17],
    [0, 1.18],
  ],
  64,
)
const KNOP = new THREE.SphereGeometry(0.066, 32, 24)
const GLASS = new THREE.SphereGeometry(GLOBE_R, 48, 40)
const BODY = new RoundedBoxGeometry(1, 0.66, 0.88, 8, 0.12)
// Paroi intérieure : c'est l'écart entre les deux qui fait voir l'épaisseur
const BODY_INNER = new RoundedBoxGeometry(0.9, 0.56, 0.78, 8, 0.08)
const BASE = new RoundedBoxGeometry(1.12, 0.11, 1, 6, 0.05)

// Toboggan : une hélice qui part sous le globe et finit derrière la trappe
const TURNS = 1.5
const slide = (k: number, r = 0.25): Vec3 => {
  const a = Math.PI / 2 - (1 - k) * TURNS * Math.PI * 2
  return [Math.cos(a) * r, 0.04 - k * 0.62, Math.sin(a) * r]
}
const RAILS = [0.17, 0.33].map((r) =>
  tubeOf(
    Array.from({ length: 49 }, (_, i) => slide(i / 48, r)),
    0.011,
    140,
    8,
  ),
)
const TIES = Array.from({ length: 22 }, (_, i) => {
  const k = (i + 0.5) / 22
  return tubeOf([slide(k, 0.17), slide(k, 0.25), slide(k, 0.33)], 0.007, 4, 6)
})

const BIG = gear(0.15, 13, 0.04)
const SMALL = gear(0.095, 8, 0.04)

const KNOB: Vec3 = [0, -0.255, 0.475]
const SLOT: Vec3 = [0.27, -0.235, 0.465]

// ── Acrylique ─────────────────────────────────────────────────────────────

// Presque invisible de face ; la lumière se concentre dans la tranche, où elle
// se décompose : cyan d'un côté, rose de l'autre, un filet blanc tout au bord.
const acrylicFrag = /* glsl */ `
  uniform float uPower;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vec3 n = normalize(vN);
    float f = max(0.0, 1.0 - abs(dot(n, normalize(vV))));
    float edge = pow(f, 1.7);
    float side = 0.5 + 0.5 * dot(n, normalize(vec3(0.8, 0.5, 0.0)));
    vec3 cool = vec3(0.10, 0.62, 0.86);
    vec3 warm = vec3(0.98, 0.36, 0.42);
    vec3 col = mix(cool, warm, smoothstep(0.15, 0.95, side));
    col = mix(col, vec3(1.0), smoothstep(0.8, 0.98, f) * 0.55);
    float a = (0.03 + edge) * uPower;
    gl_FragColor = vec4(col, min(0.92, a));
    #include <colorspace_fragment>
  }
`
const acrylicVert = /* glsl */ `
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vN = normalMatrix * normal;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`

function Acrylic({
  geometry,
  power = 1,
}: {
  geometry: THREE.BufferGeometry
  power?: number
}) {
  const [back, front] = useMemo(
    () => [{ uPower: { value: power * 0.6 } }, { uPower: { value: power } }],
    [power],
  )
  return (
    <>
      <mesh geometry={geometry} renderOrder={-1}>
        <shaderMaterial
          vertexShader={acrylicVert}
          fragmentShader={acrylicFrag}
          uniforms={back}
          side={THREE.BackSide}
          transparent
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={geometry} renderOrder={3}>
        <shaderMaterial
          vertexShader={acrylicVert}
          fragmentShader={acrylicFrag}
          uniforms={front}
          transparent
          depthWrite={false}
        />
      </mesh>
      {/* Reflets du studio sur le poli */}
      <mesh geometry={geometry} renderOrder={4}>
        <meshPhysicalMaterial
          color="#ffffff"
          transparent
          opacity={0.05}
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
      <mesh rotation={FACING}>
        <cylinderGeometry args={[0.026, 0.026, 0.09, 20]} />
        <Metal color={STEEL} metalness={0.6} />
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
    ball.position.set(x, y + 0.085, z)
    ball.rotation.set(k * 14, k * 9, 0)
  })
  return (
    <>
      {RAILS.map((rail) => (
        <mesh key={rail.uuid} geometry={rail} castShadow>
          <Metal color={STEEL} metalness={0.6} />
        </mesh>
      ))}
      {TIES.map((tie) => (
        <mesh key={tie.uuid} geometry={tie}>
          <Metal color={STEEL} metalness={0.6} />
        </mesh>
      ))}
      <group ref={ref} visible={false} scale={0.85}>
        <MiniCapsule kind={kind} color={CLASSIC_SHELL_COLOR} />
      </group>
    </>
  )
}

function ClearBody({ anim, lightColor, kind }: BodyProps) {
  return (
    <>
      <GlassSkin anim={anim} geometry={GLASS} y={GLOBE_Y} />
      <Acrylic geometry={CAP} />
      <group position={[0, 1.215, 0]}>
        <Acrylic geometry={KNOP} />
      </group>
      <Bulge anim={anim} at={0.4} amount={0.1}>
        <Acrylic geometry={COLLAR} />
        <LedRing anim={anim} color={lightColor} />
      </Bulge>

      <Bulge anim={anim} at={0.8} amount={0.05}>
        <group position={[0, -0.38, 0]}>
          <Acrylic geometry={BODY} />
          <Acrylic geometry={BODY_INNER} power={0.6} />
        </group>
        <group position={[0, -0.76, 0]}>
          <Acrylic geometry={BASE} />
        </group>
      </Bulge>

      <Slide anim={anim} kind={kind} />
      <Gear anim={anim} at={[-0.29, -0.3, 0.2]} ratio={1} geometry={BIG}>
        <Enamel color={SUN} />
      </Gear>
      <Gear
        anim={anim}
        at={[-0.31, -0.55, 0.2]}
        ratio={-13 / 8}
        geometry={SMALL}
      >
        <Enamel color={AQUA} />
      </Gear>
      <Gear anim={anim} at={[0.3, -0.49, 0.2]} ratio={-1} geometry={BIG}>
        <Enamel color={PINK} />
      </Gear>

      {/* Molette, fente et trappe, vissées à même l'acrylique */}
      <mesh position={[KNOB[0], KNOB[1], KNOB[2] - 0.2]} rotation={FACING}>
        <cylinderGeometry args={[0.022, 0.022, 0.4, 20]} />
        <Metal color={STEEL} metalness={0.6} />
      </mesh>
      <mesh position={[KNOB[0], KNOB[1], KNOB[2] - 0.02]}>
        <torusGeometry args={[0.135, 0.014, 14, 56]} />
        <Metal color={STEEL} metalness={0.6} />
      </mesh>
      <Crank anim={anim} at={KNOB}>
        <mesh rotation={FACING} castShadow>
          <cylinderGeometry args={[0.112, 0.12, 0.035, 48]} />
          <meshPhysicalMaterial
            color={CORAL}
            transparent
            opacity={0.6}
            roughness={0.08}
            clearcoat={1}
          />
        </mesh>
        <RoundedBox
          args={[0.2, 0.05, 0.06]}
          radius={0.024}
          smoothness={4}
          position={[0, 0, 0.042]}
          castShadow
        >
          <Enamel color={CORAL} />
        </RoundedBox>
      </Crank>
      <CoinSlot at={SLOT} plate={<Metal color={STEEL} metalness={0.6} />} />
      <Coin anim={anim} at={SLOT} />
      <Chute
        anim={anim}
        frame={<Metal color={STEEL} metalness={0.6} />}
        tray={
          <meshPhysicalMaterial
            color={CORAL}
            transparent
            opacity={0.6}
            roughness={0.08}
            clearcoat={1}
          />
        }
        door="#ffd3c8"
      />
    </>
  )
}

export const ClearMachine = createGashapon({
  Body: ClearBody,
  tank: { y: GLOBE_Y, r: GLOBE_R },
  lamp: { position: [0, -0.2, 0.05], color: '#ffc9a8' },
})
