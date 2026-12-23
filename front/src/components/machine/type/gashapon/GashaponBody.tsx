import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'

import { Chute, Enamel, FACING, latheOf, Metal, token } from '../shared/parts'
import { bulgeAt, GLOBE_R, GLOBE_Y, type MachineAnim } from './machineAnim'
import { Bulge, Coin, CoinSlot, Crank, GlassSkin, LedRing } from './parts'

const BODY = token('--currency-token')
const BODY_DEEP = token('--destructive')

const EMBER = token('--astral-day-ember')
const WHITE = token('--card')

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

// ── Façade : molette, fente, trappe ───────────────────────────────────────

const KNOB: [number, number, number] = [0, -0.255, 0.465]
const SLOT: [number, number, number] = [0.27, -0.235, 0.475]

function Knob({ anim }: { anim: MachineAnim }) {
  return (
    <>
      <mesh position={KNOB} rotation={FACING} castShadow>
        <cylinderGeometry args={[0.148, 0.158, 0.03, 40]} />
        <Metal />
      </mesh>
      <Crank anim={anim} at={KNOB}>
        <mesh rotation={FACING} position={[0, 0, 0.026]} castShadow>
          <cylinderGeometry args={[0.112, 0.124, 0.04, 40]} />
          <Enamel color={WHITE} />
        </mesh>
        {/* Poignée : barre arrondie, de la couleur des capsules */}
        <RoundedBox
          args={[0.21, 0.062, 0.075]}
          radius={0.028}
          smoothness={4}
          position={[0, 0, 0.075]}
          castShadow
        >
          <Enamel color={BODY_DEEP} />
        </RoundedBox>
        <mesh position={[0.075, 0, 0.114]} rotation={FACING}>
          <cylinderGeometry args={[0.014, 0.014, 0.01, 16]} />
          <Metal />
        </mesh>
      </Crank>
    </>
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

const GLASS = new THREE.SphereGeometry(GLOBE_R, 48, 40)

function Globe({ anim }: { anim: MachineAnim }) {
  const capRef = useRef<THREE.Group>(null)
  const hopperRef = useRef<THREE.Group>(null)

  useFrame(({ clock }) => {
    const b = bulgeAt(anim.gulp, 0)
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
      <GlassSkin anim={anim} geometry={GLASS} y={GLOBE_Y} />
      <group ref={hopperRef}>
        <mesh geometry={HOPPER} receiveShadow>
          <Metal />
        </mesh>
      </group>
      <group ref={capRef}>
        <mesh geometry={CAP} castShadow>
          <Enamel color={BODY} />
        </mesh>
        <mesh geometry={CAP_RING} position={[0, 0.95, 0]} rotation={FACING}>
          <Metal />
        </mesh>
        <mesh position={[0, 1.215, 0]} castShadow>
          <sphereGeometry args={[0.062, 32, 24]} />
          <Enamel color={BODY_DEEP} />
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
  return (
    <>
      <Globe anim={anim} />

      <Bulge anim={anim} at={0.4} amount={0.12}>
        <mesh geometry={COLLAR} castShadow receiveShadow>
          <Enamel color={BODY_DEEP} />
        </mesh>
        <LedRing anim={anim} color={lightColor} />
      </Bulge>

      <Bulge anim={anim} at={0.8} amount={0.07}>
        <RoundedBox
          args={[1, 0.66, 0.88]}
          radius={0.11}
          smoothness={6}
          position={[0, -0.38, 0]}
          castShadow
          receiveShadow
        >
          <Enamel color={BODY} />
        </RoundedBox>
        <RoundedBox
          args={[0.84, 0.58, 0.05]}
          radius={0.024}
          smoothness={4}
          position={[0, -0.385, 0.43]}
          receiveShadow
        >
          <Enamel color={EMBER} />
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
            <meshStandardMaterial color="#3a0d16" roughness={0.8} />
          </mesh>
        ))}
        <Vents />
        <Knob anim={anim} />
        <CoinSlot at={SLOT} />
        <Coin anim={anim} at={SLOT} />
        <Chute
          anim={anim}
          frame={<Metal />}
          tray={<Enamel color={BODY_DEEP} />}
          door="#ffd9c2"
        />
      </Bulge>
    </>
  )
}
