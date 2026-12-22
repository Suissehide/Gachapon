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

// Coque de la capsule d'ouverture. Chaque moitié est découpée en secteurs
// (un seul pour la plupart) et chaque type a sa façon de s'ouvrir.

type Half = 'lid' | 'base'

type Piece = {
  id: string
  half: Half
  // Direction du secteur autour de l'axe vertical
  angle: number
  // Grain propre au morceau (−1..1), pour qu'ils ne volent pas à l'unisson
  jitter: number
  geometry: THREE.BufferGeometry
  rim: THREE.BufferGeometry | null
}

const SECTORS: Record<CapsuleKind, Record<Half, number>> = {
  classic: { lid: 1, base: 1 },
  fire: { lid: 1, base: 1 },
  water: { lid: 1, base: 1 },
  nature: { lid: 6, base: 1 },
  earth: { lid: 6, base: 6 },
  astral: { lid: 1, base: 1 },
  comet: { lid: 5, base: 5 },
}

function buildPieces(kind: CapsuleKind): Piece[] {
  return (['lid', 'base'] as const).flatMap((half) => {
    const count = SECTORS[kind][half]
    const length = (Math.PI * 2) / count
    return Array.from({ length: count }, (_, i) => {
      const slice = {
        segments: Math.ceil(64 / count),
        start: i * length,
        length,
      }
      return {
        id: `${half}-${i}`,
        half,
        angle: (i + 0.5) * length,
        jitter: Math.sin((i + 1) * 12.9 + (half === 'lid' ? 0 : 4.1)),
        geometry: half === 'lid' ? lidGeometry(slice) : baseGeometry(slice),
        rim: half === 'base' && kind !== 'astral' ? rimGeometry(slice) : null,
      }
    })
  })
}

const AXIS = new THREE.Vector3()
const PIVOT = new THREE.Vector3()

// Tourne le morceau autour d'un axe passant par sa charnière, au joint.
function hinge(group: THREE.Group, angle: number, open: number) {
  AXIS.set(Math.cos(angle), 0, -Math.sin(angle))
  PIVOT.set(Math.sin(angle), 0, Math.cos(angle))
  group.quaternion.setFromAxisAngle(AXIS, open)
  group.position.copy(PIVOT)
  group.position.sub(PIVOT.applyQuaternion(group.quaternion))
}

type Opening = (
  group: THREE.Group,
  piece: Piece,
  split: number,
  t: number,
) => void

const OPENINGS: Record<CapsuleKind, Opening> = {
  // Le couvercle saute comme un bouchon et part en vrille, le bas retombe.
  classic: (g, { half }, s) => {
    if (half === 'lid') {
      g.position.set(s * 1.5, s * 3.1 - s * s * 0.7, -s * 0.5)
      g.rotation.set(-s * 1.6, s * 5, -s * 2.4)
    } else {
      g.position.y = -s * s * 1.7
      g.rotation.z = Math.sin(s * 9) * 0.12 * (1 - s)
    }
  },
  // Soufflé par la colonne de flammes.
  fire: (g, { half }, s) => {
    if (half === 'lid') {
      g.position.y = s * 5.2
      g.rotation.set(s * 0.5, s * 11, s * 0.35)
    } else {
      g.position.y = -s * s * 1.2
    }
  },
  // Porté par le geyser : il tangue dessus comme une barque.
  water: (g, { half }, s, t) => {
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
  // Le couvercle éclôt : six pétales basculent sur le joint.
  nature: (g, piece, s) => {
    if (piece.half === 'lid') {
      const late = THREE.MathUtils.clamp(
        s * 1.25 - 0.12 * (piece.jitter + 1),
        0,
        1,
      )
      hinge(g, piece.angle, late * 1.95)
    }
  },
  // La coque vole en éclats, lourds, qui retombent.
  earth: (g, { half, angle, jitter }, s) => {
    const reach = s * (2.6 + jitter * 0.8)
    const up = half === 'lid' ? 2.1 : -0.3
    g.position.set(
      Math.sin(angle) * reach,
      s * (up + jitter * 0.7) - s * s * 1.9,
      Math.cos(angle) * reach * 0.7,
    )
    g.rotation.set(s * 3 * jitter, s * 1.5, s * 3.4 * (jitter > 0 ? 1 : -1))
  },
  // Éclipse : les deux ciels glissent en sens contraire autour des cartes.
  astral: (g, { half }, s) => {
    const side = half === 'lid' ? 1 : -1
    const a = s * 1.25
    g.position.set(
      Math.sin(a) * s * 1.9 * side,
      Math.cos(a) * s * 2.2 * side,
      0,
    )
    g.rotation.set(0, s * 2 * side, -a * side)
  },
  // Les quartiers s'écartent en spirale, comme une étoile qui se déplie.
  comet: (g, { half, angle }, s) => {
    const a = angle + s * 1.9
    const reach = s * 2.2
    const up = half === 'lid' ? 0.9 : -0.9
    g.position.set(Math.sin(a) * reach, s * up, Math.cos(a) * reach * 0.6)
    g.rotation.y = s * 1.9
    g.scale.setScalar(1 - s * 0.55)
  },
}

// Avant l'ouverture : la lumière pousse, les morceaux se décollent à peine et
// tremblent. Un couvercle entier se dévisse, des secteurs s'écartent.
function poseCrack(group: THREE.Group, piece: Piece, crack: number, t: number) {
  const strain = crack * (1 + Math.sin(t * 47 + piece.jitter * 9) * 0.18)
  if (piece.half === 'lid') {
    group.position.y += strain * 0.1
    group.rotation.y += crack * 0.7
  }
}

function poseSectorCrack(
  group: THREE.Group,
  piece: Piece,
  crack: number,
  t: number,
) {
  const strain = crack * (1 + Math.sin(t * 47 + piece.jitter * 9) * 0.2)
  group.position.x += Math.sin(piece.angle) * strain * 0.05
  group.position.z += Math.cos(piece.angle) * strain * 0.05
  group.position.y += strain * (piece.half === 'lid' ? 0.05 : -0.03)
}

function posePiece(
  group: THREE.Group,
  piece: Piece,
  kind: CapsuleKind,
  anim: CapsuleAnim,
  t: number,
) {
  group.visible = anim.split < 0.95
  group.position.set(0, 0, 0)
  group.rotation.set(0, 0, 0)
  group.scale.setScalar(1)
  if (anim.split > 0) {
    OPENINGS[kind](group, piece, anim.split, t)
  }
  const crack = anim.crack * (1 - anim.split)
  if (crack > 0) {
    const pose = SECTORS[kind].lid > 1 ? poseSectorCrack : poseCrack
    pose(group, piece, crack, t)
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

// Lumière du palier dans la coque, puis effacement en fin d'ouverture.
function shadeMaterials(
  m: Materials,
  anim: CapsuleAnim,
  color: THREE.Color,
  lidOpacity: number,
  t: number,
) {
  const fade = 1 - THREE.MathUtils.smoothstep(anim.split, 0.55, 0.95)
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
    m.lid.opacity = lidOpacity * fade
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
  const lidOpacity = kind === 'nature' ? 0.55 : 0.3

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
      posePiece(group, piece, kind, anim, t)
    }
    shadeMaterials(materials, anim, color, lidOpacity, t)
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
          key={piece.id}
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
