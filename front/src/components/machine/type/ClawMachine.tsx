import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import type gsap from 'gsap'
import { forwardRef, useMemo, useRef } from 'react'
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
  Glass,
  latheOf,
  MachineRig,
  Metal,
  StockCapsule,
  tubeOf,
  type Vec3,
} from './shared/parts'

// Pince : elle vise, plonge dans le tas, remonte sa prise en se balançant et
// la lâche dans le puits, au coin de la vitrine.

const BODY = '#2f9fd0'
const BODY_DEEP = '#1c5f93'
const ACCENT = '#ffc93c'
const PANEL = '#eaf6ff'

const W = 1.06
const D = 0.8
const FLOOR = -0.06
const ROOF = 0.98
const R = MINI_CAPSULE_RADIUS

// Tas : deux couches décalées, à l'écart du puits (coin avant gauche)
const PILE: { index: number; at: Vec3 }[] = [
  [-0.4, 0, -0.25],
  [-0.17, 0, -0.26],
  [0.06, 0, -0.24],
  [0.29, 0, -0.26],
  [-0.3, 0, -0.03],
  [-0.06, 0, -0.02],
  [0.17, 0, 0],
  [0.4, 0, -0.04],
  [0.03, 0, 0.21],
  [0.27, 0, 0.23],
  [-0.28, 0.17, -0.15],
  [-0.04, 0.17, -0.13],
  [0.32, 0.17, -0.14],
  [0.4, 0.17, 0.13],
].map(([x, y, z], i) => ({
  index: i + 1,
  at: [x, FLOOR + 0.02 + R + y, z] as Vec3,
}))
// La choisie, posée au sommet du tas
const PICK: Vec3 = [0.16, FLOOR + 0.02 + R + 0.18, 0.12]
const WELL: Vec3 = [-0.33, 0.2, 0.24]
const WELL_R = 0.15

const REST = { x: -0.33, y: 0.62, z: 0.24 }
// Distance du moyeu de la pince au centre de la capsule tenue
const GRIP = 0.17

const HUB = latheOf([
  [0, 0.1],
  [0.03, 0.1],
  [0.035, 0.06],
  [0.07, 0.05],
  [0.078, 0.02],
  [0.07, -0.02],
  [0.03, -0.045],
  [0, -0.05],
])
const PRONG = tubeOf(
  [
    [0.05, 0, 0],
    [0.125, -0.05, 0],
    [0.14, -0.15, 0],
    [0.085, -0.25, 0],
    [0.045, -0.265, 0],
  ],
  0.013,
  28,
)
const TUBE = new THREE.CylinderGeometry(WELL_R, WELL_R, 0.3, 40, 1, true)

const POSTS: [number, number][] = [
  [-W / 2, -D / 2],
  [W / 2, -D / 2],
  [-W / 2, D / 2],
  [W / 2, D / 2],
]
const ROOF_BULBS: Vec3[] = Array.from({ length: 13 }, (_, i) => [
  -0.48 + i * 0.08,
  ROOF + 0.09,
  D / 2 + 0.05,
])

type ClawAnim = typeof RIG_REST & {
  x: number
  y: number
  z: number
  // Doigts (0 = serrés sur une capsule, 1 = ouverts)
  open: number
  swing: number
  // Manette
  stickX: number
  stickZ: number
}

function choreograph(
  tl: gsap.core.Timeline,
  anim: ClawAnim,
  pose: DispensedPose,
) {
  tl.call(() => capsuleAudio.play('coin'))
  tl.to(anim, { party: 1, duration: 0.3 })
  // Elle vise : d'abord en largeur, puis en profondeur
  tl.to(anim, { stickX: 1, duration: 0.12 }, 0.05)
  tl.call(() => capsuleAudio.play('crane', 0.5), undefined, 0.1)
  tl.to(anim, { x: PICK[0], duration: 0.6, ease: 'power2.inOut' }, 0.1)
  tl.to(anim, { swing: -0.16, duration: 0.3, ease: 'sine.out' }, 0.1)
  tl.to(anim, { swing: 0, duration: 0.6, ease: 'elastic.out(1, 0.4)' }, 0.5)
  tl.to(anim, { stickX: 0, stickZ: -1, duration: 0.12 }, 0.6)
  tl.call(() => capsuleAudio.play('crane', 0.28), undefined, 0.6)
  tl.to(anim, { z: PICK[2], duration: 0.35, ease: 'power2.inOut' }, 0.6)
  tl.to(anim, { stickZ: 0, duration: 0.12 }, 0.95)

  // Elle plonge, serre, remonte
  tl.addLabel('dive', 1)
  tl.call(() => capsuleAudio.play('cable'), undefined, 'dive')
  tl.to(anim, { open: 1, duration: 0.18, ease: 'back.out(2)' }, 'dive')
  tl.to(
    anim,
    { y: PICK[1] + GRIP, duration: 0.45, ease: 'power2.in' },
    'dive+=0.05',
  )
  tl.addLabel('grab', 'dive+=0.5')
  tl.to(anim, { open: 0, duration: 0.14, ease: 'back.out(1.6)' }, 'grab')
  tl.fromTo(anim, { flash: 0.7 }, { flash: 0, duration: 0.4 }, 'grab+=0.1')
  tl.call(() => capsuleAudio.play('grab'), undefined, 'grab+=0.1')
  tl.set(
    pose,
    {
      ...DISPENSED_REST,
      visible: true,
      x: PICK[0],
      y: PICK[1],
      z: PICK[2],
    },
    'grab+=0.14',
  )
  // La capsule suit la pince, balancement compris
  const held = () => {
    pose.x = anim.x + Math.sin(anim.swing) * GRIP
    pose.y = anim.y - Math.cos(anim.swing) * GRIP
    pose.z = anim.z
  }
  tl.to(
    anim,
    { y: REST.y, duration: 0.45, ease: 'power2.out', onUpdate: held },
    'grab+=0.18',
  )
  tl.addLabel('carry', 'grab+=0.52')
  tl.call(() => capsuleAudio.play('crane', 0.5), undefined, 'carry')
  tl.to(
    anim,
    {
      x: WELL[0],
      z: WELL[2],
      duration: 0.6,
      ease: 'power2.inOut',
      onUpdate: held,
    },
    'carry',
  )
  tl.to(anim, { stickX: -1, duration: 0.12 }, 'carry')
  tl.to(anim, { stickX: 0, duration: 0.12 }, 'carry+=0.5')
  tl.to(anim, { swing: 0.3, duration: 0.32, ease: 'sine.out' }, 'carry')
  tl.to(
    anim,
    { swing: -0.16, duration: 0.3, ease: 'sine.inOut', onUpdate: held },
    'carry+=0.32',
  )
  tl.to(
    anim,
    { swing: 0, duration: 0.14, ease: 'sine.inOut', onUpdate: held },
    'carry+=0.62',
  )

  // Elle lâche au-dessus du puits
  tl.addLabel('drop', 'carry+=0.76')
  tl.to(anim, { open: 1, duration: 0.12, ease: 'back.out(3)' }, 'drop')
  tl.to(
    pose,
    { y: FLOOR - 0.15, roll: 1.5, duration: 0.32, ease: 'power2.in' },
    'drop+=0.04',
  )
  // Cachée dans la caisse le temps de rejoindre la trappe
  tl.set(pose, { x: 0, y: -0.5, z: 0 }, 'drop+=0.36')
  tl.to(anim, { squash: 0.55, duration: 0.12, ease: 'power2.in' }, 'drop+=0.34')
  tl.to(anim, { open: 0.35, duration: 0.3 }, 'drop+=0.4')
  tl.addLabel('exit', 'drop+=0.46')
  addChuteExit(tl, anim, pose)
}

function Claw({ anim }: { anim: ClawAnim }) {
  const bridge = useRef<THREE.Group>(null)
  const trolley = useRef<THREE.Group>(null)
  const cable = useRef<THREE.Mesh>(null)
  const head = useRef<THREE.Group>(null)
  const prongs = useRef<(THREE.Group | null)[]>([])

  useFrame(({ clock }) => {
    const rail = ROOF - 0.07
    const drift = anim.party === 0 ? Math.sin(clock.elapsedTime * 1.2) : 0
    const swing = anim.swing + drift * 0.05
    bridge.current?.position.set(0, rail, anim.z)
    trolley.current?.position.set(anim.x, rail, anim.z)
    head.current?.position.set(anim.x, anim.y, anim.z)
    if (head.current) {
      head.current.rotation.z = swing
    }
    if (cable.current) {
      const length = rail - anim.y - 0.08
      cable.current.scale.y = length
      cable.current.position.set(anim.x, anim.y + 0.08 + length / 2, anim.z)
    }
    for (const prong of prongs.current) {
      if (prong) {
        prong.rotation.z = anim.open * 0.5
      }
    }
  })

  return (
    <>
      <group ref={bridge}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.014, 0.014, W - 0.04, 12]} />
          <Metal metalness={0.7} />
        </mesh>
      </group>
      <group ref={trolley}>
        <RoundedBox args={[0.17, 0.07, 0.14]} radius={0.018} castShadow>
          <Enamel color={ACCENT} />
        </RoundedBox>
      </group>
      <mesh ref={cable}>
        <cylinderGeometry args={[0.007, 0.007, 1, 8]} />
        <Metal color="#5f6b7a" metalness={0.6} />
      </mesh>
      <group ref={head}>
        <mesh geometry={HUB} castShadow>
          <Enamel color={ACCENT} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <group key={i} rotation={[0, (i / 3) * Math.PI * 2 + Math.PI / 6, 0]}>
            <group
              ref={(g) => {
                prongs.current[i] = g
              }}
            >
              <mesh geometry={PRONG} castShadow>
                <Metal color="#dfe6ee" metalness={0.75} />
              </mesh>
            </group>
          </group>
        ))}
      </group>
    </>
  )
}

function Joystick({ anim }: { anim: ClawAnim }) {
  const stick = useRef<THREE.Group>(null)
  useFrame(() => {
    stick.current?.rotation.set(anim.stickZ * 0.35, 0, -anim.stickX * 0.35)
  })
  return (
    <group position={[0, -0.16, 0.5]} rotation={[0.3, 0, 0]}>
      <RoundedBox args={[0.62, 0.05, 0.24]} radius={0.022} castShadow>
        <Enamel color={PANEL} />
      </RoundedBox>
      <group ref={stick} position={[-0.13, 0.025, 0]}>
        <mesh position={[0, 0.05, 0]} castShadow>
          <cylinderGeometry args={[0.012, 0.015, 0.1, 12]} />
          <Metal metalness={0.7} />
        </mesh>
        <mesh position={[0, 0.115, 0]} castShadow>
          <sphereGeometry args={[0.04, 24, 18]} />
          <Enamel color={ACCENT} />
        </mesh>
      </group>
      <mesh position={[0.15, 0.035, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.055, 0.035, 28]} />
        <Enamel color="#ff7a59" />
      </mesh>
    </group>
  )
}

export const ClawMachine = forwardRef<MachineHandle, MachineProps>(
  ({ capsuleKind = 'classic' }, ref) => {
    const anim = useMemo<ClawAnim>(
      () => ({
        ...RIG_REST,
        ...REST,
        open: 0.35,
        swing: 0,
        stickX: 0,
        stickZ: 0,
      }),
      [],
    )
    const pose = useMemo(() => ({ ...DISPENSED_REST }), [])
    const lightColor = machineLightColor(capsuleKind, '#bfeaff')

    useMachineRun(ref, anim, pose, (tl) => choreograph(tl, anim, pose))

    return (
      <MachineRig
        anim={anim}
        pose={pose}
        kind={capsuleKind}
        lamp={{ position: [0, 0.75, 0.15], color: lightColor }}
      >
        {/* Caisse */}
        <RoundedBox
          args={[W + 0.06, 0.62, D + 0.06]}
          radius={0.07}
          smoothness={5}
          position={[0, -0.4, 0]}
          castShadow
          receiveShadow
        >
          <Enamel color={BODY} />
        </RoundedBox>
        <RoundedBox
          args={[W + 0.14, 0.12, D + 0.14]}
          radius={0.045}
          smoothness={4}
          position={[0, -0.78, 0]}
          castShadow
        >
          <Enamel color={BODY_DEEP} />
        </RoundedBox>
        <RoundedBox
          args={[W + 0.08, 0.05, D + 0.08]}
          radius={0.02}
          position={[0, FLOOR - 0.03, 0]}
          castShadow
          receiveShadow
        >
          <Enamel color={PANEL} />
        </RoundedBox>

        {/* Vitrine */}
        <mesh position={[0, (FLOOR + ROOF) / 2, -D / 2]} receiveShadow>
          <boxGeometry args={[W, ROOF - FLOOR, 0.02]} />
          <meshStandardMaterial color="#9fdcf5" roughness={0.6} />
        </mesh>
        {POSTS.map(([x, z]) => (
          <mesh
            key={`${x}${z}`}
            position={[x, (FLOOR + ROOF) / 2, z]}
            castShadow
          >
            <cylinderGeometry args={[0.022, 0.022, ROOF - FLOOR, 16]} />
            <Metal metalness={0.5} />
          </mesh>
        ))}
        <mesh position={[0, (FLOOR + ROOF) / 2, D / 2]} renderOrder={3}>
          <planeGeometry args={[W, ROOF - FLOOR]} />
          <Glass opacity={0.07} />
        </mesh>
        {[-W / 2, W / 2].map((x) => (
          <mesh
            key={x}
            position={[x, (FLOOR + ROOF) / 2, 0]}
            rotation={[0, Math.PI / 2, 0]}
            renderOrder={3}
          >
            <planeGeometry args={[D, ROOF - FLOOR]} />
            <Glass opacity={0.07} />
          </mesh>
        ))}

        {/* Toit */}
        <RoundedBox
          args={[W + 0.1, 0.18, D + 0.1]}
          radius={0.07}
          smoothness={5}
          position={[0, ROOF + 0.09, 0]}
          castShadow
        >
          <Enamel color={BODY} />
        </RoundedBox>
        <RoundedBox
          args={[W * 0.62, 0.09, D * 0.6]}
          radius={0.035}
          position={[0, ROOF + 0.21, 0]}
          castShadow
        >
          <Enamel color={ACCENT} />
        </RoundedBox>
        <Bulbs points={ROOF_BULBS} anim={anim} color={lightColor} />

        {/* Tas, capsule choisie et puits */}
        {PILE.map(({ index, at }) => (
          <StockCapsule
            key={index}
            index={index}
            kind={capsuleKind}
            position={at}
          />
        ))}
        <StockCapsule
          index={0}
          kind={capsuleKind}
          position={PICK}
          picked={pose}
        />
        <group position={[WELL[0], FLOOR + 0.13, WELL[2]]}>
          <mesh geometry={TUBE} renderOrder={2}>
            <Glass opacity={0.2} />
          </mesh>
          <mesh position={[0, 0.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[WELL_R, 0.012, 10, 48]} />
            <Enamel color={ACCENT} />
          </mesh>
          <mesh position={[0, -0.133, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[WELL_R, 40]} />
            <meshBasicMaterial color="#0f2a40" />
          </mesh>
        </group>

        <Claw anim={anim} />
        <Joystick anim={anim} />
        <Chute
          anim={anim}
          frame={<Metal />}
          tray={<Enamel color={BODY_DEEP} />}
        />
      </MachineRig>
    )
  },
)

ClawMachine.displayName = 'ClawMachine'
