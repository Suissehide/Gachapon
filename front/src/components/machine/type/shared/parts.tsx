import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react'
import * as THREE from 'three'

import type { CapsuleKind } from '../../capsule/capsuleConfig'
import { CLASSIC_SHELL_COLOR } from '../../capsule/capsuleMaterials'
import { MiniCapsule } from '../../capsule/MiniCapsule'
import {
  CAMERA_TARGET,
  type DispensedPose,
  FLOOR_Y,
  type RigAnim,
} from './machineRun'

export type Vec3 = [number, number, number]

// Capsules classiques d'une machine. La première est celle qui sort : c'est
// la couleur de la scène d'ouverture.
export const BALL_COLORS = [
  CLASSIC_SHELL_COLOR,
  '#2a7de1',
  '#17a398',
  '#ff9f2e',
  '#8b46c9',
  '#6fbf2a',
  '#ffd23f',
  '#22b8e0',
]
/** Couleur du site, lue dans les jetons de `_colors.css` : three.js veut des
 *  couleurs concrètes. */
export const token = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim()

export const DARK = '#1a1020'
// Couche un cylindre face à la caméra
export const FACING: Vec3 = [Math.PI / 2, 0, 0]

// ── Matières ────────────────────────────────────────────────────────────

export function Enamel({ color }: { color: string }) {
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

export function Metal({
  color = '#fff1dc',
  metalness = 0.35,
}: {
  color?: string
  metalness?: number
}) {
  return (
    <meshStandardMaterial
      color={color}
      metalness={metalness}
      roughness={0.28}
      side={THREE.DoubleSide}
    />
  )
}

export function Matte({ color }: { color: string }) {
  return <meshStandardMaterial color={color} roughness={0.8} />
}

export function Glass({ opacity = 0.1 }: { opacity?: number }) {
  return (
    <meshPhysicalMaterial
      color="#eaf5ff"
      transparent
      opacity={opacity}
      roughness={0.03}
      clearcoat={1}
      clearcoatRoughness={0}
      envMapIntensity={1.5}
      depthWrite={false}
      side={THREE.DoubleSide}
    />
  )
}

export function Neon({ color }: { color: string }) {
  return <meshBasicMaterial color={color} toneMapped={false} />
}

export function latheOf(points: [number, number][], segments = 48) {
  return new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    segments,
  )
}

export function tubeOf(
  points: Vec3[],
  radius: number,
  segments = 32,
  sides = 8,
) {
  return new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
    segments,
    radius,
    sides,
  )
}

// Roue dentée percée, face vers le joueur
export function gear(radius: number, teeth: number, depth: number, hole = 0.3) {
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

// ── Châssis ─────────────────────────────────────────────────────────────

/** Corps de la machine, sa lampe intérieure et la capsule qu'elle rend. */
export function MachineRig({
  anim,
  pose,
  kind,
  color = CLASSIC_SHELL_COLOR,
  lamp,
  children,
}: {
  anim: RigAnim
  pose: DispensedPose
  kind: CapsuleKind
  color?: string
  lamp: { position: Vec3; color: string; distance?: number }
  children: ReactNode
}) {
  const rootRef = useRef<THREE.Group>(null)
  const lightRef = useRef<THREE.PointLight>(null)

  useFrame(({ clock }) => {
    const root = rootRef.current
    if (root) {
      const s = anim.squash
      root.scale.set(1 + s * 0.035, 1 - s * 0.055, 1 + s * 0.035)
      root.rotation.z = anim.lean
      root.position.y = FLOOR_Y + anim.hop * 0.05
    }
    if (lightRef.current) {
      const flicker = 0.85 + Math.sin(clock.elapsedTime * 24) * 0.15
      lightRef.current.intensity =
        0.5 + anim.party * 1.3 * flicker + anim.flash * 1.5
    }
  })

  return (
    <>
      <group ref={rootRef} position={[0, FLOOR_Y, 0]}>
        <group position={[0, -FLOOR_Y, 0]}>
          {children}
          <pointLight
            ref={lightRef}
            position={lamp.position}
            color={lamp.color}
            intensity={0.5}
            distance={lamp.distance ?? 1.8}
          />
        </group>
      </group>
      <DispensedCapsule pose={pose} kind={kind} color={color} />
    </>
  )
}

// Le bond final vise un point entre la machine et la caméra : la capsule
// remplit le cadre au moment du fondu vers l'ouverture.
function DispensedCapsule({
  pose,
  kind,
  color,
}: {
  pose: DispensedPose
  kind: CapsuleKind
  color: string
}) {
  const ref = useRef<THREE.Group>(null)
  const from = useMemo(() => new THREE.Vector3(), [])
  const to = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ camera }) => {
    const capsule = ref.current
    if (!capsule) {
      return
    }
    capsule.visible = pose.visible
    if (!pose.visible) {
      return
    }
    from.set(pose.x, pose.y, pose.z)
    to.copy(camera.position).lerp(CAMERA_TARGET, 0.4)
    capsule.position.copy(from).lerp(to, pose.leap)
    capsule.position.y += Math.sin(pose.leap * Math.PI) * 0.18
    capsule.rotation.set(pose.roll, pose.yaw, 0)
    capsule.scale.setScalar(pose.scale * (1 + pose.leap * 0.7))
  })

  return (
    <group ref={ref} visible={false}>
      <MiniCapsule kind={kind} color={color} glow />
    </group>
  )
}

/** Capsule en place dans la machine. `picked` : c'est elle qui sort, elle
 *  s'efface dès que la capsule distribuée (cette pose) prend sa place. */
export function StockCapsule({
  index,
  kind,
  position,
  picked,
  scale = 1,
}: {
  index: number
  kind: CapsuleKind
  position?: Vec3
  picked?: DispensedPose
  scale?: number
}) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    if (ref.current && picked) {
      ref.current.visible = !picked.visible
    }
  })
  return (
    <group
      ref={ref}
      position={position}
      // Chacune présente un autre profil
      rotation={[(index * 1.7) % 1.2, index * 2.4, ((index * 0.9) % 0.8) - 0.4]}
      scale={scale}
    >
      <MiniCapsule
        kind={kind}
        color={BALL_COLORS[index % BALL_COLORS.length]}
      />
    </group>
  )
}

// ── Lumières ────────────────────────────────────────────────────────────

const BULB = new THREE.SphereGeometry(1, 12, 10)

/** Ampoules en file. Veille : elles respirent ensemble. Tirage : la lumière
 *  court le long de la file. */
export function Bulbs({
  points,
  anim,
  color,
  size = 0.02,
}: {
  points: Vec3[]
  anim: RigAnim
  color: string
  size?: number
}) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const lit = useMemo(
    () => new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.3),
    [color],
  )
  const tmp = useMemo(() => new THREE.Color(), [])

  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    points.forEach((p, i) => {
      m.makeScale(size, size, size).setPosition(...p)
      ref.current?.setMatrixAt(i, m)
    })
    if (ref.current) {
      ref.current.instanceMatrix.needsUpdate = true
    }
  }, [points, size])

  useFrame(({ clock }) => {
    const mesh = ref.current
    if (!mesh) {
      return
    }
    const t = clock.elapsedTime
    for (let i = 0; i < points.length; i++) {
      const idle = 0.75 + 0.2 * Math.sin(t * 1.6)
      const lap = ((((i / points.length) * 3 - t * 1.8) % 1) + 1) % 1
      const chase = 0.45 + 1.5 * lap ** 3
      const level = THREE.MathUtils.lerp(idle, chase, anim.party) + anim.flash
      mesh.setColorAt(i, tmp.copy(lit).multiplyScalar(level))
    }
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true
    }
  })

  return (
    <instancedMesh ref={ref} args={[BULB, undefined, points.length]}>
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}

const speckVert = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uSize;
  varying float vLight;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.5 + aSeed * 40.0) * 0.04;
    p.y += sin(uTime * 0.37 + aSeed * 71.0) * 0.05;
    vLight = pow(0.5 + 0.5 * sin(uTime * (0.8 + aSeed) + aSeed * 90.0), 3.0);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = uSize * (0.6 + aSeed * 0.8) / -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`
const speckFrag = /* glsl */ `
  uniform vec3 uColor;
  varying float vLight;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = exp(-d * d * 5.0) * (1.0 - smoothstep(0.8, 1.0, d));
    gl_FragColor = vec4(uColor, a * (0.12 + 0.88 * vLight));
  }
`

/** Poussières lumineuses qui scintillent dans un volume ellipsoïdal. */
export function Specks({
  count,
  color,
  center,
  radii,
  size = 60,
}: {
  count: number
  color: string
  center: Vec3
  radii: Vec3
  size?: number
}) {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const at = new Float32Array(count * 3)
    const seed = new Float32Array(count)
    const v = new THREE.Vector3()
    for (let i = 0; i < count; i++) {
      v.randomDirection().multiplyScalar(Math.random() ** 0.4)
      at.set([v.x * radii[0], v.y * radii[1], v.z * radii[2]], i * 3)
      seed[i] = Math.random()
    }
    g.setAttribute('position', new THREE.BufferAttribute(at, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    return g
  }, [count, radii])
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSize: { value: size },
      uColor: { value: new THREE.Color(color) },
    }),
    [size, color],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  useFrame(({ clock }) => {
    uniforms.uTime.value = clock.elapsedTime
  })
  return (
    <points position={center} geometry={geometry}>
      <shaderMaterial
        vertexShader={speckVert}
        fragmentShader={speckFrag}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

// ── Trappe de façade ────────────────────────────────────────────────────

/** Trappe et bac de réception, au même endroit sur toutes les machines qui en
 *  ont une : `addChuteExit` y fait sortir la capsule. */
export function Chute({
  anim,
  frame,
  tray,
  door = '#ddd6ff',
}: {
  anim: RigAnim
  frame: ReactNode
  tray: ReactNode
  door?: string
}) {
  const doorRef = useRef<THREE.Group>(null)
  useFrame(() => {
    if (doorRef.current) {
      doorRef.current.rotation.x = -anim.door * 1.25
    }
  })
  return (
    <group position={[0, -0.525, 0.45]}>
      <RoundedBox args={[0.38, 0.27, 0.05]} radius={0.022} castShadow>
        {frame}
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
            color={door}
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
          {tray}
        </RoundedBox>
        <RoundedBox
          args={[0.44, 0.075, 0.03]}
          radius={0.014}
          position={[0, 0.03, 0.14]}
          castShadow
        >
          {frame}
        </RoundedBox>
      </group>
    </group>
  )
}
