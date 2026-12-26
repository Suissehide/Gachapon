import { RoundedBox } from '@react-three/drei'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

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
  Bulbs,
  Chute,
  Enamel,
  FACING,
  Matte,
  Metal,
  Neon,
  type Vec3,
} from './shared/parts'

// Station : la colonne étroite des galeries japonaises, vitrine carrée,
// caisson lumineux et façade à damier de couleurs franches.

const PEARL = '#f3f5fb'
const COBALT = '#2b5be0'
const NAVY = '#1c2a5e'
const SUN = '#ffc93c'

const TANK: Tank = { y: 0.47, r: 0.31, height: 0.88, square: true, count: 18 }
const GLASS = new RoundedBoxGeometry(0.62, 0.88, 0.62, 4, 0.05)
const POSTS: [number, number][] = [
  [-0.345, 0.345],
  [0.345, 0.345],
  [-0.345, -0.345],
  [0.345, -0.345],
]
const KNOB: Vec3 = [0, -0.255, 0.45]
const SLOT: Vec3 = [0.27, -0.235, 0.455]
const SIGN = [-0.3, -0.18, -0.06, 0.06, 0.18, 0.3].flatMap((x): Vec3[] => [
  [x, 1.225, 0.412],
  [x, 0.955, 0.412],
])

// L'enseigne du caisson : une capsule en deux moitiés
function Emblem() {
  return (
    <group position={[0, 1.09, 0.425]} rotation={[0, 0, -0.35]}>
      <mesh rotation={FACING}>
        <cylinderGeometry
          args={[0.085, 0.085, 0.02, 40, 1, false, 0, Math.PI]}
        />
        <Enamel color={SUN} />
      </mesh>
      <mesh rotation={FACING}>
        <cylinderGeometry
          args={[0.085, 0.085, 0.02, 40, 1, false, Math.PI, Math.PI]}
        />
        <Enamel color={COBALT} />
      </mesh>
      <mesh position={[0, 0, 0.012]} rotation={[0, 0, Math.PI / 2]}>
        <boxGeometry args={[0.18, 0.016, 0.006]} />
        <Matte color={PEARL} />
      </mesh>
    </group>
  )
}

function StationBody({ anim, lightColor }: BodyProps) {
  return (
    <>
      <GlassSkin anim={anim} geometry={GLASS} y={TANK.y} />
      {POSTS.map(([x, z]) => (
        <RoundedBox
          key={`${x}${z}`}
          args={[0.075, 1, 0.075]}
          radius={0.03}
          position={[x, 0.47, z]}
          castShadow
        >
          <Enamel color={PEARL} />
        </RoundedBox>
      ))}
      {/* Fond de vitrine : il fait ressortir les capsules */}
      <mesh position={[0, 0.47, -0.33]}>
        <boxGeometry args={[0.64, 0.92, 0.02]} />
        <Matte color="#9fc0ff" />
      </mesh>

      {/* Caisson lumineux */}
      <RoundedBox
        args={[0.82, 0.36, 0.82]}
        radius={0.06}
        smoothness={5}
        position={[0, 1.09, 0]}
        castShadow
      >
        <Enamel color={COBALT} />
      </RoundedBox>
      <RoundedBox
        args={[0.7, 0.22, 0.03]}
        radius={0.014}
        position={[0, 1.09, 0.4]}
      >
        <meshStandardMaterial
          color="#fff8e6"
          emissive={lightColor}
          emissiveIntensity={0.35}
          roughness={0.5}
        />
      </RoundedBox>
      <Emblem />
      <Bulbs points={SIGN} anim={anim} color={SUN} size={0.014} />
      <mesh position={[0, 1.285, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 0.06, 32]} />
        <Metal />
      </mesh>
      <mesh position={[0, 1.31, 0]}>
        <sphereGeometry
          args={[0.055, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]}
        />
        <Neon color={lightColor} />
      </mesh>

      <Bulge anim={anim} at={0.8} amount={0.06}>
        <RoundedBox
          args={[0.82, 0.76, 0.84]}
          radius={0.07}
          smoothness={5}
          position={[0, -0.4, 0]}
          castShadow
          receiveShadow
        >
          <Enamel color={PEARL} />
        </RoundedBox>
        <LedRing anim={anim} color={lightColor} y={0.012} radius={0.3} />
        {/* Façade en deux tons : la molette sur le bleu, la trappe en dessous */}
        <RoundedBox
          args={[0.72, 0.34, 0.05]}
          radius={0.022}
          position={[0, -0.225, 0.41]}
          receiveShadow
        >
          <Enamel color={COBALT} />
        </RoundedBox>
        <RoundedBox
          args={[0.72, 0.32, 0.05]}
          radius={0.022}
          position={[0, -0.56, 0.41]}
          receiveShadow
        >
          <Enamel color={SUN} />
        </RoundedBox>
        <RoundedBox
          args={[0.86, 0.09, 0.9]}
          radius={0.03}
          position={[0, -0.805, 0]}
          castShadow
          receiveShadow
        >
          <Enamel color={NAVY} />
        </RoundedBox>
        {/* Notice : trois lignes sur un carton */}
        <group position={[-0.265, -0.235, 0.44]}>
          <RoundedBox args={[0.13, 0.17, 0.012]} radius={0.005}>
            <Matte color="#ffffff" />
          </RoundedBox>
          {[0.045, 0.01, -0.025].map((y) => (
            <mesh key={y} position={[0, y, 0.008]}>
              <boxGeometry args={[0.085, 0.012, 0.002]} />
              <Matte color="#9aa6cf" />
            </mesh>
          ))}
        </group>
        <mesh position={KNOB} rotation={FACING} castShadow>
          <cylinderGeometry args={[0.14, 0.15, 0.03, 40]} />
          <Metal />
        </mesh>
        <Crank anim={anim} at={KNOB}>
          <mesh rotation={FACING} position={[0, 0, 0.028]} castShadow>
            <cylinderGeometry args={[0.105, 0.115, 0.04, 40]} />
            <Enamel color={PEARL} />
          </mesh>
          {/* Papillon à trois ailes */}
          {[0, 1, 2].map((i) => (
            <group key={i} rotation={[0, 0, (i * Math.PI * 2) / 3]}>
              <RoundedBox
                args={[0.05, 0.12, 0.05]}
                radius={0.022}
                position={[0, 0.055, 0.068]}
                castShadow
              >
                <Enamel color={SUN} />
              </RoundedBox>
            </group>
          ))}
        </Crank>
        <CoinSlot at={SLOT} />
        <Coin anim={anim} at={SLOT} />
        <Chute
          anim={anim}
          frame={<Metal />}
          tray={<Enamel color={NAVY} />}
          door="#cfe0ff"
        />
      </Bulge>
    </>
  )
}

export const StationMachine = createGashapon({
  Body: StationBody,
  tank: TANK,
  lamp: { position: [0, 0.85, 0.2], color: '#7fb2ff' },
  voice: { turn: 'servoTurn', swirl: 'airlock' },
})
