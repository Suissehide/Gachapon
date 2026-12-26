import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

import {
  astralPalette,
  type CapsuleAnim,
  type CapsuleKind,
  CONSTELLATION_SPARK_COLORS,
  GROUND_Y,
} from './capsuleConfig'
import { CLASSIC_SHELL_COLOR, starGeometry } from './capsuleMaterials'

// Matière de la capsule autour d'elle : braises, gouttes, feuilles, pierres,
// étoiles ou confettis. Les mêmes pièces gravitent pendant la charge, sont
// aspirées, puis projetées à l'ouverture ; une réserve sert aux éclaboussures
// de chaque contact au sol. Un seul InstancedMesh.

const ORBITERS = 34
const PUFFS = 22
const TOTAL = ORBITERS + PUFFS

type DebrisStyle = {
  geometry: () => THREE.BufferGeometry
  material: () => THREE.Material
  colors: readonly string[]
  // Multiplicateur de couleur : au-delà de 1 la pièce rayonne (bloom)
  glow: number
  size: number
  gravity: number
  drag: number
  spin: number
  orbits: boolean
  // Vigueur de la projection à l'ouverture
  launch: number
}

function leafGeometry() {
  const shape = new THREE.Shape()
  shape.moveTo(0, -1)
  shape.quadraticCurveTo(0.75, -0.25, 0, 1)
  shape.quadraticCurveTo(-0.75, -0.25, 0, -1)
  const geometry = new THREE.ShapeGeometry(shape, 8)
  // Feuille creusée en gouttière et cambrée
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    p.setZ(i, Math.abs(p.getX(i)) * 0.6 + p.getY(i) ** 2 * 0.22)
  }
  geometry.computeVertexNormals()
  return geometry
}

function emberGeometry() {
  const geometry = new THREE.IcosahedronGeometry(1, 1)
  geometry.scale(0.6, 1.3, 0.6)
  return geometry
}

const basic = () => new THREE.MeshBasicMaterial()
const starStyle = {
  geometry: () => starGeometry(0.2, 0.42),
  material: basic,
  glow: 1.5,
  size: 0.055,
  gravity: 1.4,
  drag: 1.5,
  spin: 3,
  orbits: true,
  launch: 1,
} as const

const STYLES: Record<CapsuleKind, () => DebrisStyle> = {
  classic: () => ({
    geometry: () => new THREE.BoxGeometry(1.5, 0.9, 0.08),
    material: () => new THREE.MeshStandardMaterial({ roughness: 0.5 }),
    colors: [
      CLASSIC_SHELL_COLOR,
      '#2a7de1',
      '#ffc233',
      '#17a398',
      '#f0569a',
      '#fff1da',
    ],
    glow: 1,
    size: 0.06,
    gravity: 3.4,
    drag: 1.7,
    spin: 9,
    orbits: false,
    launch: 1,
  }),
  fire: () => ({
    geometry: emberGeometry,
    material: basic,
    colors: ['#ff5a1f', '#ff8a24', '#ffc23d'],
    glow: 2.2,
    size: 0.05,
    gravity: -2,
    drag: 1.4,
    spin: 2,
    orbits: true,
    launch: 1,
  }),
  water: () => ({
    geometry: () => new THREE.SphereGeometry(1, 14, 10),
    material: () =>
      new THREE.MeshPhysicalMaterial({
        roughness: 0.05,
        clearcoat: 1,
        emissive: '#1c6fc4',
        emissiveIntensity: 0.35,
      }),
    colors: ['#6cc4ff', '#a8e0ff', '#3f9bee'],
    glow: 1,
    size: 0.075,
    gravity: 6,
    drag: 0.5,
    spin: 1,
    orbits: true,
    launch: 1,
  }),
  nature: () => ({
    geometry: leafGeometry,
    material: () =>
      new THREE.MeshStandardMaterial({
        roughness: 0.55,
        side: THREE.DoubleSide,
      }),
    colors: ['#58c45f', '#8fd84f', '#2f9a48', '#c9ea6a', '#ffb7cf'],
    glow: 1,
    size: 0.13,
    gravity: 1.3,
    drag: 1.9,
    spin: 3.5,
    orbits: true,
    launch: 1,
  }),
  earth: () => ({
    geometry: () => new THREE.DodecahedronGeometry(1, 0),
    material: () =>
      new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true }),
    colors: ['#a6772f', '#7d5524', '#c99b52', '#5c4326'],
    glow: 1,
    size: 0.1,
    gravity: 7.5,
    drag: 0.4,
    spin: 4,
    orbits: true,
    launch: 0.4,
  }),
  astral: () => {
    const p = astralPalette()
    return {
      ...starStyle,
      colors: [p.gold, p.nightPink, p.daySky, p.pearl],
    }
  },
  comet: () => ({ ...starStyle, colors: CONSTELLATION_SPARK_COLORS }),
}

type Particle = {
  // Orbite
  angle: number
  radius: number
  height: number
  speed: number
  // Vol libre
  position: THREE.Vector3
  velocity: THREE.Vector3
  life: number
  scale: number
  spin: THREE.Vector3
  rotation: THREE.Euler
}

function createParticle(i: number): Particle {
  const r = () => Math.random() * 2 - 1
  return {
    angle: i * 2.399,
    radius: 1.25 + Math.random() * 0.75,
    height: r() * 0.95,
    speed: 0.7 + Math.random() * 0.8,
    position: new THREE.Vector3(0, -99, 0),
    velocity: new THREE.Vector3(),
    life: 0,
    scale: 0.6 + Math.random() * 0.8,
    spin: new THREE.Vector3(r(), r(), r()),
    rotation: new THREE.Euler(r() * 3, r() * 3, r() * 3),
  }
}

// Renvoie la présence de la pièce (0..1) : elles arrivent une à une quand
// l'orbite se remplit, `rank` étant leur ordre d'arrivée.
function orbit(
  p: Particle,
  anim: CapsuleAnim,
  delta: number,
  rank: number,
): number {
  p.angle += delta * p.speed * (0.8 + anim.charge * 5 + anim.inhale * 6)
  const pull = 1 - anim.inhale * 0.55 - anim.charge * 0.12
  p.position.set(
    Math.cos(p.angle) * p.radius * pull,
    anim.y + p.height * pull * (0.5 + 0.5 * anim.orbit),
    Math.sin(p.angle) * p.radius * pull,
  )
  return THREE.MathUtils.clamp(anim.orbit * ORBITERS - rank, 0, 1)
}

// Passage de l'orbite au vol : la pièce part de là où elle est.
function launch(p: Particle, y: number, power: number) {
  if (p.position.y < -50) {
    p.position.set(0, y, 0)
  }
  const a = Math.random() * Math.PI * 2
  const speed = (2.2 + Math.random() * 3.6) * power
  p.velocity.set(
    Math.cos(a) * speed,
    (1.2 + Math.random() * 4) * power,
    Math.sin(a) * speed * 0.7,
  )
  p.life = 1.5
}

function splash(p: Particle, power: number) {
  const a = Math.random() * Math.PI * 2
  const speed = (0.9 + Math.random() * 1.7) * (0.6 + power * 0.6)
  p.position.set(Math.cos(a) * 0.5, GROUND_Y + 0.08, Math.sin(a) * 0.5)
  p.velocity.set(
    Math.cos(a) * speed,
    (0.8 + Math.random() * 1.8) * (0.5 + power * 0.7),
    Math.sin(a) * speed,
  )
  p.life = 0.75
}

function fly(p: Particle, style: DebrisStyle, delta: number): number {
  p.life -= delta
  const drag = Math.exp(-style.drag * delta)
  p.velocity.x *= drag
  p.velocity.y = p.velocity.y * drag - style.gravity * delta
  p.velocity.z *= drag
  p.position.addScaledVector(p.velocity, delta)
  if (p.position.y < GROUND_Y + 0.05 && p.velocity.y < 0) {
    p.position.y = GROUND_Y + 0.05
    p.velocity.set(p.velocity.x * 0.6, -p.velocity.y * 0.35, p.velocity.z * 0.6)
  }
  return THREE.MathUtils.clamp(p.life * 2.5, 0, 1)
}

type Seen = { landings: number; burst: boolean; next: number }

// Événements de la chorégraphie : éclaboussure à chaque contact au sol,
// projection de toutes les pièces à l'ouverture.
function react(
  particles: Particle[],
  anim: CapsuleAnim,
  seen: Seen,
  power: number,
) {
  if (anim.landings > seen.landings) {
    const count = Math.round(5 + anim.landPower * 9)
    for (let k = 0; k < count; k++) {
      splash(particles[ORBITERS + seen.next], anim.landPower)
      seen.next = (seen.next + 1) % PUFFS
    }
  }
  seen.landings = anim.landings
  const burst = anim.split > 0
  if (burst && !seen.burst) {
    for (const p of particles) {
      launch(p, anim.y, power)
    }
  }
  seen.burst = burst
}

export function KindDebris({
  anim,
  kind,
}: {
  anim: CapsuleAnim
  kind: CapsuleKind
}) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const style = useMemo(() => STYLES[kind](), [kind])
  const geometry = useMemo(() => style.geometry(), [style])
  const material = useMemo(() => style.material(), [style])
  const particles = useMemo(
    () => Array.from({ length: TOTAL }, (_, i) => createParticle(i)),
    [],
  )
  const seen = useRef<Seen>({ landings: 0, burst: false, next: 0 })
  const dummy = useMemo(() => new THREE.Object3D(), [])

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )
  useEffect(() => {
    const color = new THREE.Color()
    for (let i = 0; i < TOTAL; i++) {
      color.set(style.colors[i % style.colors.length])
      ref.current?.setColorAt(i, color.multiplyScalar(style.glow))
    }
    if (ref.current?.instanceColor) {
      ref.current.instanceColor.needsUpdate = true
    }
  }, [style])

  useFrame((_, rawDelta) => {
    const mesh = ref.current
    if (!mesh) {
      return
    }
    const delta = Math.min(rawDelta, 0.05)
    react(particles, anim, seen.current, style.launch)
    const burst = anim.split > 0
    for (const [i, p] of particles.entries()) {
      const presence =
        i < ORBITERS && !burst
          ? orbit(p, anim, delta, style.orbits ? i : ORBITERS)
          : fly(p, style, delta)
      p.rotation.x += p.spin.x * style.spin * delta
      p.rotation.y += p.spin.y * style.spin * delta
      p.rotation.z += p.spin.z * style.spin * delta
      dummy.position.copy(p.position)
      dummy.rotation.copy(p.rotation)
      dummy.scale.setScalar(Math.max(0.0001, presence * p.scale * style.size))
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, TOTAL]}
      frustumCulled={false}
    />
  )
}
