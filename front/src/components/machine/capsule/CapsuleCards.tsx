import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

import { useSelectedCardBackImage } from '../../../queries/useCardBacks.ts'
import type { CapsuleAnim } from './capsuleConfig'

// Cartes enfermées dans la capsule : elles flottent derrière le couvercle,
// sortent en éventail à l'ouverture, puis se rassemblent et foncent vers la
// caméra jusqu'à la taille exacte de la pile de cartes de RevealGrid, qui
// prend le relais sous le flash.

const CARD_W = 2 / 3
// Hauteur à l'écran d'une carte de la pile (`w-64 aspect-[2/3]`)
const PILE_CARD_PX = 384
const MAX_CARDS = 10
const RUSH_Z = 2.6

/** Carte de hauteur 1 aux coins arrondis, l'image couvrant toute la face. */
export function cardGeometry() {
  const w = CARD_W / 2
  const h = 0.5
  const r = 0.045
  const shape = new THREE.Shape()
  shape.moveTo(-w + r, -h)
  shape.lineTo(w - r, -h)
  shape.quadraticCurveTo(w, -h, w, -h + r)
  shape.lineTo(w, h - r)
  shape.quadraticCurveTo(w, h, w - r, h)
  shape.lineTo(-w + r, h)
  shape.quadraticCurveTo(-w, h, -w, h - r)
  shape.lineTo(-w, -h + r)
  shape.quadraticCurveTo(-w, -h, -w + r, -h)
  const geometry = new THREE.ShapeGeometry(shape, 6)
  const position = geometry.attributes.position
  const uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, position.getX(i) / CARD_W + 0.5, position.getY(i) + 0.5)
  }
  return geometry
}

const haloVert = /* glsl */ `
  varying vec2 vP;
  void main() {
    vP = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

// Halo doux, sans bord visible, autour de la carte, à la couleur du palier.
const haloFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uPower;
  varying vec2 vP;
  void main() {
    vec2 q = abs(vP) - vec2(0.1, 0.22);
    float d = length(max(q, 0.0));
    float a = exp(-d * d * 7.0) * (1.0 - smoothstep(0.35, 1.0, length(vP)));
    gl_FragColor = vec4(uColor, 1.0) * a * uPower;
  }
`

const { lerp } = THREE.MathUtils

type CardBackTexture = { texture: THREE.Texture; ready: Promise<void> }
const cardBacks = new Map<string, CardBackTexture>()

function loadCardBack(url: string): CardBackTexture {
  const known = cardBacks.get(url)
  if (known) {
    return known
  }
  let done: () => void = () => undefined
  const ready = new Promise<void>((resolve) => {
    done = resolve
  })
  const texture = new THREE.TextureLoader().load(url, done, undefined, done)
  texture.colorSpace = THREE.SRGBColorSpace
  const back = { texture, ready }
  cardBacks.set(url, back)
  return back
}

/** Dos choisi par le joueur, partagé par toutes les ouvertures : posé dès la
 *  création du matériau, il n'impose pas de recompiler le shader en cours
 *  d'animation. */
export const useCardBackTexture = () => loadCardBack(useSelectedCardBackImage())

function poseCard(
  card: THREE.Group,
  anim: CapsuleAnim,
  index: number,
  count: number,
  t: number,
  pileScale: number,
) {
  const { rise, rush, fan } = anim
  // Place dans l'éventail, de −1 à 1
  const u = count > 1 ? (index / (count - 1)) * 2 - 1 : 0
  const spread = Math.min(1, 0.3 + count * 0.07) * fan
  const out = Math.max(0, rise)
  const float = Math.sin(t * 1.8) * 0.03

  // Le paquet pivote d'un bloc : même rotation pour toutes, espacées le long
  // de leur normale, elles ne peuvent pas se traverser. L'éventail ne s'ouvre
  // qu'une fois face caméra. Un tour complet en sortant.
  const turn = (1 - Math.min(1, out)) * (Math.PI * 2 + 0.55)
  const step = Math.min(0.07, 0.4 / Math.max(1, count - 1))
  const depth = ((count - 1) / 2 - index) * lerp(step, 0.03, fan) * anim.pop
  card.position.set(
    lerp(Math.sin(turn) * depth + Math.sin(u * 0.95) * 1.05 * spread, 0, rush),
    lerp(
      lerp(anim.y + 0.05, 0.35, out) +
        float +
        (Math.cos(u * 0.95) - 1) * 0.75 * fan,
      0,
      rush,
    ),
    lerp(
      0.77 * out + Math.cos(turn) * depth,
      RUSH_Z + ((count - 1) / 2 - index) * 0.012,
      rush,
    ),
  )
  card.rotation.set(
    0,
    turn,
    lerp(lerp(0.16 * (1 - Math.min(1, out)), -u * 0.5, fan), 0, rush),
  )
  const outScale = count > 3 ? 1.15 : 1.5
  card.scale.setScalar(
    lerp(
      lerp(0.92 * anim.pop * (1 - anim.inhale * 0.25), outScale, out),
      pileScale,
      rush,
    ),
  )
}

export function CapsuleCards({
  anim,
  count,
  color,
}: {
  anim: CapsuleAnim
  count: number
  color: THREE.Color
}) {
  const shown = Math.min(MAX_CARDS, count)
  const cards = useRef<(THREE.Group | null)[]>([])
  const haloRef = useRef<THREE.Group>(null)
  const geometry = useMemo(cardGeometry, [])
  const { texture } = useCardBackTexture()
  const uniforms = useMemo(
    () => ({ uColor: { value: color }, uPower: { value: 0 } }),
    [color],
  )
  const material = useMemo(
    () => new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }),
    [texture],
  )
  const base = useMemo(() => new THREE.Color(), [])

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )

  useFrame(({ camera, size, clock }) => {
    const fov = (camera as THREE.PerspectiveCamera).fov
    const visible =
      2 *
      (camera.position.z - RUSH_Z) *
      Math.tan(THREE.MathUtils.degToRad(fov / 2))
    const pileScale = (PILE_CARD_PX / size.height) * visible
    for (let i = 0; i < shown; i++) {
      const card = cards.current[i]
      if (card) {
        card.visible = anim.pop > 0.01
        poseCard(card, anim, i, shown, clock.elapsedTime, pileScale)
        const edge = 0.05 * (1 - anim.rush)
        card.children[1].scale.set(1 + edge, 1 + edge / 1.5, 1)
      }
    }
    // Le halo suit la carte du milieu, un cran derrière la dernière
    const middle = cards.current[Math.floor(shown / 2)]
    const halo = haloRef.current
    if (halo && !middle) {
      halo.visible = false
    } else if (halo && middle) {
      halo.visible = middle.visible
      halo.position.copy(middle.position)
      halo.position.x = 0
      halo.position.z -= 0.12 + shown * 0.03 * (1 - anim.rush)
      const wide =
        1 + anim.rise * (1 - anim.rush) * Math.min(1, shown - 1) * 0.6
      halo.scale.copy(middle.scale)
      halo.scale.x *= wide
    }
    // La carte s'illumine avec la charge, puis retrouve ses couleurs en
    // arrivant : c'est elle qu'on retrouve posée après le flash.
    const lit =
      (0.25 + anim.charge * 1.1 + anim.crack * 0.8) * (1 - anim.rise * 0.8)
    material.color
      .set('#ffffff')
      .multiplyScalar(0.75 + anim.rise * 0.25)
      .add(base.copy(color).multiplyScalar(lit * 0.7))
    uniforms.uPower.value =
      (0.12 + anim.charge * 0.5 + anim.rise * 0.75) * anim.pop
  })

  return (
    <>
      {Array.from({ length: shown }, (_, i) => (
        <group
          // biome-ignore lint/suspicious/noArrayIndexKey: liste figée, l'index est la place dans l'éventail
          key={i}
          ref={(g) => {
            cards.current[i] = g
          }}
          visible={false}
        >
          <mesh geometry={geometry} material={material} />
          {/* Tranche claire : détache les cartes les unes des autres dans
              l'éventail, rentre sous la carte à l'arrivée */}
          <mesh geometry={geometry} position={[0, 0, -0.004]}>
            <meshBasicMaterial color="#fbe6c2" side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      {/* Un seul halo, derrière tout l'éventail */}
      <group ref={haloRef} visible={false}>
        <mesh>
          <planeGeometry args={[2.7, 2.7]} />
          <shaderMaterial
            vertexShader={haloVert}
            fragmentShader={haloFrag}
            uniforms={uniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>
    </>
  )
}
