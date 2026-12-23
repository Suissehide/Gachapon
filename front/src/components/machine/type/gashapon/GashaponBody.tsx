import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

import { CLASSIC_SHELL_COLOR } from '../../capsule/capsuleMaterials'
import { bulgeAt, GLOBE_R, GLOBE_Y, type MachineAnim } from './machineAnim'

const BODY = '#5b46a8'
const BODY_DEEP = '#33276a'
const PANEL = '#ece7ff'
const METAL = '#fff1dc'
const DARK = '#1a1020'

function Enamel({ color = BODY }: { color?: string }) {
  return (
    <meshPhysicalMaterial
      color={color}
      roughness={0.32}
      clearcoat={1}
      clearcoatRoughness={0.1}
      envMapIntensity={0.8}
    />
  )
}

function Metal() {
  return (
    <meshStandardMaterial color={METAL} metalness={0.35} roughness={0.28} />
  )
}

function latheOf(points: [number, number][], segments = 48) {
  return new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    segments,
  )
}

// Géométries du module : une seule machine à l'écran, resservies à chaque
// montage.
const COLLAR = latheOf([
  [0.42, -0.09],
  [0.485, -0.075],
  [0.505, -0.03],
  [0.5, 0.025],
  [0.465, 0.06],
  [0.425, 0.085],
  [0.4, 0.12],
  [0.392, 0.155],
  [0.37, 0.165],
  [0.35, 0.15],
])
const CAP = latheOf([
  [0.335, 0.935],
  [0.35, 0.95],
  [0.345, 0.985],
  [0.31, 1.03],
  [0.24, 1.085],
  [0.14, 1.12],
  [0.07, 1.13],
  [0.055, 1.17],
  [0, 1.18],
])
const CAP_RING = new THREE.TorusGeometry(0.338, 0.02, 12, 48)
const HOPPER = latheOf([
  [0.36, 0.13],
  [0.24, 0.13],
  [0.13, 0.17],
  [0.05, 0.215],
  [0, 0.22],
])
const FEET: [number, number][] = [
  [-0.42, 0.36],
  [0.42, 0.36],
  [-0.42, -0.36],
  [0.42, -0.36],
]

// ── Bandeau lumineux du collier ───────────────────────────────────────

// Segments affleurants, presque jointifs : une ligne de lumière continue
const LEDS = 32
const LED_GEOMETRY = new THREE.BoxGeometry(0.088, 0.016, 0.012)

function ledLevel(i: number, t: number, anim: MachineAnim): number {
  // Veille : tout le bandeau respire ensemble. Tirage : deux comètes de
  // lumière en font le tour.
  const idle = 0.3 + 0.15 * Math.sin(t * 1.6)
  const lap = ((((i / LEDS) * 2 - t * 1.6) % 1) + 1) % 1
  const chase = 0.05 + 1.7 * lap ** 3
  return THREE.MathUtils.lerp(idle, chase, anim.party) + anim.flash * 2
}

function LedBand({ anim, color }: { anim: MachineAnim; color: string }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const lit = useMemo(
    () => new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.25),
    [color],
  )
  const tmp = useMemo(() => new THREE.Color(), [])

  useEffect(() => {
    const m = new THREE.Matrix4()
    for (let i = 0; i < LEDS; i++) {
      const a = (i / LEDS) * Math.PI * 2
      m.makeRotationY(a).setPosition(
        Math.sin(a) * 0.5,
        -0.004,
        Math.cos(a) * 0.5,
      )
      ref.current?.setMatrixAt(i, m)
    }
    if (ref.current) {
      ref.current.instanceMatrix.needsUpdate = true
    }
  }, [])

  useFrame(({ clock }) => {
    const mesh = ref.current
    if (!mesh) {
      return
    }
    for (let i = 0; i < LEDS; i++) {
      const level = ledLevel(i, clock.elapsedTime, anim)
      mesh.setColorAt(i, tmp.copy(lit).multiplyScalar(0.55 + level))
    }
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true
    }
  })

  return (
    <instancedMesh ref={ref} args={[LED_GEOMETRY, undefined, LEDS]}>
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}

// ── Façade : molette, fente, trappe ───────────────────────────────────────

const KNOB: [number, number, number] = [0, -0.255, 0.465]
export const SLOT: [number, number, number] = [0.27, -0.235, 0.475]
const FACING: [number, number, number] = [Math.PI / 2, 0, 0]

function Knob({ anim }: { anim: MachineAnim }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    if (ref.current) {
      ref.current.rotation.z = -anim.knobRot
    }
  })
  return (
    <group position={KNOB}>
      <mesh rotation={FACING} castShadow>
        <cylinderGeometry args={[0.148, 0.158, 0.03, 40]} />
        <Metal />
      </mesh>
      <group ref={ref}>
        <mesh rotation={FACING} position={[0, 0, 0.026]} castShadow>
          <cylinderGeometry args={[0.112, 0.124, 0.04, 40]} />
          <Enamel color={PANEL} />
        </mesh>
        {/* Poignée : barre arrondie, de la couleur des capsules */}
        <RoundedBox
          args={[0.21, 0.062, 0.075]}
          radius={0.028}
          smoothness={4}
          position={[0, 0, 0.075]}
          castShadow
        >
          <Enamel color={CLASSIC_SHELL_COLOR} />
        </RoundedBox>
        <mesh position={[0.075, 0, 0.114]} rotation={FACING}>
          <cylinderGeometry args={[0.014, 0.014, 0.01, 16]} />
          <Metal />
        </mesh>
      </group>
    </group>
  )
}

function CoinSlot() {
  return (
    <group position={SLOT}>
      <RoundedBox args={[0.105, 0.17, 0.03]} radius={0.014} castShadow>
        <Metal />
      </RoundedBox>
      <mesh position={[0, 0, 0.016]}>
        <boxGeometry args={[0.018, 0.115, 0.004]} />
        <meshBasicMaterial color={DARK} />
      </mesh>
    </group>
  )
}

// La pièce arrive de la droite en tournoyant, se met de chant et disparaît
// dans la fente.
function Coin({ anim }: { anim: MachineAnim }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    const coin = ref.current
    if (!coin) {
      return
    }
    const t = anim.coin
    coin.visible = t > 0.001 && t < 0.999
    const fly = Math.min(1, t / 0.75)
    const enter = Math.max(0, (t - 0.75) / 0.25)
    coin.position.set(
      SLOT[0] + (1 - fly) * 0.42,
      SLOT[1] + Math.sin(fly * Math.PI) * 0.26 - (1 - fly) * 0.2,
      SLOT[2] + 0.075 + (1 - fly) * 0.55 - enter * 0.11,
    )
    coin.rotation.y = (1 - fly) * Math.PI * 5
    coin.scale.setScalar(Math.min(1, fly * 5))
  })
  return (
    <group ref={ref} visible={false}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.052, 0.052, 0.013, 28]} />
        <Metal />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.036, 0.036, 0.017, 28]} />
        <Metal />
      </mesh>
    </group>
  )
}

function Chute({ anim }: { anim: MachineAnim }) {
  const doorRef = useRef<THREE.Group>(null)
  useFrame(() => {
    if (doorRef.current) {
      doorRef.current.rotation.x = -anim.door * 1.25
    }
  })
  return (
    <group position={[0, -0.525, 0.45]}>
      <RoundedBox args={[0.38, 0.27, 0.05]} radius={0.022} castShadow>
        <Metal />
      </RoundedBox>
      <mesh position={[0, 0, 0.0265]}>
        <planeGeometry args={[0.3, 0.2]} />
        <meshBasicMaterial color={DARK} />
      </mesh>
      {/* Volet accroché en haut, poussé vers l'avant par la capsule */}
      <group ref={doorRef} position={[0, 0.1, 0.034]}>
        <RoundedBox
          args={[0.29, 0.19, 0.012]}
          radius={0.005}
          position={[0, -0.097, 0]}
        >
          <meshPhysicalMaterial
            color="#ddd6ff"
            transparent
            opacity={0.55}
            roughness={0.15}
            clearcoat={1}
          />
        </RoundedBox>
      </group>
      {/* Bac de réception */}
      <group position={[0, -0.135, 0.14]}>
        <RoundedBox
          args={[0.44, 0.035, 0.3]}
          radius={0.015}
          castShadow
          receiveShadow
        >
          <Enamel color={BODY_DEEP} />
        </RoundedBox>
        <RoundedBox
          args={[0.44, 0.075, 0.03]}
          radius={0.014}
          position={[0, 0.03, 0.14]}
          castShadow
        >
          <Metal />
        </RoundedBox>
      </group>
    </group>
  )
}

// Grille d'aération, en pendant de la fente à pièces
function Vents() {
  return (
    <group position={[-0.27, -0.235, 0.458]}>
      {[-0.05, 0, 0.05].map((y) => (
        <RoundedBox
          key={y}
          args={[0.12, 0.02, 0.012]}
          radius={0.005}
          position={[0, y, 0]}
        >
          <Enamel color={BODY_DEEP} />
        </RoundedBox>
      ))}
    </group>
  )
}

// Reflet de bord du verre : presque invisible au centre, net sur le contour.
const glassFrag = /* glsl */ `
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    float f = max(0.0, 1.0 - abs(dot(normalize(vN), normalize(vV))));
    float a = pow(f, 3.2) * 0.75 + 0.02;
    gl_FragColor = vec4(mix(vec3(0.93, 0.97, 1.0), vec3(0.62, 0.75, 0.95), f), a);
  }
`
const glassVert = /* glsl */ `
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vN = normalMatrix * normal;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`

function Globe({ anim }: { anim: MachineAnim }) {
  const glassRef = useRef<THREE.Group>(null)
  const capRef = useRef<THREE.Group>(null)
  const hopperRef = useRef<THREE.Group>(null)

  useFrame(({ clock }) => {
    const b = bulgeAt(anim.gulp, 0)
    glassRef.current?.scale.set(1 + b * 0.05, 1 - b * 0.03, 1 + b * 0.05)
    if (capRef.current) {
      capRef.current.position.y = b * -0.03 + anim.swirl * 0.012
      capRef.current.rotation.y =
        Math.sin(clock.elapsedTime * 26) * anim.swirl * 0.06
    }
    if (hopperRef.current) {
      hopperRef.current.rotation.y = anim.knobRot * 1.5
    }
  })

  return (
    <>
      <group ref={glassRef} position={[0, GLOBE_Y, 0]}>
        {/* Verre : un voile laqué pour les reflets, puis le liseré de bord */}
        <mesh renderOrder={3}>
          <sphereGeometry args={[GLOBE_R, 48, 40]} />
          <meshPhysicalMaterial
            color="#ffffff"
            transparent
            opacity={0.09}
            roughness={0.02}
            clearcoat={1}
            clearcoatRoughness={0}
            envMapIntensity={1.6}
            depthWrite={false}
          />
        </mesh>
        <mesh renderOrder={4}>
          <sphereGeometry args={[GLOBE_R * 1.003, 48, 40]} />
          <shaderMaterial
            vertexShader={glassVert}
            fragmentShader={glassFrag}
            transparent
            depthWrite={false}
          />
        </mesh>
      </group>
      <group ref={hopperRef}>
        <mesh geometry={HOPPER} receiveShadow>
          <Metal />
        </mesh>
      </group>
      <group ref={capRef}>
        <mesh geometry={CAP} castShadow>
          <Enamel />
        </mesh>
        <mesh geometry={CAP_RING} position={[0, 0.95, 0]} rotation={FACING}>
          <Metal />
        </mesh>
        <mesh position={[0, 1.215, 0]} castShadow>
          <sphereGeometry args={[0.062, 32, 24]} />
          <Enamel color={CLASSIC_SHELL_COLOR} />
        </mesh>
      </group>
    </>
  )
}

export function GashaponBody({
  anim,
  lightColor,
}: {
  anim: MachineAnim
  lightColor: string
}) {
  const bodyRef = useRef<THREE.Group>(null)
  const collarRef = useRef<THREE.Group>(null)

  useFrame(() => {
    const body = bulgeAt(anim.gulp, 0.8)
    bodyRef.current?.scale.set(
      1 + body * 0.07,
      1 - body * 0.03,
      1 + body * 0.07,
    )
    const collar = 1 + bulgeAt(anim.gulp, 0.4) * 0.12
    collarRef.current?.scale.set(collar, 1, collar)
  })

  return (
    <>
      <Globe anim={anim} />

      <group ref={collarRef}>
        <mesh geometry={COLLAR} castShadow receiveShadow>
          <Enamel color={BODY_DEEP} />
        </mesh>
        <LedBand anim={anim} color={lightColor} />
      </group>

      <group ref={bodyRef}>
        <RoundedBox
          args={[1, 0.66, 0.88]}
          radius={0.11}
          smoothness={6}
          position={[0, -0.38, 0]}
          castShadow
          receiveShadow
        >
          <Enamel />
        </RoundedBox>
        <RoundedBox
          args={[0.84, 0.58, 0.05]}
          radius={0.024}
          smoothness={4}
          position={[0, -0.385, 0.43]}
          receiveShadow
        >
          <Enamel color={PANEL} />
        </RoundedBox>
        <RoundedBox
          args={[1.05, 0.035, 0.93]}
          radius={0.016}
          position={[0, -0.685, 0]}
        >
          <Metal />
        </RoundedBox>
        <RoundedBox
          args={[1.12, 0.11, 1]}
          radius={0.045}
          smoothness={5}
          position={[0, -0.75, 0]}
          castShadow
          receiveShadow
        >
          <Enamel color={BODY_DEEP} />
        </RoundedBox>
        {FEET.map(([x, z]) => (
          <mesh key={`${x}${z}`} position={[x, -0.825, z]}>
            <cylinderGeometry args={[0.075, 0.06, 0.05, 20]} />
            <meshStandardMaterial color="#241b45" roughness={0.8} />
          </mesh>
        ))}
        <Vents />
        <Knob anim={anim} />
        <CoinSlot />
        <Coin anim={anim} />
        <Chute anim={anim} />
      </group>
    </>
  )
}
