import { useFrame } from '@react-three/fiber'
import type gsap from 'gsap'
import { forwardRef, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

import { capsuleAudio } from '../capsule/capsuleAudio'
import {
  MINI_CAPSULE_RADIUS,
  machineLightColor,
} from '../capsule/capsuleConfig'
import {
  addLeap,
  addPath,
  DISPENSED_REST,
  type DispensedPose,
  type MachineHandle,
  type MachineProps,
  RIG_REST,
  useMachineRun,
} from './shared/machineRun'
import {
  Enamel,
  FACING,
  Glass,
  latheOf,
  MachineRig,
  Matte,
  Metal,
  Specks,
  StockCapsule,
  tubeOf,
  type Vec3,
} from './shared/parts'

// Serre : les capsules pendent d'un arbre comme des fruits. Une branche
// plie, le fruit tombe et dévale une grande feuille jusqu'au joueur.

const IRON = '#dfeee9'
const POT = '#c98a62'
const POT_DEEP = '#a5684a'
const BARK = '#8a6247'
const LEAF = '#4fae7c'
const LEAF_PALE = '#8fd6a0'
const BLOSSOM = '#ffb3cf'

// Verrière à six pans, un pan face au joueur
const SIDES = 6
const GLASS_R = 0.63
const EAVES = 0.52
const RIDGE = 1.1

const PLANTER = latheOf([
  [0, -0.85],
  [0.44, -0.85],
  [0.47, -0.83],
  [0.52, -0.5],
  [0.58, -0.48],
  [0.6, -0.44],
  [0.6, -0.36],
  [0.57, -0.33],
  [0.52, -0.34],
  [0.5, -0.38],
  [0, -0.38],
])
const OUTLINE: [number, number][] = [
  [GLASS_R, -0.36],
  [GLASS_R, EAVES],
  [0.11, RIDGE],
]
const PANE = latheOf(OUTLINE, SIDES).toNonIndexed()
PANE.computeVertexNormals()
// Montant : un angle de la verrière, du bac au faîte
const RIB = (() => {
  const path = new THREE.CurvePath<THREE.Vector3>()
  const pts = OUTLINE.map(([r, y]) => new THREE.Vector3(0, y, r))
  path.add(new THREE.LineCurve3(pts[0], pts[1]))
  path.add(new THREE.LineCurve3(pts[1], pts[2]))
  return new THREE.TubeGeometry(
    path as THREE.Curve<THREE.Vector3>,
    40,
    0.016,
    8,
  )
})()
const HOOP = new THREE.TorusGeometry(GLASS_R, 0.014, 8, SIDES).toNonIndexed()
HOOP.computeVertexNormals()
const CUPOLA = latheOf(
  [
    [0.125, RIDGE - 0.01],
    [0.135, RIDGE + 0.02],
    [0.1, RIDGE + 0.04],
    [0.03, RIDGE + 0.1],
    [0, RIDGE + 0.11],
  ],
  SIDES,
)

const TRUNK = tubeOf(
  [
    [0.02, -0.42, -0.06],
    [-0.05, -0.15, -0.08],
    [0.03, 0.12, -0.08],
    [0, 0.45, -0.06],
    [0.02, 0.72, -0.04],
  ],
  0.042,
)

// Branches : départ sur le tronc, bout, et fruits pendus (numéro, place le
// long de la branche, longueur de tige). La première est celle qui plie.
type Branch = {
  from: Vec3
  to: Vec3
  fruits: { index: number; at: number; stem: number }[]
}
const BRANCHES: Branch[] = [
  {
    from: [0, 0.42, -0.06],
    to: [0.03, 0.55, 0.34],
    fruits: [{ index: 0, at: 0.98, stem: 0.13 }],
  },
  {
    from: [0.02, 0.3, -0.08],
    to: [-0.38, 0.5, 0.08],
    fruits: [
      { index: 1, at: 0.95, stem: 0.16 },
      { index: 6, at: 0.5, stem: 0.24 },
    ],
  },
  {
    from: [0, 0.38, -0.07],
    to: [0.38, 0.46, 0.04],
    fruits: [
      { index: 3, at: 0.95, stem: 0.14 },
      { index: 4, at: 0.55, stem: 0.3 },
    ],
  },
  {
    from: [0.02, 0.62, -0.05],
    to: [0.26, 0.86, 0.12],
    fruits: [{ index: 7, at: 0.9, stem: 0.08 }],
  },
  {
    from: [0.02, 0.64, -0.05],
    to: [-0.24, 0.88, 0.1],
    fruits: [{ index: 2, at: 0.9, stem: 0.08 }],
  },
  {
    from: [0.02, 0.5, -0.06],
    to: [0.02, 0.8, -0.36],
    fruits: [{ index: 5, at: 0.95, stem: 0.12 }],
  },
]

// Feuille creuse : gouttière de `path`, bords relevés
function gutter(path: Vec3[], width: number, depth: number) {
  const curve = new THREE.CatmullRomCurve3(
    path.map((p) => new THREE.Vector3(...p)),
  )
  const across = 12
  const along = 36
  const geometry = new THREE.PlaneGeometry(1, 1, across, along)
  const position = geometry.attributes.position
  const p = new THREE.Vector3()
  for (let j = 0; j <= along; j++) {
    const s = j / along
    curve.getPoint(s, p)
    // Large vers le milieu, en pointe au bout
    const w = width * Math.sin(Math.PI * (0.16 + 0.8 * s)) ** 0.8
    for (let i = 0; i <= across; i++) {
      const v = (i / across) * 2 - 1
      position.setXYZ(
        j * (across + 1) + i,
        p.x + v * w,
        p.y + v * v * depth,
        p.z,
      )
    }
  }
  geometry.computeVertexNormals()
  return geometry
}
const CHUTE: Vec3[] = [
  [0, 0, 0],
  [0, -0.02, 0.14],
  [0, -0.2, 0.28],
  [0, -0.36, 0.4],
  [0, -0.36, 0.55],
]
const CHUTE_AT: Vec3 = [0, -0.17, 0.4]
const CHUTE_LEAF = gutter(CHUTE, 0.21, 0.07)
const CHUTE_VEIN = tubeOf(
  CHUTE.map(([x, y, z]): Vec3 => [x, y - 0.004, z]),
  0.011,
)

const LEAF_GEOMETRY = (() => {
  const g = new THREE.SphereGeometry(1, 10, 8)
  g.scale(0.036, 0.009, 0.07)
  return g
})()
const PETAL = new THREE.SphereGeometry(0.02, 10, 8)

const UP_AXIS = new THREE.Vector3(0, 1, 0)

// Feuilles en touffe autour du bout d'une branche, tirées une fois pour
// toutes au chargement.
function tuft(at: Vec3, count: number, spread: number): THREE.Matrix4[] {
  const dir = new THREE.Vector3()
  const q = new THREE.Quaternion()
  const tilt = new THREE.Quaternion()
  return Array.from({ length: count }, () => {
    dir.randomDirection()
    dir.y *= 0.8
    q.setFromAxisAngle(UP_AXIS, Math.atan2(dir.x, dir.z))
    tilt.setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.75 - dir.y * 1.3)
    const size = 0.75 + Math.random() * 0.6
    return new THREE.Matrix4().compose(
      dir
        .clone()
        .multiplyScalar(spread * (0.5 + Math.random() * 0.5))
        .add(new THREE.Vector3(...at)),
      q.clone().multiply(tilt),
      new THREE.Vector3(size, size, size),
    )
  })
}
const TUFTS = BRANCHES.map((b) => ({
  leaves: tuft(b.to, 34, 0.14),
  petals: tuft(b.to, 5, 0.15),
}))
const CROWN = tuft([0.02, 0.8, -0.04], 70, 0.22)
const UNDERGROWTH = tuft([0, -0.33, 0], 90, 0.4).filter(
  // Rien sous la feuille-toboggan
  (m) => m.elements[14] < 0.2,
)

function Scatter({
  geometry,
  matrices,
  colors,
}: {
  geometry: THREE.BufferGeometry
  matrices: THREE.Matrix4[]
  colors: readonly string[]
}) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) {
      return
    }
    const color = new THREE.Color()
    matrices.forEach((m, i) => {
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, color.set(colors[i % colors.length]))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true
    }
  }, [matrices, colors])
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, undefined, matrices.length]}
      castShadow
    >
      <meshStandardMaterial roughness={0.55} />
    </instancedMesh>
  )
}
const LEAF_COLORS = [LEAF, '#3f9a72', LEAF_PALE] as const
const PETAL_COLORS = [BLOSSOM, '#fff0f5'] as const

type LeafAnim = typeof RIG_REST & {
  // Branche qui plie sous le fruit (0..1, négatif = elle se redresse)
  bend: number
  // Vent dans les feuilles
  wind: number
  // Feuille-toboggan qui ploie
  sag: number
}

function BranchMesh({
  branch,
  tuftOf,
  kind,
  anim,
  pose,
  phase,
}: {
  branch: Branch
  tuftOf: (typeof TUFTS)[number]
  kind: NonNullable<MachineProps['capsuleKind']>
  anim: LeafAnim
  /** Seulement pour la branche qui donne le fruit. */
  pose?: DispensedPose
  phase: number
}) {
  const group = useRef<THREE.Group>(null)
  const stems = useRef<(THREE.Group | null)[]>([])
  const { from, to, fruits } = branch
  const geometry = useMemo(() => {
    const mid: Vec3 = [
      (from[0] + to[0]) / 2,
      (from[1] + to[1]) / 2 + 0.05,
      (from[2] + to[2]) / 2,
    ]
    return tubeOf([from, mid, to], 0.018, 16)
  }, [from, to])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const gust = 0.012 + anim.wind * 0.05
    if (group.current) {
      const sway = Math.sin(t * (1.1 + anim.wind * 6) + phase) * gust
      group.current.rotation.set(pose ? anim.bend * 0.3 : sway, 0, sway)
    }
    stems.current.forEach((stem, i) => {
      stem?.rotation.set(
        Math.sin(t * 1.7 + phase + i) * (0.05 + anim.wind * 0.25),
        0,
        Math.sin(t * 1.3 + phase * 2 + i) * (0.06 + anim.wind * 0.3),
      )
    })
  })

  return (
    <group position={from}>
      <group ref={group}>
        <group position={[-from[0], -from[1], -from[2]]}>
          <mesh geometry={geometry} castShadow>
            <Matte color={BARK} />
          </mesh>
          <Scatter
            geometry={LEAF_GEOMETRY}
            matrices={tuftOf.leaves}
            colors={LEAF_COLORS}
          />
          <Scatter
            geometry={PETAL}
            matrices={tuftOf.petals}
            colors={PETAL_COLORS}
          />
          {fruits.map((fruit, i) => (
            <group
              key={fruit.index}
              ref={(g) => {
                stems.current[i] = g
              }}
              position={[
                THREE.MathUtils.lerp(from[0], to[0], fruit.at),
                THREE.MathUtils.lerp(from[1], to[1], fruit.at),
                THREE.MathUtils.lerp(from[2], to[2], fruit.at),
              ]}
            >
              <mesh position={[0, -fruit.stem / 2, 0]}>
                <cylinderGeometry args={[0.006, 0.006, fruit.stem, 6]} />
                <Matte color={LEAF} />
              </mesh>
              <StockCapsule
                index={fruit.index}
                kind={kind}
                position={[0, -fruit.stem - MINI_CAPSULE_RADIUS, 0]}
                picked={pose}
              />
            </group>
          ))}
        </group>
      </group>
    </group>
  )
}

// Fruit choisi, branche pliée : point d'où il tombe
const FRUIT = (() => {
  const { from, to, fruits } = BRANCHES[0]
  const hang = new THREE.Vector3(...from).lerp(
    new THREE.Vector3(...to),
    fruits[0].at,
  )
  hang.y -= fruits[0].stem + MINI_CAPSULE_RADIUS
  return hang
    .sub(new THREE.Vector3(...from))
    .applyAxisAngle(new THREE.Vector3(1, 0, 0), 0.3)
    .add(new THREE.Vector3(...from))
})()
const onLeaf = (i: number): Vec3 => [
  0,
  CHUTE_AT[1] + CHUTE[i][1] + MINI_CAPSULE_RADIUS + 0.005,
  CHUTE_AT[2] + CHUTE[i][2],
]

function choreograph(
  tl: gsap.core.Timeline,
  anim: LeafAnim,
  pose: DispensedPose,
) {
  // Un coup de vent réveille l'arbre
  tl.call(() => capsuleAudio.play('wind'))
  tl.to(anim, { wind: 1, party: 1, duration: 0.45, ease: 'power2.out' })
  for (let i = 0; i < 4; i++) {
    tl.to(anim, {
      lean: (i % 2 === 0 ? 1 : -1) * 0.018,
      duration: 0.17,
      ease: 'sine.inOut',
    })
  }
  tl.to(anim, { lean: 0, wind: 0.15, duration: 0.4 })

  // La branche ploie par à-coups, puis lâche son fruit
  tl.to(anim, { bend: 0.45, duration: 0.32, ease: 'back.out(2)' }, 0.75)
  tl.call(() => capsuleAudio.play('creak'), undefined, 1.15)
  tl.to(anim, { bend: 1, duration: 0.4, ease: 'back.in(1.6)' }, 1.15)
  tl.addLabel('snap', 1.55)
  tl.call(() => capsuleAudio.play('twig'), undefined, 'snap')
  tl.set(
    pose,
    {
      ...DISPENSED_REST,
      visible: true,
      x: FRUIT.x,
      y: FRUIT.y,
      z: FRUIT.z,
    },
    'snap',
  )
  tl.fromTo(anim, { flash: 1 }, { flash: 0, duration: 0.5 }, 'snap')
  tl.to(
    anim,
    { bend: 0, duration: 1.1, ease: 'elastic.out(1.2, 0.25)' },
    'snap',
  )
  tl.to(
    pose,
    {
      x: 0,
      y: onLeaf(0)[1],
      z: CHUTE_AT[2] + 0.02,
      roll: 0.8,
      duration: 0.26,
      ease: 'power2.in',
    },
    'snap',
  )

  // Elle rebondit sur la feuille et la dévale
  tl.addLabel('leaf', 'snap+=0.26')
  tl.call(() => capsuleAudio.play('leafBounce'), undefined, 'leaf')
  tl.fromTo(
    anim,
    { sag: 1 },
    { sag: 0, duration: 0.7, ease: 'elastic.out(1, 0.35)' },
    'leaf',
  )
  addPath(
    tl,
    pose,
    [onLeaf(0), onLeaf(1), onLeaf(2), onLeaf(3)],
    { duration: 0.6, ease: 'power1.in' },
    'leaf+=0.02',
  )
  tl.to(
    pose,
    { roll: Math.PI * 2, duration: 0.8, ease: 'power1.inOut' },
    'leaf',
  )
  tl.addLabel('tip', 'leaf+=0.62')
  tl.to(
    pose,
    {
      y: onLeaf(4)[1] - 0.02,
      z: onLeaf(4)[2] - 0.06,
      duration: 0.2,
      ease: 'power2.out',
    },
    'tip',
  )
  // Le bout ploie sous le poids puis la catapulte
  tl.to(anim, { sag: 0.8, duration: 0.24, ease: 'power2.out' }, 'tip')
  tl.to(pose, { y: '-=0.045', duration: 0.12 }, 'tip+=0.2')
  addLeap(tl, anim, pose, 'tip+=0.42')
  tl.to(anim, { sag: 0, duration: 0.7, ease: 'elastic.out(1.4, 0.3)' }, 'leap')
}

// Papillon qui tourne autour de la serre
function Butterfly({ color, offset }: { color: string; offset: number }) {
  const body = useRef<THREE.Group>(null)
  const wings = useRef<(THREE.Mesh | null)[]>([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.45 + offset
    body.current?.position.set(
      Math.sin(t) * 0.76,
      0.35 + Math.sin(t * 2.3) * 0.28,
      Math.cos(t) * 0.76,
    )
    if (body.current) {
      body.current.rotation.set(0.9, t + Math.PI / 2, 0, 'YXZ')
    }
    const flap = Math.sin(clock.elapsedTime * 13 + offset) * 0.9
    wings.current.forEach((wing, i) => {
      if (wing) {
        wing.rotation.z = (i === 0 ? 1 : -1) * (0.3 + flap * 0.6)
      }
    })
  })
  return (
    <group ref={body}>
      {[1, -1].map((side, i) => (
        <mesh
          key={side}
          ref={(m) => {
            wings.current[i] = m
          }}
          geometry={WING}
          scale={[side, 1, 1]}
        >
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.3}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  )
}
const WING = (() => {
  const g = new THREE.CircleGeometry(0.045, 16)
  g.scale(1, 1.25, 1)
  g.translate(0.044, 0, 0)
  g.rotateX(-Math.PI / 2)
  return g
})()

export const GreenhouseMachine = forwardRef<MachineHandle, MachineProps>(
  ({ capsuleKind = 'classic' }, ref) => {
    const anim = useMemo<LeafAnim>(
      () => ({ ...RIG_REST, bend: 0, wind: 0, sag: 0 }),
      [],
    )
    const pose = useMemo(() => ({ ...DISPENSED_REST }), [])
    const chute = useRef<THREE.Group>(null)
    const lightColor = machineLightColor(capsuleKind, '#ffe9a8')

    useMachineRun(ref, anim, pose, (tl) => choreograph(tl, anim, pose))
    useFrame(() => {
      if (chute.current) {
        chute.current.rotation.x = anim.sag * 0.1
      }
    })

    return (
      <MachineRig
        anim={anim}
        pose={pose}
        kind={capsuleKind}
        lamp={{ position: [0.1, 0.75, 0.3], color: lightColor }}
      >
        <mesh geometry={PLANTER} castShadow receiveShadow>
          <Enamel color={POT} />
        </mesh>
        <mesh position={[0, -0.62, 0]} rotation={FACING}>
          <torusGeometry args={[0.503, 0.016, 12, 64]} />
          <Enamel color={POT_DEEP} />
        </mesh>
        <mesh position={[0, -0.36, 0]} receiveShadow>
          <cylinderGeometry args={[0.52, 0.52, 0.04, 48]} />
          <Matte color="#5b4334" />
        </mesh>
        <Scatter
          geometry={LEAF_GEOMETRY}
          matrices={UNDERGROWTH}
          colors={LEAF_COLORS}
        />

        <mesh geometry={TRUNK} castShadow>
          <Matte color={BARK} />
        </mesh>
        <Scatter
          geometry={LEAF_GEOMETRY}
          matrices={CROWN}
          colors={LEAF_COLORS}
        />
        {BRANCHES.map((branch, i) => (
          <BranchMesh
            key={branch.fruits[0].index}
            branch={branch}
            tuftOf={TUFTS[i]}
            kind={capsuleKind}
            anim={anim}
            pose={i === 0 ? pose : undefined}
            phase={i * 1.3}
          />
        ))}

        {/* Verrière */}
        <group rotation={[0, Math.PI / SIDES, 0]}>
          <mesh geometry={PANE} renderOrder={3}>
            <Glass opacity={0.13} />
          </mesh>
          {Array.from({ length: SIDES }, (_, i) => i).map((i) => (
            <mesh
              key={i}
              geometry={RIB}
              rotation={[0, (i / SIDES) * Math.PI * 2, 0]}
              castShadow
            >
              <Enamel color={IRON} />
            </mesh>
          ))}
          {[-0.34, 0.14, EAVES].map((y) => (
            <mesh
              key={y}
              geometry={HOOP}
              position={[0, y, 0]}
              rotation={[Math.PI / 2, 0, Math.PI / 2]}
            >
              <Enamel color={IRON} />
            </mesh>
          ))}
          <mesh geometry={CUPOLA} castShadow>
            <Metal color="#f5c56b" metalness={0.45} />
          </mesh>
        </group>

        {/* Feuille-toboggan */}
        <group ref={chute} position={CHUTE_AT}>
          <mesh geometry={CHUTE_LEAF} castShadow receiveShadow>
            <meshPhysicalMaterial
              color={LEAF_PALE}
              roughness={0.4}
              clearcoat={0.6}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh geometry={CHUTE_VEIN}>
            <Enamel color="#e3f5cf" />
          </mesh>
        </group>

        <Specks
          count={26}
          color="#fff2a8"
          center={[0, 0.35, 0]}
          radii={[0.5, 0.6, 0.5]}
          size={70}
        />
        <Butterfly color="#ffa9cf" offset={0.6} />
        <Butterfly color="#8fc7ff" offset={3.4} />
      </MachineRig>
    )
  },
)

GreenhouseMachine.displayName = 'GreenhouseMachine'
