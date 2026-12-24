import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

import {
  AstralBand,
  type AstralMaterial,
  createAstralMaterial,
} from './AstralCapsuleVisual'
import type { CapsuleAnim, CapsuleKind } from './capsuleConfig'
import {
  baseGeometry,
  createLidMaterial,
  createShellMaterial,
  lidGeometry,
  rimGeometry,
  type ShellMaterial,
} from './capsuleMaterials'

// Coque de la capsule d'ouverture : deux moitiés entières qui s'ouvrent,
// chaque type à sa façon. Jamais de casse.

type Half = 'lid' | 'base'

type Piece = {
  half: Half
  geometry: THREE.BufferGeometry
  rim: THREE.BufferGeometry | null
}

function buildPieces(kind: CapsuleKind): Piece[] {
  const slice = { segments: 64 }
  return [
    { half: 'lid', geometry: lidGeometry(slice), rim: null },
    {
      half: 'base',
      geometry: baseGeometry(slice),
      rim: kind === 'astral' ? null : rimGeometry(slice),
    },
  ]
}

const AXIS = new THREE.Vector3()
const PIVOT = new THREE.Vector3()
const { smoothstep } = THREE.MathUtils

// Fait basculer la moitié sur une charnière au joint, du côté `angle`.
function hinge(group: THREE.Group, angle: number, open: number) {
  AXIS.set(Math.cos(angle), 0, -Math.sin(angle))
  PIVOT.set(Math.sin(angle), 0, Math.cos(angle))
  group.quaternion.setFromAxisAngle(AXIS, open)
  group.position.copy(PIVOT)
  group.position.sub(PIVOT.applyQuaternion(group.quaternion))
}

type Opening = (
  group: THREE.Group,
  half: Half,
  split: number,
  t: number,
) => void

const OPENINGS: Record<CapsuleKind, Opening> = {
  // Le couvercle saute comme un bouchon et part en vrille, le bas retombe.
  classic: (g, half, s) => {
    if (half === 'lid') {
      g.position.set(s * 1.5, s * 3.1 - s * s * 0.7, -s * 0.5)
      g.rotation.set(-s * 1.6, s * 5, -s * 2.4)
    } else {
      g.position.y = -s * s * 1.7
      g.rotation.z = Math.sin(s * 9) * 0.12 * (1 - s)
    }
  },
  // Soufflé par la colonne de flammes.
  fire: (g, half, s) => {
    if (half === 'lid') {
      g.position.y = s * 5.2
      g.rotation.set(s * 0.5, s * 11, s * 0.35)
    } else {
      g.position.y = -s * s * 1.2
    }
  },
  // Porté par le geyser : il tangue dessus comme une barque.
  water: (g, half, s, t) => {
    if (half === 'lid') {
      g.position.set(Math.sin(t * 5) * 0.16 * s, Math.sin(s * 1.9) * 2.3, 0)
      g.rotation.set(
        Math.sin(t * 6.3) * 0.3 * s,
        s * 2,
        Math.cos(t * 5) * 0.35 * s,
      )
    } else {
      g.position.y = -s * s * 1.4
      g.rotation.z = Math.sin(t * 5) * 0.08 * s
    }
  },
  // Le couvercle bascule en arrière comme un bouton de fleur, avec un petit
  // dépassement ; le bas reste posé, en corolle.
  nature: (g, half, s) => {
    if (half === 'lid') {
      hinge(g, Math.PI, (s + Math.sin(s * Math.PI) * 0.18) * 2.1)
    } else {
      g.position.y = -s * s * 0.5
    }
  },
  // Une dalle : le couvercle se soulève à peine, coulisse de côté, bascule
  // et tombe de tout son poids.
  earth: (g, half, s) => {
    if (half === 'lid') {
      const slide = smoothstep(s, 0.1, 1)
      const fall = Math.max(0, s - 0.45)
      g.position.set(
        slide * 2.5,
        Math.min(s * 2.2, 0.3) - fall * fall * 7,
        -slide * 0.4,
      )
      g.rotation.z = -smoothstep(s, 0.35, 1) * 1.5
    } else {
      g.position.y = -s * s * 1.1
    }
  },
  // Lever de jour, coucher de nuit : les deux ciels s'écartent à la
  // verticale en tournant à l'opposé, bouches face à face.
  astral: (g, half, s) => {
    const side = half === 'lid' ? 1 : -1
    g.position.y = side * s * (1.2 + s * 0.9)
    g.rotation.y = side * s * 2.6
  },
  // Elle se couche d'un quart de tour, puis s'ouvre comme deux portes.
  comet: (g, half, s) => {
    const side = half === 'lid' ? 1 : -1
    const slide = smoothstep(s, 0.12, 1) * 2.3
    const roll = -smoothstep(s, 0, 0.55) * (Math.PI / 2)
    g.position.set(
      -Math.sin(roll) * slide * side,
      Math.cos(roll) * slide * side,
      0,
    )
    g.rotation.set(0, 0, roll)
  },
}

// Avant l'ouverture : la lumière pousse, le couvercle se dévisse et tremble.
function posePiece(
  group: THREE.Group,
  half: Half,
  kind: CapsuleKind,
  anim: CapsuleAnim,
  t: number,
) {
  group.visible = anim.split < 0.95
  group.position.set(0, 0, 0)
  group.rotation.set(0, 0, 0)
  if (anim.split > 0) {
    OPENINGS[kind](group, half, anim.split, t)
  }
  const crack = anim.crack * (1 - anim.split)
  if (crack > 0 && half === 'lid') {
    group.position.y += crack * (1 + Math.sin(t * 47) * 0.18) * 0.1
    // Ces couvercles-là tournent sur leur charnière ou leur glissière : un
    // vissage par-dessus les décalerait.
    if (kind !== 'nature' && kind !== 'comet') {
      group.rotation.y += crack * 0.7
    }
  }
}

type Materials = {
  shell: ShellMaterial | null
  astral: AstralMaterial | null
  lid: THREE.MeshPhysicalMaterial | null
  rim: THREE.MeshPhysicalMaterial
}

function createMaterials(kind: CapsuleKind): Materials {
  const rim = new THREE.MeshPhysicalMaterial({
    color: '#fff1da',
    roughness: 0.3,
    clearcoat: 1,
    side: THREE.DoubleSide,
  })
  if (kind === 'astral') {
    return { shell: null, astral: createAstralMaterial(), lid: null, rim }
  }
  return {
    shell: createShellMaterial(kind),
    astral: null,
    lid: createLidMaterial(kind),
    rim,
  }
}

function disposeMaterials(m: Materials) {
  m.shell?.material.dispose()
  m.astral?.dispose()
  m.lid?.dispose()
  m.rim.dispose()
}

function setFade(material: THREE.Material, fade: number) {
  // Changer `transparent` ne recompile rien, il change juste la passe
  material.transparent = fade < 1
  material.opacity = fade
}

const LID_OPACITY = 0.3

// Lumière du palier dans la coque, puis effacement en fin d'ouverture.
function shadeMaterials(
  m: Materials,
  anim: CapsuleAnim,
  color: THREE.Color,
  t: number,
) {
  const fade = 1 - smoothstep(anim.split, 0.55, 0.95)
  const heat =
    (anim.charge * 0.55 + anim.sting * 0.6 + anim.crack * 0.35) *
    (1 - anim.inhale * 0.6)
  setFade(m.rim, fade)
  if (m.shell) {
    m.shell.uniforms.uHeat.value = heat
    m.shell.uniforms.uHeatColor.value.copy(color)
    m.shell.uniforms.uPatternTime.value = t
    setFade(m.shell.material, fade)
  }
  if (m.lid) {
    m.lid.opacity = LID_OPACITY * fade
    m.lid.emissive.copy(color)
    m.lid.emissiveIntensity = heat * 0.55
  }
  if (m.astral) {
    const u = m.astral.uniforms
    u.uTime.value = t
    u.uGlow.value.copy(color).multiplyScalar(heat * 0.4)
    u.uOpacity.value = fade
    m.astral.transparent = fade < 1
  }
}

export function CapsuleShell({
  anim,
  kind,
  color,
  reduced,
}: {
  anim: CapsuleAnim
  kind: CapsuleKind
  // Couleur vivante de la scène (palier teasé)
  color: THREE.Color
  reduced: boolean
}) {
  const pieces = useMemo(() => buildPieces(kind), [kind])
  const materials = useMemo(() => createMaterials(kind), [kind])
  const groups = useRef<(THREE.Group | null)[]>([])
  const bandRef = useRef<THREE.Group>(null)

  useEffect(
    () => () => {
      for (const p of pieces) {
        p.geometry.dispose()
        p.rim?.dispose()
      }
    },
    [pieces],
  )
  useEffect(() => () => disposeMaterials(materials), [materials])

  useFrame(({ clock }) => {
    const t = reduced ? 0 : clock.elapsedTime
    for (const [i, piece] of pieces.entries()) {
      const group = groups.current[i]
      if (!group) {
        continue
      }
      posePiece(group, piece.half, kind, anim, t)
    }
    shadeMaterials(materials, anim, color, t)
    if (bandRef.current) {
      bandRef.current.visible = anim.split < 0.6
    }
  })

  const shell = materials.shell?.material ?? materials.astral
  const lid = materials.lid ?? materials.astral

  return (
    <>
      {pieces.map((piece, i) => (
        <group
          key={piece.half}
          ref={(g) => {
            groups.current[i] = g
          }}
        >
          <mesh
            geometry={piece.geometry}
            material={(piece.half === 'lid' ? lid : shell) ?? undefined}
            renderOrder={piece.half === 'lid' && materials.lid ? 2 : 0}
          />
          {piece.rim && <mesh geometry={piece.rim} material={materials.rim} />}
          {piece.half === 'base' && materials.astral && (
            <group ref={bandRef}>
              <AstralBand radius={1} segments={64} />
            </group>
          )}
        </group>
      ))}
    </>
  )
}
