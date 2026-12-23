import { RoundedBox } from '@react-three/drei'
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
  addChuteExit,
  DISPENSED_REST,
  type DispensedPose,
  type MachineHandle,
  type MachineProps,
  RIG_REST,
  useMachineRun,
} from './shared/machineRun'
import {
  Bulbs,
  Chute,
  Enamel,
  FACING,
  Glass,
  MachineRig,
  Metal,
  Neon,
  StockCapsule,
  type Vec3,
} from './shared/parts'

// Borne d'arcade : la capsule dévale une planche à clous, chaque clou touché
// s'allume, puis elle tombe dans une case et sort en bas.

const BODY = '#241c45'
const BODY_DEEP = '#130f26'
const CYAN = '#27d8ff'
const MAGENTA = '#ff3fa8'
const YELLOW = '#ffd34a'

const HALF_W = 0.5
const BALL_SCALE = 0.62
const BALL_R = MINI_CAPSULE_RADIUS * BALL_SCALE

// Planche à clous
const BOARD_Z = -0.02
const BALL_Z = BOARD_Z + 0.09
const TOP_Y = 0.86
const ROWS = 5
const ROW_GAP = 0.125
const PEG_GAP = 0.2
const FIRST_ROW = 0.72
const BIN_Y = FIRST_ROW - ROWS * ROW_GAP + 0.03

const PEGS: Vec3[] = Array.from({ length: ROWS }, (_, row) => {
  const odd = row % 2 === 1
  const n = odd ? 5 : 4
  return Array.from(
    { length: n },
    (_, i): Vec3 => [
      (i - (n - 1) / 2) * PEG_GAP,
      FIRST_ROW - row * ROW_GAP,
      BOARD_Z + 0.06,
    ],
  )
}).flat()

// Profil des flancs (profondeur, hauteur)
const PROFILE: [number, number][] = [
  [-0.4, -0.85],
  [-0.4, 1.16],
  [0.2, 1.22],
  [0.3, 1],
  [0.2, 0.93],
  [0.24, 0.06],
  [0.5, -0.08],
  [0.5, -0.16],
  [0.43, -0.22],
  [0.43, -0.85],
]
const SIDE = (() => {
  const shape = new THREE.Shape(
    PROFILE.map(([z, y]) => new THREE.Vector2(z, y)),
  )
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
  })
  // Profil dessiné en (x, y) puis tourné vers la profondeur
  geometry.translate(0, 0, -0.02)
  geometry.rotateY(-Math.PI / 2)
  return geometry
})()
const EDGE = (() => {
  const path = new THREE.CurvePath<THREE.Vector3>()
  const pts = PROFILE.slice(1).map(([z, y]) => new THREE.Vector3(0, y, z))
  for (let i = 1; i < pts.length; i++) {
    path.add(new THREE.LineCurve3(pts[i - 1], pts[i]))
  }
  return new THREE.TubeGeometry(
    path as THREE.Curve<THREE.Vector3>,
    160,
    0.011,
    8,
  )
})()

const FRAME_BULBS: Vec3[] = [-0.45, 0.45].flatMap((x) =>
  Array.from({ length: 11 }, (_, i): Vec3 => [x, 0.1 + i * 0.078, 0.13]),
)

// Capsule en pixels de l'enseigne
const PIXELS = [
  '..#####..',
  '.#######.',
  '##.###.##',
  '##.###.##',
  '#########',
  '.........',
  '#########',
  '.#######.',
  '..#####..',
].flatMap((line, row) =>
  [...line].flatMap((c, col): Vec3[] =>
    c === '#' ? [[(col - 4) * 0.017, (4 - row) * 0.017, 0]] : [],
  ),
)
const PIXEL = new THREE.BoxGeometry(0.0155, 0.0155, 0.012)
const PEG = new THREE.CylinderGeometry(0.014, 0.017, 0.12, 14)

function Pegs({ pose }: { pose: DispensedPose }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const heat = useMemo(() => PEGS.map(() => 0), [])
  const colors = useMemo(
    () => ({
      cold: new THREE.Color('#6f7fd8'),
      hot: new THREE.Color(YELLOW).multiplyScalar(2.4),
      tmp: new THREE.Color(),
    }),
    [],
  )
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    PEGS.forEach((p, i) => {
      m.makeRotationX(Math.PI / 2).setPosition(...p)
      ref.current?.setMatrixAt(i, m)
    })
    if (ref.current) {
      ref.current.instanceMatrix.needsUpdate = true
    }
  }, [])
  useFrame((_, delta) => {
    const mesh = ref.current
    if (!mesh) {
      return
    }
    PEGS.forEach((p, i) => {
      const near =
        pose.visible &&
        pose.leap === 0 &&
        Math.hypot(pose.x - p[0], pose.y - p[1]) < BALL_R + 0.035
      heat[i] = near ? 1 : Math.max(0, heat[i] - delta * 1.6)
      mesh.setColorAt(i, colors.tmp.copy(colors.cold).lerp(colors.hot, heat[i]))
    })
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true
    }
  })
  return (
    <instancedMesh ref={ref} args={[PEG, undefined, PEGS.length]}>
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}

function Mascot() {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    PIXELS.forEach((p, i) => {
      ref.current?.setMatrixAt(i, m.makeTranslation(...p))
    })
    if (ref.current) {
      ref.current.instanceMatrix.needsUpdate = true
    }
  }, [])
  useFrame(({ clock }) => {
    if (ref.current) {
      // Deux poses, comme un vieux jeu
      ref.current.position.y =
        Math.floor(clock.elapsedTime * 1.6) % 2 ? 0.008 : 0
    }
  })
  return (
    <instancedMesh ref={ref} args={[PIXEL, undefined, PIXELS.length]}>
      <Neon color={YELLOW} />
    </instancedMesh>
  )
}

type ArcadeAnim = typeof RIG_REST & {
  // Manche (-1..1) et bouton enfoncé
  stick: number
  button: number
  // Avancée de la file du haut
  queue: number
}

// Descente : la capsule tape un clou par rangée et part d'un côté ou de
// l'autre, sans jamais sortir de la planche.
function addPegFall(
  tl: gsap.core.Timeline,
  anim: ArcadeAnim,
  pose: DispensedPose,
) {
  let x = 0
  tl.to(
    pose,
    { y: FIRST_ROW + BALL_R + 0.02, duration: 0.2, ease: 'power2.in' },
    'press+=0.13',
  )
  for (let row = 0; row < ROWS; row++) {
    const side =
      Math.abs(x) > 0.25 ? -Math.sign(x) : Math.random() < 0.5 ? -1 : 1
    x += (side * PEG_GAP) / 2
    const y =
      row === ROWS - 1
        ? BIN_Y - 0.1
        : FIRST_ROW - (row + 1) * ROW_GAP + BALL_R + 0.02
    const at = `peg${row}`
    tl.addLabel(at, `press+=${0.33 + row * 0.24}`)
    tl.call(() => capsuleAudio.play('peg', row), undefined, at)
    tl.to(pose, { x, duration: 0.24, ease: 'none' }, at)
    tl.to(pose, { roll: `-=${side * 1.6}`, duration: 0.24, ease: 'none' }, at)
    tl.to(pose, { y: '+=0.035', duration: 0.07, ease: 'power2.out' }, at)
    tl.to(pose, { y, duration: 0.17, ease: 'power2.in' }, `${at}+=0.07`)
    tl.to(anim, { lean: -side * 0.012, duration: 0.12 }, at)
  }
  tl.to(anim, { lean: 0, duration: 0.12 })
}

function choreograph(
  tl: gsap.core.Timeline,
  anim: ArcadeAnim,
  pose: DispensedPose,
) {
  tl.call(() => capsuleAudio.play('coin'))
  tl.to(anim, { stick: 1, duration: 0.14, ease: 'back.out(2)' })
  tl.to(anim, { stick: -1, duration: 0.2, ease: 'back.out(2)' })
  tl.to(anim, { stick: 0, duration: 0.2, ease: 'back.out(2)' })
  tl.to(anim, { party: 1, duration: 0.3 }, 0.1)
  tl.addLabel('press', 0.5)
  tl.to(
    anim,
    { button: 1, duration: 0.08, yoyo: true, repeat: 1, ease: 'power2.out' },
    'press',
  )
  tl.call(() => capsuleAudio.play('button'), undefined, 'press+=0.06')
  tl.fromTo(anim, { flash: 1 }, { flash: 0, duration: 0.4 }, 'press+=0.06')
  tl.set(
    pose,
    {
      ...DISPENSED_REST,
      visible: true,
      y: TOP_Y,
      z: BALL_Z,
      scale: BALL_SCALE,
    },
    'press+=0.12',
  )
  tl.to(anim, { queue: 1, duration: 0.5, ease: 'back.out(1.2)' }, 'press+=0.25')
  addPegFall(tl, anim, pose)
  // Cachée dans la caisse le temps de rejoindre la trappe
  tl.set(pose, { y: -0.5, z: 0 })
  tl.to(anim, { squash: 0.6, duration: 0.16, ease: 'power2.in' })
  addChuteExit(tl, anim, pose)
}

function ControlDeck({ anim }: { anim: ArcadeAnim }) {
  const stick = useRef<THREE.Group>(null)
  const button = useRef<THREE.Group>(null)
  useFrame(() => {
    if (stick.current) {
      stick.current.rotation.z = -anim.stick * 0.4
    }
    if (button.current) {
      button.current.position.y = 0.018 - anim.button * 0.016
    }
  })
  return (
    <group position={[0, -0.005, 0.37]} rotation={[0.49, 0, 0]}>
      <RoundedBox
        args={[HALF_W * 2 - 0.05, 0.03, 0.3]}
        radius={0.012}
        receiveShadow
      >
        <Enamel color={BODY} />
      </RoundedBox>
      <group ref={stick} position={[-0.2, 0.015, 0]}>
        <mesh position={[0, 0.055, 0]} castShadow>
          <cylinderGeometry args={[0.011, 0.014, 0.12, 12]} />
          <Metal metalness={0.7} />
        </mesh>
        <mesh position={[0, 0.125, 0]} castShadow>
          <sphereGeometry args={[0.04, 24, 18]} />
          <Enamel color={MAGENTA} />
        </mesh>
      </group>
      <group ref={button} position={[0.14, 0.018, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.052, 0.056, 0.035, 28]} />
          <Enamel color={YELLOW} />
        </mesh>
      </group>
      <mesh position={[0.29, 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.034, 0.038, 0.03, 24]} />
        <Enamel color={CYAN} />
      </mesh>
    </group>
  )
}

export const ArcadeMachine = forwardRef<MachineHandle, MachineProps>(
  ({ capsuleKind = 'classic' }, ref) => {
    const anim = useMemo<ArcadeAnim>(
      () => ({ ...RIG_REST, stick: 0, button: 0, queue: 0 }),
      [],
    )
    const pose = useMemo(() => ({ ...DISPENSED_REST }), [])
    const queue = useRef<THREE.Group>(null)
    const lightColor = machineLightColor(capsuleKind, CYAN)

    useMachineRun(ref, anim, pose, (tl) => choreograph(tl, anim, pose))
    useFrame(() => {
      if (queue.current) {
        queue.current.position.x = -anim.queue * 0.16
      }
    })

    return (
      <MachineRig
        anim={anim}
        pose={pose}
        kind={capsuleKind}
        lamp={{ position: [0, 0.98, 0.1], color: lightColor, distance: 1.1 }}
      >
        {[-HALF_W, HALF_W].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh geometry={SIDE} castShadow receiveShadow>
              <Enamel color={BODY} />
            </mesh>
            <mesh geometry={EDGE} position={[Math.sign(x) * 0.026, 0, 0]}>
              <Neon color={x < 0 ? CYAN : MAGENTA} />
            </mesh>
          </group>
        ))}

        {/* Caisse */}
        <RoundedBox
          args={[HALF_W * 2 - 0.03, 0.66, 0.8]}
          radius={0.02}
          position={[0, -0.51, 0.02]}
          castShadow
          receiveShadow
        >
          <Enamel color={BODY_DEEP} />
        </RoundedBox>
        <mesh position={[0, 0.5, -0.36]} castShadow>
          <boxGeometry args={[HALF_W * 2 - 0.03, 1.36, 0.05]} />
          <Enamel color={BODY_DEEP} />
        </mesh>
        <mesh position={[0, 1.17, -0.08]} rotation={[-0.1, 0, 0]} castShadow>
          <boxGeometry args={[HALF_W * 2 - 0.03, 0.04, 0.6]} />
          <Enamel color={BODY_DEEP} />
        </mesh>

        {/* Enseigne lumineuse */}
        <group position={[0, 1.1, 0.235]} rotation={[-0.42, 0, 0]}>
          <RoundedBox args={[HALF_W * 2 - 0.05, 0.2, 0.03]} radius={0.012}>
            <meshStandardMaterial
              color="#6a2bd9"
              emissive="#6a2bd9"
              emissiveIntensity={0.7}
              roughness={0.4}
            />
          </RoundedBox>
          <group position={[0, 0, 0.022]}>
            <Mascot />
            {[-0.3, 0.3].map((x) => (
              <mesh key={x} position={[x, 0, 0]}>
                <boxGeometry args={[0.2, 0.012, 0.008]} />
                <Neon color={CYAN} />
              </mesh>
            ))}
          </group>
        </group>

        {/* Planche à clous, file d'attente en haut et cases en bas */}
        <RoundedBox
          args={[HALF_W * 2 - 0.04, 0.95, 0.04]}
          radius={0.012}
          position={[0, 0.47, BOARD_Z - 0.02]}
          receiveShadow
        >
          <meshStandardMaterial
            color="#2b2370"
            emissive="#2a1f80"
            emissiveIntensity={0.35}
            roughness={0.6}
          />
        </RoundedBox>
        <Pegs pose={pose} />
        <group ref={queue}>
          {[0, 3, 1, 5].map((index, i) => (
            <StockCapsule
              key={index}
              index={index}
              kind={capsuleKind}
              position={[i * 0.16, TOP_Y, BALL_Z]}
              picked={index === 0 ? pose : undefined}
              scale={BALL_SCALE}
            />
          ))}
        </group>
        {[-0.3, -0.1, 0.1, 0.3].map((x) => (
          <mesh key={x} position={[x, BIN_Y - 0.02, BOARD_Z + 0.07]}>
            <boxGeometry args={[0.014, 0.11, 0.13]} />
            <Neon color={MAGENTA} />
          </mesh>
        ))}
        <Bulbs
          points={FRAME_BULBS}
          anim={anim}
          color={lightColor}
          size={0.015}
        />
        <mesh position={[0, 0.49, 0.19]} renderOrder={3}>
          <planeGeometry args={[HALF_W * 2 - 0.05, 0.88]} />
          <Glass opacity={0.07} />
        </mesh>

        <ControlDeck anim={anim} />
        {[-0.32, 0.32].map((x) => (
          <group key={x} position={[x, -0.52, 0.425]}>
            <mesh rotation={FACING}>
              <cylinderGeometry args={[0.085, 0.085, 0.02, 32]} />
              <Enamel color={BODY} />
            </mesh>
            <mesh position={[0, 0, 0.012]}>
              <torusGeometry args={[0.075, 0.007, 10, 40]} />
              <Neon color={x < 0 ? CYAN : MAGENTA} />
            </mesh>
          </group>
        ))}
        <Chute
          anim={anim}
          door="#8fe9ff"
          frame={<Enamel color="#4a3a92" />}
          tray={<Enamel color={BODY} />}
        />
      </MachineRig>
    )
  },
)

ArcadeMachine.displayName = 'ArcadeMachine'
