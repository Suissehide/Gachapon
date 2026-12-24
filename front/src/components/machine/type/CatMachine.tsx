import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'

import { type BodyProps, createGashapon } from './gashapon/createGashapon'
import { bulgeAt, type MachineAnim, type Tank } from './gashapon/machineAnim'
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
  DARK,
  Enamel,
  FACING,
  latheOf,
  Metal,
  tubeOf,
  type Vec3,
} from './shared/parts'

// Chat : assis, le ventre de verre plein de capsules, les pattes dessus. Il
// cligne des yeux, remue la queue et gonfle les joues quand il avale.

const FUR = '#ffb873'
const FUR_DARK = '#e8873a'
const CREAM = '#fff1de'
const BLUSH = '#ff9d9a'
const COLLAR = '#2aa3b5'

const TANK: Tank = { y: 0.3, r: 0.38, count: 11 }
const GLASS = new THREE.SphereGeometry(TANK.r, 48, 40)
// Tronc : large à l'assise, ouvert en coupe sous le ventre
const TRUNK = latheOf([
  [0, -0.85],
  [0.44, -0.85],
  [0.52, -0.8],
  [0.55, -0.68],
  [0.55, -0.5],
  [0.52, -0.32],
  [0.46, -0.14],
  [0.4, 0.0],
  [0.36, 0.055],
  [0.32, 0.05],
  [0.28, 0.0],
  [0, -0.03],
])
const TAIL = tubeOf(
  [
    [0, 0, 0],
    [0.2, -0.03, 0.02],
    [0.36, 0.1, 0.04],
    [0.38, 0.34, 0.04],
    [0.3, 0.52, 0.04],
    [0.38, 0.66, 0.04],
  ],
  0.068,
)
const ARM = tubeOf(
  [
    [0.3, 0.58, -0.06],
    [0.43, 0.47, 0.08],
    [0.4, 0.32, 0.24],
    [0.27, 0.22, 0.34],
  ],
  0.078,
)
const EAR = new THREE.ConeGeometry(0.19, 0.36, 32)
const SMILE = tubeOf(
  [
    [-0.085, 0.012, 0],
    [-0.06, -0.018, 0.006],
    [-0.022, -0.016, 0.01],
    [0, 0.014, 0.012],
    [0.022, -0.016, 0.01],
    [0.06, -0.018, 0.006],
    [0.085, 0.012, 0],
  ],
  0.0085,
)
const WHISKERS = [-0.16, 0.02, 0.2]
const SIDES = [-1, 1]

const KNOB: Vec3 = [0, -0.265, 0.475]
const SLOT: Vec3 = [0.255, -0.26, 0.47]

function Head({ anim }: { anim: MachineAnim }) {
  const head = useRef<THREE.Group>(null)
  const eyes = useRef<(THREE.Group | null)[]>([])
  const ears = useRef<(THREE.Group | null)[]>([])
  const cheeks = useRef<THREE.Group>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const gulp = bulgeAt(anim.gulp, -0.1)
    if (head.current) {
      head.current.rotation.set(
        gulp * 0.12 - anim.swirl * 0.06,
        0,
        Math.sin(t * 0.9) * 0.025 + Math.sin(t * 24) * anim.swirl * 0.03,
      )
    }
    // Cligne deux fois toutes les quatre secondes, ferme les yeux en avalant
    const beat = t % 4
    const blink = Math.exp(-(((beat % 0.28) - 0.14) ** 2) / 0.0012)
    const shut = Math.max(beat < 0.56 ? blink : 0, gulp)
    for (const eye of eyes.current) {
      eye?.scale.set(1, 1 - 0.9 * shut, 1)
    }
    ears.current.forEach((ear, i) => {
      const twitch = Math.max(0, Math.sin(t * 1.3 + i * 2.6)) ** 24
      if (ear) {
        ear.rotation.z = SIDES[i] * -(0.32 + twitch * 0.16 + anim.party * 0.08)
      }
    })
    cheeks.current?.scale.set(1 + gulp * 0.12, 1 + gulp * 0.05, 1)
  })

  return (
    <group ref={head} position={[0, 0.94, 0]}>
      <group ref={cheeks}>
        <mesh scale={[0.46, 0.35, 0.38]} castShadow>
          <sphereGeometry args={[1, 48, 36]} />
          <Enamel color={FUR} />
        </mesh>
        {/* Museau et joues */}
        {SIDES.map((x) => (
          <mesh
            key={x}
            position={[x * 0.062, -0.1, 0.335]}
            scale={[0.095, 0.075, 0.06]}
          >
            <sphereGeometry args={[1, 28, 20]} />
            <Enamel color={CREAM} />
          </mesh>
        ))}
        {SIDES.map((x) => (
          <mesh
            key={x}
            position={[x * 0.27, -0.09, 0.27]}
            rotation={[0, x * 0.62, 0]}
            scale={[0.058, 0.038, 0.02]}
          >
            <sphereGeometry args={[1, 24, 16]} />
            <Enamel color={BLUSH} />
          </mesh>
        ))}
      </group>
      {SIDES.map((x, i) => (
        <group
          key={x}
          ref={(g) => {
            ears.current[i] = g
          }}
          position={[x * 0.27, 0.3, 0]}
        >
          <mesh geometry={EAR} scale={[1, 1, 0.6]} castShadow>
            <Enamel color={FUR} />
          </mesh>
          <mesh
            geometry={EAR}
            scale={[0.62, 0.68, 0.4]}
            position={[0, -0.03, 0.06]}
          >
            <Enamel color={BLUSH} />
          </mesh>
        </group>
      ))}
      {SIDES.map((x, i) => (
        <group
          key={x}
          ref={(g) => {
            eyes.current[i] = g
          }}
          position={[x * 0.165, 0.025, 0.352]}
          rotation={[0, x * 0.35, 0]}
        >
          <mesh scale={[0.05, 0.064, 0.025]}>
            <sphereGeometry args={[1, 28, 22]} />
            <Enamel color={DARK} />
          </mesh>
          <mesh position={[0.014, 0.024, 0.022]}>
            <sphereGeometry args={[0.015, 14, 12]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, -0.05, 0.4]} scale={[0.032, 0.022, 0.02]}>
        <sphereGeometry args={[1, 20, 14]} />
        <Enamel color="#e8686f" />
      </mesh>
      <mesh geometry={SMILE} position={[0, -0.1, 0.393]}>
        <Enamel color={DARK} />
      </mesh>
      {SIDES.flatMap((x) =>
        WHISKERS.map((tilt) => (
          <mesh
            key={`${x}${tilt}`}
            position={[x * 0.43, -0.06 + tilt * 0.22, 0.24]}
            rotation={[0, x * 0.35, x * tilt + Math.PI / 2]}
          >
            <capsuleGeometry args={[0.0055, 0.19, 4, 8]} />
            <Enamel color={CREAM} />
          </mesh>
        )),
      )}
      {/* Rayures du front */}
      {[-1, 0, 1].map((i) => (
        <mesh
          key={i}
          position={[i * 0.085, 0.262 - Math.abs(i) * 0.012, 0.248]}
          rotation={[-0.75, 0, i * -0.16]}
        >
          <capsuleGeometry args={[0.018, i ? 0.07 : 0.11, 6, 14]} />
          <Enamel color={FUR_DARK} />
        </mesh>
      ))}
    </group>
  )
}

function Tail({ anim }: { anim: MachineAnim }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (ref.current) {
      const t = clock.elapsedTime
      ref.current.rotation.z = Math.sin(t * 1.7) * (0.07 + anim.party * 0.08)
    }
  })
  return (
    <group ref={ref} position={[0.36, -0.68, -0.26]}>
      <mesh geometry={TAIL} castShadow>
        <Enamel color={FUR} />
      </mesh>
      <mesh position={[0.38, 0.67, 0.04]} scale={[0.074, 0.09, 0.074]}>
        <sphereGeometry args={[1, 24, 18]} />
        <Enamel color={CREAM} />
      </mesh>
    </group>
  )
}

function CatBody({ anim, lightColor }: BodyProps) {
  return (
    <>
      <GlassSkin anim={anim} geometry={GLASS} y={TANK.y} />
      {SIDES.map((x) => (
        <group key={x} scale={[x, 1, 1]}>
          <mesh geometry={ARM} castShadow>
            <meshPhysicalMaterial
              color={FUR}
              roughness={0.32}
              clearcoat={1}
              clearcoatRoughness={0.1}
              envMapIntensity={0.8}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0.3, 0.58, -0.06]}>
            <sphereGeometry args={[0.079, 24, 18]} />
            <Enamel color={FUR} />
          </mesh>
          <mesh position={[0.25, 0.21, 0.355]} scale={[0.1, 0.09, 0.085]}>
            <sphereGeometry args={[1, 28, 20]} />
            <Enamel color={CREAM} />
          </mesh>
        </group>
      ))}
      {/* Collier et grelot */}
      <mesh position={[0, 0.645, 0]} rotation={FACING} castShadow>
        <torusGeometry args={[0.27, 0.048, 16, 48]} />
        <Enamel color={COLLAR} />
      </mesh>
      <mesh position={[0, 0.575, 0.32]} castShadow>
        <sphereGeometry args={[0.062, 28, 20]} />
        <Metal color="#ffd766" metalness={0.45} />
      </mesh>
      <mesh position={[0, 0.558, 0.378]}>
        <boxGeometry args={[0.05, 0.01, 0.01]} />
        <meshBasicMaterial color={DARK} />
      </mesh>
      <Head anim={anim} />
      <Tail anim={anim} />

      <Bulge anim={anim} at={0.8} amount={0.07}>
        <mesh geometry={TRUNK} scale={[1, 1, 0.82]} castShadow receiveShadow>
          <Enamel color={FUR} />
        </mesh>
        <group scale={[1, 1, 0.82]}>
          <LedRing anim={anim} color={lightColor} y={0.02} radius={0.4} />
        </group>
        <mesh position={[0, -0.43, 0.415]} rotation={FACING} receiveShadow>
          <cylinderGeometry args={[0.37, 0.4, 0.1, 56]} />
          <Enamel color={CREAM} />
        </mesh>
        {SIDES.map((x) => (
          <group key={x} position={[x * 0.4, -0.765, 0.38]}>
            <mesh scale={[0.155, 0.095, 0.19]} castShadow receiveShadow>
              <sphereGeometry args={[1, 32, 22]} />
              <Enamel color={CREAM} />
            </mesh>
            {[-0.05, 0.05].map((toe) => (
              <mesh
                key={toe}
                position={[toe, 0.012, 0.172]}
                rotation={[-0.35, 0, 0]}
              >
                <capsuleGeometry args={[0.006, 0.045, 4, 8]} />
                <Enamel color={FUR_DARK} />
              </mesh>
            ))}
          </group>
        ))}
        {/* Molette en coussinet */}
        <mesh position={KNOB} rotation={FACING} castShadow>
          <cylinderGeometry args={[0.135, 0.145, 0.03, 40]} />
          <Enamel color={COLLAR} />
        </mesh>
        <Crank anim={anim} at={KNOB}>
          <mesh position={[0, -0.028, 0.03]} scale={[0.072, 0.058, 0.04]}>
            <sphereGeometry args={[1, 28, 20]} />
            <Enamel color={BLUSH} />
          </mesh>
          {[-0.9, -0.3, 0.3, 0.9].map((a) => (
            <mesh
              key={a}
              position={[
                Math.sin(a) * 0.088,
                Math.cos(a) * 0.088 - 0.012,
                0.028,
              ]}
              scale={[0.027, 0.032, 0.03]}
            >
              <sphereGeometry args={[1, 20, 16]} />
              <Enamel color={BLUSH} />
            </mesh>
          ))}
        </Crank>
        <CoinSlot
          at={SLOT}
          plate={<Metal color="#ffd766" metalness={0.45} />}
        />
        <Coin anim={anim} at={SLOT} />
        <Chute
          anim={anim}
          frame={<Enamel color={COLLAR} />}
          tray={<Enamel color={FUR_DARK} />}
          door="#ffe3c4"
        />
      </Bulge>
    </>
  )
}

export const CatMachine = createGashapon({
  Body: CatBody,
  tank: TANK,
  lamp: { position: [0, 0.66, 0], color: '#ffc98a' },
  voice: { turn: 'collarTurn', swirl: 'purr', gulp: 'meow' },
})
