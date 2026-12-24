import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

import { AstralCapsuleVisual } from './AstralCapsuleVisual'
import { cardGeometry, useCardBackTexture } from './CapsuleCards'
import { type CapsuleKind, MINI_CAPSULE_RADIUS } from './capsuleConfig'
import {
  baseGeometry,
  createLidMaterial,
  createShellMaterial,
  lidGeometry,
  rimGeometry,
} from './capsuleMaterials'

// Géométries communes à toutes les mini-capsules, jamais libérées : elles
// resservent à chaque montage d'une machine.
const slice = { segments: 28 }
const BASE = baseGeometry(slice)
const LID = lidGeometry(slice)
const RIM = rimGeometry(slice)
const CARD = cardGeometry()

// Capsule des machines (globe du gashapon, bac de la pince) : la même que
// celle qui s'ouvre ensuite, en réduction. `color` ne sert qu'à la classique,
// les autres portent leur propre teinte. `glow` : capsule distribuée, qui
// respire en lumière chaude — jamais la rareté, encore inconnue ici.
export function MiniCapsule({
  kind,
  color,
  glow = false,
}: {
  kind: CapsuleKind
  color: string
  glow?: boolean
}) {
  if (kind === 'astral') {
    return <AstralCapsuleVisual glow={glow} />
  }
  return <PlasticCapsule kind={kind} color={color} glow={glow} />
}

function PlasticCapsule({
  kind,
  color,
  glow,
}: {
  kind: Exclude<CapsuleKind, 'astral'>
  color: string
  glow: boolean
}) {
  const { texture } = useCardBackTexture()
  const shell = useMemo(() => createShellMaterial(kind, color), [kind, color])
  const lid = useMemo(() => createLidMaterial(kind), [kind])
  useEffect(
    () => () => {
      shell.material.dispose()
      lid.dispose()
    },
    [shell, lid],
  )

  useFrame(({ clock }) => {
    if (glow) {
      shell.uniforms.uHeatColor.value.set('#ffd9a0')
      shell.uniforms.uHeat.value = 0.5 + Math.sin(clock.elapsedTime * 9) * 0.3
    }
  })

  return (
    <group scale={MINI_CAPSULE_RADIUS}>
      <mesh geometry={BASE} material={shell.material} castShadow />
      <mesh geometry={RIM} castShadow>
        <meshPhysicalMaterial
          color="#fff3df"
          roughness={0.35}
          clearcoat={0.8}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={LID} material={lid} renderOrder={1} />
      {/* Carte miniature à l'intérieur */}
      <mesh
        geometry={CARD}
        position={[0, 0.18, 0]}
        rotation={[0.1, 0.5, 0.18]}
        scale={1.05}
      >
        <meshStandardMaterial
          map={texture}
          emissive="#ffffff"
          emissiveMap={texture}
          emissiveIntensity={glow ? 0.5 : 0.18}
          roughness={0.6}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  )
}
