import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { type ReactNode, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

import { DARK, Metal, type Vec3 } from '../shared/parts'
import { bulgeAt, type MachineAnim } from './machineAnim'

// Organes communs à tous les gashapons : molette, fente, pièce, verre et
// lumières. Chaque modèle les place et les habille à sa façon.

// ── Anneau lumineux ─────────────────────────────────────────────────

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

export function LedRing({
  anim,
  color,
  y = -0.004,
  radius = 0.5,
}: {
  anim: MachineAnim
  color: string
  y?: number
  radius?: number
}) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const lit = useMemo(
    () => new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.25),
    [color],
  )
  const tmp = useMemo(() => new THREE.Color(), [])

  useEffect(() => {
    const m = new THREE.Matrix4()
    const scale = new THREE.Vector3(radius / 0.5, 1, 1)
    for (let i = 0; i < LEDS; i++) {
      const a = (i / LEDS) * Math.PI * 2
      m.makeRotationY(a)
        .scale(scale)
        .setPosition(Math.sin(a) * radius, y, Math.cos(a) * radius)
      ref.current?.setMatrixAt(i, m)
    }
    if (ref.current) {
      ref.current.instanceMatrix.needsUpdate = true
    }
  }, [y, radius])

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

// ── Façade ──────────────────────────────────────────────────────────────

/** Molette : ses enfants tournent d'un cran à l'autre. */
export function Crank({
  anim,
  at,
  children,
}: {
  anim: MachineAnim
  at: Vec3
  children: ReactNode
}) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    if (ref.current) {
      ref.current.rotation.z = -anim.knobRot
    }
  })
  return (
    <group position={at}>
      <group ref={ref}>{children}</group>
    </group>
  )
}

export function CoinSlot({
  at,
  plate = <Metal />,
}: {
  at: Vec3
  plate?: ReactNode
}) {
  return (
    <group position={at}>
      <RoundedBox args={[0.105, 0.17, 0.03]} radius={0.014} castShadow>
        {plate}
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
export function Coin({ anim, at }: { anim: MachineAnim; at: Vec3 }) {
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
      at[0] + (1 - fly) * 0.42,
      at[1] + Math.sin(fly * Math.PI) * 0.26 - (1 - fly) * 0.2,
      at[2] + 0.075 + (1 - fly) * 0.55 - enter * 0.11,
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

/** Partie qui enfle quand la capsule avalée passe à sa hauteur (`at`, de 0 le
 *  globe à 1 la trappe). */
export function Bulge({
  anim,
  at,
  amount,
  children,
}: {
  anim: MachineAnim
  at: number
  amount: number
  children: ReactNode
}) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    const b = bulgeAt(anim.gulp, at) * amount
    ref.current?.scale.set(1 + b, 1 - b * 0.43, 1 + b)
  })
  return <group ref={ref}>{children}</group>
}

// ── Verre ───────────────────────────────────────────────────────────────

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

/** Verre : un voile laqué pour les reflets, puis le liseré de bord. */
export function GlassSkin({
  anim,
  geometry,
  y,
}: {
  anim: MachineAnim
  geometry: THREE.BufferGeometry
  y: number
}) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    const b = bulgeAt(anim.gulp, 0)
    ref.current?.scale.set(1 + b * 0.05, 1 - b * 0.03, 1 + b * 0.05)
  })
  return (
    <group ref={ref} position={[0, y, 0]}>
      <mesh geometry={geometry} renderOrder={3}>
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
      <mesh geometry={geometry} scale={1.003} renderOrder={4}>
        <shaderMaterial
          vertexShader={glassVert}
          fragmentShader={glassFrag}
          transparent
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}
