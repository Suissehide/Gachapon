import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

import { starGeometry } from '../capsule/capsuleMaterials'
import { type BodyProps, createGashapon } from './gashapon/createGashapon'
import {
  bulgeAt,
  GLOBE_R,
  GLOBE_Y,
  type MachineAnim,
} from './gashapon/machineAnim'
import { Bulge, Coin, CoinSlot, Crank, GlassSkin } from './gashapon/parts'
import {
  Bulbs,
  Chute,
  Enamel,
  FACING,
  latheOf,
  Matte,
  Metal,
  tubeOf,
  type Vec3,
} from './shared/parts'

// Noël : une boule à neige posée sur un cadeau. Bonnet du Père Noël, couronne
// de sapin, sucres d'orge, et la neige qui s'affole pendant le tirage.

const RED = '#d3202f'
const RED_DEEP = '#a01224'
const FIR = '#1f7a45'
const FIR_LIGHT = '#2f9c58'
const SNOW = '#f8fbff'
const GOLD = '#f2b93b'

const GLASS = new THREE.SphereGeometry(GLOBE_R, 48, 40)
const KNOB: Vec3 = [0, -0.255, 0.475]
const SLOT: Vec3 = [0.27, -0.235, 0.475]

// Rayures du sucre d'orge, enroulées en biais le long du tube
function stripes(paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, 128, 128)
    ctx.fillStyle = RED
    paint(ctx)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 4
  return texture
}
const CANE_MAP = stripes((ctx) => {
  for (const x of [-128, 0, 128]) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x + 58, 0)
    ctx.lineTo(x + 186, 128)
    ctx.lineTo(x + 128, 128)
    ctx.fill()
  }
})
CANE_MAP.repeat.set(9, 1)
// Bonbon à la menthe : quartiers courbes
const CANDY_MAP = stripes((ctx) => {
  ctx.translate(64, 64)
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(40, 8, 66, -26)
    ctx.lineTo(78, 22)
    ctx.quadraticCurveTo(40, 38, 0, 0)
    ctx.fill()
  }
})

const cane = (side: number) =>
  tubeOf(
    [
      [side * 0.6, -0.74, 0.3],
      [side * 0.6, -0.4, 0.3],
      [side * 0.6, -0.08, 0.3],
      [side * 0.62, 0.06, 0.3],
      [side * 0.7, 0.13, 0.3],
      [side * 0.79, 0.07, 0.3],
      [side * 0.8, -0.03, 0.3],
    ],
    0.042,
    80,
    16,
  )
const CANES = [cane(-1), cane(1)]

// Neige tassée au pied de la machine
const DRIFT = latheOf(
  [
    [0, 0.07],
    [0.45, 0.068],
    [0.62, 0.05],
    [0.72, 0.015],
    [0.75, -0.02],
    [0.71, -0.045],
    [0, -0.045],
  ],
  64,
)

// Bonnet : un cône qui ploie sur le côté
const HAT = (() => {
  const g = new THREE.ConeGeometry(0.33, 0.52, 48, 24, true)
  const at = g.attributes.position
  for (let i = 0; i < at.count; i++) {
    const h = at.getY(i) / 0.52 + 0.5
    at.setX(i, at.getX(i) + h ** 2.2 * 0.26)
    at.setY(i, at.getY(i) - h ** 3 * 0.14)
  }
  g.computeVertexNormals()
  return g
})()
const HAT_TIP: Vec3 = [0.27, 0.13, 0]

// ── Couronne de sapin ─────────────────────────────────────────────────────

const NEEDLES = 900
const NEEDLE = new THREE.ConeGeometry(0.012, 0.11, 4).translate(0, 0.075, 0)

function Wreath() {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) {
      return
    }
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    const way = new THREE.Vector3()
    const one = new THREE.Vector3(1, 1, 1)
    const tone = new THREE.Color()
    for (let i = 0; i < NEEDLES; i++) {
      const a = (i / NEEDLES) * Math.PI * 2 * 13
      // Angle d'or : les aiguilles couvrent tout le boudin sans s'aligner
      const b = i * 2.4
      way.set(
        Math.sin(a) * Math.cos(b) + Math.cos(a) * 0.5,
        Math.sin(b),
        Math.cos(a) * Math.cos(b) - Math.sin(a) * 0.5,
      )
      q.setFromUnitVectors(up, way.normalize())
      m.compose(
        new THREE.Vector3(Math.sin(a) * 0.45, 0.02, Math.cos(a) * 0.45),
        q,
        one,
      )
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, tone.set(i % 3 ? FIR : FIR_LIGHT))
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true
    }
  }, [])
  return (
    <>
      <mesh rotation={FACING} position={[0, 0.02, 0]} castShadow>
        <torusGeometry args={[0.45, 0.062, 14, 56]} />
        <Matte color={FIR} />
      </mesh>
      <instancedMesh ref={ref} args={[NEEDLE, undefined, NEEDLES]} castShadow>
        <meshStandardMaterial roughness={0.75} />
      </instancedMesh>
      {Array.from({ length: 12 }, (_, i) => {
        const a = ((i + 0.5) / 12) * Math.PI * 2
        return (
          <mesh
            key={a}
            position={[Math.sin(a) * 0.54, 0.0, Math.cos(a) * 0.54]}
            castShadow
          >
            <sphereGeometry args={[0.04, 24, 18]} />
            {i % 2 ? (
              <Metal color={GOLD} metalness={0.6} />
            ) : (
              <Enamel color={RED} />
            )}
          </mesh>
        )
      })}
    </>
  )
}

// ── Neige ─────────────────────────────────────────────────────────────────

const FLAKES = 220
const flakeVert = /* glsl */ `
  attribute vec3 aSeed;
  uniform float uFall;
  uniform float uSwirl;
  varying float vShow;
  void main() {
    float y = fract(aSeed.y - uFall * (0.5 + aSeed.z * 0.6));
    float h = y * 2.0 - 1.0;
    float room = sqrt(max(0.0, 1.0 - h * h)) * 0.94;
    float a = aSeed.x * 6.2832 + uSwirl * (1.0 + aSeed.z) + sin(uFall * 9.0 + aSeed.x * 40.0) * 0.12;
    float r = sqrt(aSeed.z) * room;
    vec3 p = vec3(cos(a) * r, h, sin(a) * r) * ${GLOBE_R.toFixed(2)};
    vShow = smoothstep(0.0, 0.08, y) * smoothstep(1.0, 0.92, y);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = (34.0 + aSeed.x * 40.0) / -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`
const flakeFrag = /* glsl */ `
  varying float vShow;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = 1.0 - smoothstep(0.45, 0.95, d);
    vec3 col = mix(vec3(0.97, 0.99, 1.0), vec3(0.78, 0.87, 0.98), d);
    gl_FragColor = vec4(col, a * vShow * 0.95);
  }
`

// Elle tombe doucement, et tourbillonne avec les capsules
function Snow({ anim }: { anim: MachineAnim }) {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const seed = Float32Array.from({ length: FLAKES * 3 }, Math.random)
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3))
    g.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(FLAKES * 3), 3),
    )
    return g
  }, [])
  const uniforms = useMemo(
    () => ({ uFall: { value: 0 }, uSwirl: { value: 0 } }),
    [],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    uniforms.uFall.value += dt * (0.12 - anim.swirl * 0.9)
    uniforms.uSwirl.value += dt * (0.15 + anim.swirl * 9)
  })
  return (
    <points
      geometry={geometry}
      position={[0, GLOBE_Y, 0]}
      renderOrder={2}
      frustumCulled={false}
    >
      <shaderMaterial
        vertexShader={flakeVert}
        fragmentShader={flakeFrag}
        uniforms={uniforms}
        transparent
        depthWrite={false}
      />
    </points>
  )
}

// ── Bonnet ────────────────────────────────────────────────────────────────

function Hat({ anim }: { anim: MachineAnim }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (ref.current) {
      ref.current.position.y = 0.99 - bulgeAt(anim.gulp, 0) * 0.03
      ref.current.rotation.z =
        -0.06 + Math.sin(t * 1.3) * 0.015 + Math.sin(t * 24) * anim.swirl * 0.05
    }
  })
  return (
    <group ref={ref} position={[0, 0.99, 0]} scale={[1, 0.8, 1]}>
      <mesh geometry={HAT} position={[0, 0.27, 0]} castShadow>
        <meshStandardMaterial
          color={RED}
          roughness={0.7}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh rotation={FACING} castShadow>
        <torusGeometry args={[0.325, 0.068, 18, 56]} />
        <Matte color={SNOW} />
      </mesh>
      <mesh position={[HAT_TIP[0], 0.27 + HAT_TIP[1], HAT_TIP[2]]} castShadow>
        <sphereGeometry args={[0.078, 28, 20]} />
        <Matte color={SNOW} />
      </mesh>
    </group>
  )
}

// ── Cadeau ────────────────────────────────────────────────────────────────

// Coulées de neige sur l'arête du cadeau
const DRIPS: [number, number][] = [
  [-0.44, 0.07],
  [-0.33, 0.045],
  [-0.21, 0.075],
  [0.2, 0.055],
  [0.31, 0.08],
  [0.43, 0.05],
]

// Guirlande tendue en deux arcs sous la neige
const lights = (offset: number): Vec3[] =>
  Array.from({ length: 13 }, (_, i): Vec3 => {
    const x = -0.44 + (i / 12) * 0.88
    return [
      x,
      -0.145 - Math.abs(Math.sin((i / 12) * Math.PI * 2)) * 0.05,
      0.475,
    ]
  }).filter((_, i) => i % 3 === offset)
const LIGHTS: [string, Vec3[]][] = [
  ['#ffb000', lights(0)],
  ['#ff1f3d', lights(1)],
  ['#00c853', lights(2)],
]

function Gift({ anim }: { anim: MachineAnim }) {
  const star = useMemo(() => starGeometry(), [])
  return (
    <Bulge anim={anim} at={0.8} amount={0.07}>
      <RoundedBox
        args={[1, 0.68, 0.88]}
        radius={0.07}
        smoothness={6}
        position={[0, -0.39, 0]}
        castShadow
        receiveShadow
      >
        <Enamel color={RED} />
      </RoundedBox>
      {/* Ruban : une bande verticale, une ceinture */}
      <RoundedBox
        args={[0.24, 0.69, 0.91]}
        radius={0.012}
        position={[0, -0.39, 0]}
      >
        <Metal color={GOLD} metalness={0.45} />
      </RoundedBox>
      <RoundedBox
        args={[1.02, 0.1, 0.9]}
        radius={0.012}
        position={[0, -0.58, 0]}
      >
        <Metal color={GOLD} metalness={0.45} />
      </RoundedBox>
      {/* Neige posée sur le cadeau */}
      <RoundedBox
        args={[1.05, 0.08, 0.93]}
        radius={0.038}
        smoothness={5}
        position={[0, -0.07, 0]}
        castShadow
        receiveShadow
      >
        <Matte color={SNOW} />
      </RoundedBox>
      {DRIPS.map(([x, r]) => (
        <mesh key={x} position={[x, -0.085, 0.43]} scale={[1, 1, 0.55]}>
          <sphereGeometry args={[r, 24, 18]} />
          <Matte color={SNOW} />
        </mesh>
      ))}
      {LIGHTS.map(([color, points]) => (
        <Bulbs
          key={color}
          points={points}
          anim={anim}
          color={color}
          size={0.021}
        />
      ))}
      <mesh
        geometry={star}
        position={[-0.29, -0.3, 0.45]}
        scale={0.085}
        castShadow
      >
        <Metal color={GOLD} metalness={0.6} />
      </mesh>

      <mesh position={KNOB} rotation={FACING} castShadow>
        <cylinderGeometry args={[0.148, 0.156, 0.03, 48]} />
        <Enamel color={FIR} />
      </mesh>
      <Crank anim={anim} at={KNOB}>
        <mesh position={[0, 0, 0.038]} rotation={FACING} castShadow>
          <cylinderGeometry args={[0.112, 0.122, 0.045, 48]} />
          <meshPhysicalMaterial
            map={CANDY_MAP}
            roughness={0.25}
            clearcoat={1}
          />
        </mesh>
        <mesh position={[0, 0.07, 0.075]} castShadow>
          <sphereGeometry args={[0.026, 24, 18]} />
          <Metal color={GOLD} metalness={0.6} />
        </mesh>
      </Crank>
      <CoinSlot at={SLOT} plate={<Metal color={GOLD} metalness={0.6} />} />
      <Coin anim={anim} at={SLOT} />
      <Chute
        anim={anim}
        frame={<Enamel color={SNOW} />}
        tray={<Enamel color={FIR} />}
        door="#cfe6ff"
      />
      <mesh position={[0, -0.71, 0]}>
        <boxGeometry args={[0.98, 0.05, 0.86]} />
        <Enamel color={RED_DEEP} />
      </mesh>
    </Bulge>
  )
}

function ChristmasBody({ anim }: BodyProps) {
  return (
    <>
      <GlassSkin anim={anim} geometry={GLASS} y={GLOBE_Y} />
      <Snow anim={anim} />
      <Hat anim={anim} />
      <Bulge anim={anim} at={0.4} amount={0.1}>
        <Wreath />
        <mesh position={[0, 0.1, 0]} receiveShadow>
          <cylinderGeometry args={[0.36, 0.4, 0.08, 48]} />
          <Matte color={SNOW} />
        </mesh>
      </Bulge>
      <Gift anim={anim} />
      {CANES.map((geometry) => (
        <mesh key={geometry.uuid} geometry={geometry} castShadow>
          <meshPhysicalMaterial map={CANE_MAP} roughness={0.25} clearcoat={1} />
        </mesh>
      ))}
      <mesh
        geometry={DRIFT}
        position={[0, -0.785, 0]}
        scale={[1, 1, 0.8]}
        receiveShadow
        castShadow
      >
        <Matte color={SNOW} />
      </mesh>
    </>
  )
}

export const ChristmasMachine = createGashapon({
  Body: ChristmasBody,
  tank: { y: GLOBE_Y, r: GLOBE_R, count: 20 },
  lamp: { position: [0, 0.7, 0.15], color: '#ffd9a0' },
  voice: { turn: 'musicBoxTurn', swirl: 'sleighBells' },
})
