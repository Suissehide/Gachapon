import { RoundedBox } from '@react-three/drei'

import { type BodyProps, createGashapon } from './gashapon/createGashapon'
import type { Tank } from './gashapon/machineAnim'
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
  Matte,
  Metal,
  Neon,
  tubeOf,
  type Vec3,
} from './shared/parts'

// Diner : un juke-box des années 50. Cloche de verre sous une arche de
// chrome et de néons, carrosserie menthe aux flancs nervurés.

const MINT = '#8ce3d0'
const MINT_DEEP = '#2f8f86'
const CREAM = '#fff6e4'
const PINK = '#ff6fae'
const CHROME = '#eef3f6'

const TANK: Tank = { y: 0.4, r: 0.42, height: 0.7, count: 17 }

/** Profil de cloche : paroi droite, puis dôme. */
const GLASS = latheOf([
  [0.42, -0.33],
  [0.425, -0.1],
  [0.425, 0.16],
  ...Array.from({ length: 12 }, (_, i): [number, number] => {
    const a = ((i + 1) / 12) * (Math.PI / 2)
    return [Math.cos(a) * 0.425 + 0.0001, 0.16 + Math.sin(a) * 0.36]
  }),
])
const COLLAR = latheOf([
  [0.5, -0.06],
  [0.52, -0.02],
  [0.5, 0.03],
  [0.46, 0.06],
  [0.42, 0.065],
  [0, 0.05],
])

// Arche : deux montants et un demi-cercle, à une distance `r` de l'axe
const arch = (r: number, tube: number) =>
  tubeOf(
    [
      ...[-0.7, -0.4, -0.1, 0.2].map((y): Vec3 => [-r, y, 0]),
      ...Array.from({ length: 25 }, (_, i): Vec3 => {
        const a = Math.PI * (1 - i / 24)
        return [Math.cos(a) * r, 0.45 + Math.sin(a) * r, 0]
      }),
      ...[0.2, -0.1, -0.4, -0.7].map((y): Vec3 => [r, y, 0]),
    ],
    tube,
    120,
    16,
  )
const FRAME = arch(0.585, 0.075)
const NEON_OUT = arch(0.63, 0.02)
const NEON_IN = arch(0.545, 0.02)

const KNOB: Vec3 = [0, -0.255, 0.465]
const SLOT: Vec3 = [0.275, -0.235, 0.475]
const CHECKS = Array.from({ length: 11 }, (_, i) => i - 5)

function DinerBody({ anim, lightColor }: BodyProps) {
  return (
    <>
      <GlassSkin anim={anim} geometry={GLASS} y={0.4} />
      <mesh position={[0, 0.945, 0]} castShadow>
        <sphereGeometry args={[0.05, 24, 18]} />
        <Metal color={CHROME} metalness={0.7} />
      </mesh>

      {/* Arche : le chrome porte deux tubes de néon */}
      <mesh geometry={FRAME} position={[0, 0, 0.12]} castShadow>
        <Metal color={CHROME} metalness={0.7} />
      </mesh>
      <mesh geometry={NEON_OUT} position={[0, 0, 0.185]}>
        <Neon color={PINK} />
      </mesh>
      <mesh geometry={NEON_IN} position={[0, 0, 0.185]}>
        <Neon color={lightColor} />
      </mesh>
      <RoundedBox
        args={[0.2, 0.11, 0.12]}
        radius={0.04}
        smoothness={4}
        position={[0, 1.035, 0.16]}
        castShadow
      >
        <Enamel color={MINT_DEEP} />
      </RoundedBox>

      <Bulge anim={anim} at={0.4} amount={0.1}>
        <mesh geometry={COLLAR} castShadow receiveShadow>
          <Metal color={CHROME} metalness={0.7} />
        </mesh>
        <LedRing anim={anim} color={lightColor} y={-0.02} radius={0.515} />
      </Bulge>

      <Bulge anim={anim} at={0.8} amount={0.07}>
        <RoundedBox
          args={[1.04, 0.72, 0.86]}
          radius={0.16}
          smoothness={7}
          position={[0, -0.41, 0]}
          castShadow
          receiveShadow
        >
          <Enamel color={MINT} />
        </RoundedBox>
        {[-0.24, -0.34, -0.44, -0.54].map((y) => (
          <RoundedBox
            key={y}
            args={[1.075, 0.03, 0.72]}
            radius={0.014}
            position={[0, y, 0]}
          >
            <Metal color={CHROME} metalness={0.7} />
          </RoundedBox>
        ))}
        <RoundedBox
          args={[0.76, 0.62, 0.06]}
          radius={0.028}
          smoothness={4}
          position={[0, -0.38, 0.425]}
          receiveShadow
        >
          <Enamel color={CREAM} />
        </RoundedBox>
        <RoundedBox
          args={[1.2, 0.12, 0.98]}
          radius={0.05}
          smoothness={5}
          position={[0, -0.785, 0]}
          castShadow
          receiveShadow
        >
          <Metal color={CHROME} metalness={0.7} />
        </RoundedBox>
        {/* Damier du comptoir */}
        {CHECKS.map((i) => (
          <mesh key={i} position={[i * 0.1, -0.785, 0.491]}>
            <boxGeometry args={[0.1, 0.05, 0.004]} />
            <Matte color={i % 2 ? '#ffffff' : DARK} />
          </mesh>
        ))}
        {/* Haut-parleur : lamelles en éventail */}
        <group position={[-0.275, -0.235, 0.458]}>
          {[0, 1, 2, 3].map((i) => (
            <RoundedBox
              key={i}
              args={[0.014, 0.15 - Math.abs(i - 1.5) * 0.03, 0.012]}
              radius={0.005}
              position={[(i - 1.5) * 0.034, 0, 0]}
            >
              <Enamel color={MINT_DEEP} />
            </RoundedBox>
          ))}
        </group>
        <mesh position={KNOB} rotation={FACING} castShadow>
          <cylinderGeometry args={[0.15, 0.16, 0.03, 40]} />
          <Metal color={CHROME} metalness={0.7} />
        </mesh>
        {/* Volant à quatre branches */}
        <Crank anim={anim} at={KNOB}>
          <mesh position={[0, 0, 0.06]} castShadow>
            <torusGeometry args={[0.105, 0.021, 14, 40]} />
            <Enamel color={PINK} />
          </mesh>
          {[0, 1].map((i) => (
            <RoundedBox
              key={i}
              args={[0.2, 0.026, 0.026]}
              radius={0.012}
              position={[0, 0, 0.055]}
              rotation={[0, 0, (i * Math.PI) / 2]}
            >
              <Metal color={CHROME} metalness={0.7} />
            </RoundedBox>
          ))}
          <mesh position={[0, 0, 0.06]}>
            <sphereGeometry args={[0.034, 20, 16]} />
            <Enamel color={CREAM} />
          </mesh>
        </Crank>
        <CoinSlot at={SLOT} />
        <Coin anim={anim} at={SLOT} />
        <Chute
          anim={anim}
          frame={<Metal color={CHROME} metalness={0.7} />}
          tray={<Enamel color={MINT_DEEP} />}
          door="#ffd3e6"
        />
      </Bulge>
    </>
  )
}

export const DinerMachine = createGashapon({
  Body: DinerBody,
  tank: TANK,
  lamp: { position: [0, 0.7, 0.2], color: '#6ff0dc' },
  voice: { turn: 'registerTurn', swirl: 'soda' },
})
