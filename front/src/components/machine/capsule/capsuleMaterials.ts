import * as THREE from 'three'

import { type CapsuleKind, capsuleTint } from './capsuleConfig'
import shellGlsl from './shaders/shell.glsl'

// Rouge de la machine : la capsule classique sort de là, et aucune rareté
// n'utilise cette teinte — elle n'annonce donc rien.
export const CLASSIC_SHELL_COLOR = '#e23b42'

const KIND_INDEX: Record<Exclude<CapsuleKind, 'astral'>, number> = {
  classic: 0,
  fire: 1,
  water: 2,
  nature: 3,
  earth: 4,
  comet: 5,
}

export type ShellUniforms = {
  uTint: { value: THREE.Color }
  // Lumière du palier qui embrase le motif pendant la charge
  uHeatColor: { value: THREE.Color }
  uHeat: { value: number }
  uPatternTime: { value: number }
}

export type ShellMaterial = {
  material: THREE.MeshPhysicalMaterial
  uniforms: ShellUniforms
}

// Plastique laqué décoré du motif de la capsule (voir shaders/shell.glsl).
export function createShellMaterial(
  kind: Exclude<CapsuleKind, 'astral'>,
  color?: string,
): ShellMaterial {
  const index = KIND_INDEX[kind]
  const uniforms: ShellUniforms = {
    uTint: {
      value: new THREE.Color(capsuleTint(kind) ?? color ?? CLASSIC_SHELL_COLOR),
    },
    uHeatColor: { value: new THREE.Color('#ffffff') },
    uHeat: { value: 0 },
    uPatternTime: { value: 0 },
  }
  const stone = kind === 'earth'
  const material = new THREE.MeshPhysicalMaterial({
    roughness: stone ? 0.62 : 0.3,
    metalness: 0,
    clearcoat: stone ? 0.25 : 1,
    clearcoatRoughness: 0.12,
    side: THREE.DoubleSide,
  })
  material.customProgramCacheKey = () => `capsule-shell-${index}`
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader =
      `varying vec3 vShell;\n${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvShell = position;',
      )
    shader.fragmentShader =
      `#define KIND ${index}\n${shellGlsl}\n${shader.fragmentShader}`
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        vec4 shell = shellPattern(normalize(vShell));
        diffuseColor.rgb = shell.rgb;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
        totalEmissiveRadiance +=
          uHeatColor * uHeat * (shell.a * 1.8 + 0.12);`,
        )
  }
  return { material, uniforms }
}

// Couvercle transparent, à peine teinté par la capsule.
export function createLidMaterial(
  kind: CapsuleKind,
): THREE.MeshPhysicalMaterial {
  const color = new THREE.Color('#e4f3ff')
  const tint = capsuleTint(kind)
  if (tint) {
    color.lerp(new THREE.Color(tint), 0.35)
  }
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.06,
    metalness: 0,
    transparent: true,
    opacity: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
}

// ── Géométries (sphère unité, mises à l'échelle par l'appelant) ────────────

const LID_R = 0.985

function lathe(
  points: [number, number][],
  segments: number,
  phiStart: number,
  phiLength: number,
) {
  return new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y)),
    segments,
    phiStart,
    phiLength,
  )
}

function arc(r: number, from: number, to: number, steps: number) {
  return Array.from({ length: steps + 1 }, (_, i): [number, number] => {
    const a = from + ((to - from) * i) / steps
    return [Math.cos(a) * r, Math.sin(a) * r]
  })
}

export type ShellSlice = { segments: number; start?: number; length?: number }

// Coque basse : paroi épaisse, extérieur puis lèvre puis intérieur.
export function baseGeometry({
  segments,
  start = 0,
  length = Math.PI * 2,
}: ShellSlice) {
  const steps = Math.max(8, Math.round(segments / 3))
  return lathe(
    [...arc(1, -Math.PI / 2, 0, steps), ...arc(0.93, 0, -Math.PI / 2, steps)],
    segments,
    start,
    length,
  )
}

export function lidGeometry({
  segments,
  start = 0,
  length = Math.PI * 2,
}: ShellSlice) {
  return lathe(
    arc(LID_R, 0, Math.PI / 2, Math.max(8, Math.round(segments / 3))),
    segments,
    start,
    length,
  )
}

// Bague du joint : bourrelet arrondi, solidaire de la coque basse.
export function rimGeometry({
  segments,
  start = 0,
  length = Math.PI * 2,
}: ShellSlice) {
  return lathe(
    [
      [0.98, -0.1],
      [1.02, -0.098],
      [1.05, -0.07],
      [1.055, -0.01],
      [1.045, 0.035],
      [1.015, 0.055],
      [0.96, 0.05],
      [0.93, 0],
    ],
    segments,
    start,
    length,
  )
}

// Étoile à cinq branches extrudée, rayon 1 (fleuron, badge, débris).
export function starGeometry(depth = 0.3, inner = 0.5) {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 1 : inner
    const a = Math.PI / 2 + (i * Math.PI) / 5
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) {
      shape.moveTo(x, y)
    } else {
      shape.lineTo(x, y)
    }
  }
  shape.closePath()
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.1,
    bevelSegments: 3,
  })
  geometry.translate(0, 0, -depth / 2)
  return geometry
}
