import * as THREE from 'three'

// Briques communes aux plans lumineux de la scène.

export const planeVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

// Même chose, avec la position dans le plan en unités de scène.
export const skyVert = /* glsl */ `
  varying vec2 vP;
  void main() {
    vP = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export const noiseGlsl = /* glsl */ `
  float h2(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float n2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x),
               mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
  }
`

export const ADDITIVE = {
  transparent: true,
  depthWrite: false,
  toneMapped: false,
  blending: THREE.AdditiveBlending,
} as const

// Fond du ciel : assez grand pour un écran 21:9, placé pour que son centre
// tombe exactement derrière une capsule en lévitation (caméra à y = 0,3).
export const SKY_SIZE: [number, number] = [22, 10]
export const SKY_POSITION: [number, number, number] = [0, -0.107, -2.5]
