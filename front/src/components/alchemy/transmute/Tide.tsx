import { useFrame } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo, useRef } from 'react'
import {
  Color,
  type Group,
  type Mesh,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three'

import { getRarityTone } from '../../shared/tcg-card/config.ts'
import { circleTexture } from '../scene/glyphs.ts'
import { NOISE_GLSL } from '../scene/shaderLib.ts'
import type { TransmuteRarity } from './acts.ts'
import { sealMaterial } from './Blast.tsx'

/**
 * Le bas de l'écran vu comme le bord du chaudron. Unité : la hauteur de l'écran,
 * origine en bas au milieu. Écrit à chaque image par la scène.
 */
export type TideState = {
  time: number
  /** Hauteur du breuvage. */
  level: number
  /** Centre de la bulle, et rayon. */
  bubble: Vector3
  /** Tension de la pellicule, 0 → 1. */
  tense: number
  /** Secondes depuis l'éclatement, négatif avant. */
  pop: number
  /** Aspiration vers la bulle. */
  suck: number
  /** Teinte jetée sur la page juste avant la révélation. */
  veil: number
  /** Secousse. */
  shake: Vector2
}

export const createTide = (): TideState => ({
  time: Math.random() * 20,
  level: -0.1,
  bubble: new Vector3(0, 0, 0),
  tense: 0,
  pop: -1,
  suck: 0,
  veil: 0,
  shake: new Vector2(),
})

const SCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy * 2.0, 0.0, 1.0);
  }
`
const COMMON = /* glsl */ `
  uniform vec3 uHex, uLight, uDark, uBub;
  uniform vec2 uShake;
  uniform vec2 uSize; // screen ratio, height of one pixel
  uniform float uTime, uLevel, uTense, uPop, uSuck, uVeil;
  varying vec2 vUv;
  ${NOISE_GLSL}
  // Premultiplied "over"
  void over(inout vec4 dst, vec3 c, float a) {
    a = clamp(a, 0.0, 1.0);
    dst = vec4(clamp(c, 0.0, 1.0) * a, a) + dst * (1.0 - a);
  }
`
// Derrière les cartes : lueur du breuvage et traînées aspirées.
const BACK_FRAGMENT = /* glsl */ `
  ${COMMON}
  void main() {
    vec2 p = vec2((vUv.x - 0.5) * uSize.x, vUv.y) - uShake;
    vec4 o = vec4(0.0);
    over(o, uDark * 0.35, uVeil);
    float on = clamp(uLevel * 6.0, 0.0, 1.0);
    over(o, uHex, on * 0.42 * exp(-max(0.0, p.y - uLevel) * 5.0));
    vec2 q = p - uBub.xy;
    float r = length(q);
    float live = uPop < 0.0 ? 1.0 : 0.0;
    over(o, mix(uHex, uLight, 0.4), live * uTense * 0.5 * exp(-max(0.0, r - uBub.z) * 7.0));
    if (uSuck > 0.0) {
      float turn = abs(fract(atan(q.y, q.x) / 6.2831853 + r * 0.16) - 0.5);
      float lane = vnoise(vec2(turn * 130.0, 3.0));
      float run = fract(r * 1.3 + uTime * 1.7 + floor(turn * 130.0) * 0.37);
      float streak = pow(lane, 4.0) * smoothstep(0.0, 0.5, run) * smoothstep(1.0, 0.8, run);
      over(o, uHex, streak * uSuck * 2.4 * smoothstep(uBub.z * 0.9, uBub.z * 1.7, r));
    }
    gl_FragColor = o;
  }
`
// Devant : le breuvage, les petites bulles, la grande et sa gerbe.
const FRONT_FRAGMENT = /* glsl */ `
  ${COMMON}
  uniform float uColumn, uGold;
  float ease3(float k) { k = 1.0 - clamp(k, 0.0, 1.0); return 1.0 - k * k * k; }
  float surface(float x) {
    float h = uLevel + 0.011 * sin(x * 5.0 + uTime * 1.5) + 0.007 * sin(x * 11.0 - uTime * 2.3)
      + (vnoise(vec2(x * 5.0, uTime * 0.9)) - 0.5) * (0.018 + 0.03 * uTense);
    if (uPop < 0.0 && uBub.z > 0.001) {
      float away = abs(x - uBub.x);
      // The brew climbs the skin, then stretches into a neck when it lets go
      float dip = uBub.y - uLevel;
      float chord = sqrt(max(0.0, uBub.z * uBub.z - dip * dip));
      float touch = smoothstep(uBub.z * 1.12, uBub.z * 0.7, abs(dip));
      h += 0.045 * touch * exp(-(sqrt((away - chord) * (away - chord) + 0.0004) - 0.02) * 20.0);
      float gap = max(0.0, dip - uBub.z * 0.9);
      float w = 0.035 + uBub.z * 0.35 * exp(-gap * 9.0);
      h += gap * smoothstep(0.24, 0.05, gap) * exp(-away * away / (w * w)) * (1.0 - uColumn);
    } else if (uPop >= 0.0) {
      float away = sqrt((x - uBub.x) * (x - uBub.x) + 0.004);
      h -= 0.13 * exp(-away * away * 7.0) * uPop * 24.5 * exp(-uPop * 9.0);
      h += 0.15 * exp(-uPop * 2.6) * sin(away * 19.0 - uPop * 17.0) * exp(-abs(away - uPop * 1.3) * 3.0);
    }
    return h;
  }
  vec3 brewColor(vec2 p, float depth) {
    vec2 q = p * vec2(2.6, 5.2);
    vec2 w = vec2(fbm(q + uTime * 0.16), fbm(q + 5.2 - uTime * 0.13));
    float n = fbm(q + w * 2.2 + vec2(0.0, -uTime * 0.22));
    float vein = pow(1.0 - abs(fbm(q * 1.4 + w * 2.6) - 0.5) * 2.0, 8.0);
    vec3 c = mix(uDark, uHex, smoothstep(0.12, 0.5, n + 0.12 - depth * 0.6));
    c = mix(c, uLight, smoothstep(0.6, 0.85, n) * 0.6);
    c += uLight * vein * 0.28;
    // Molten metal: hard glints
    c += vec3(1.0, 0.93, 0.7) * uGold * smoothstep(0.62, 0.7, n) * 0.3;
    return c;
  }
  // A soap-like bubble with cartoon highlights; tear eats the skin
  void film(inout vec4 o, vec2 p, vec2 c, float r, float body, float alive) {
    vec2 q = (p - c) / r;
    float l = length(q);
    float aa = uSize.y * 1.5 / r;
    if (l > 1.0 + aa || alive <= 0.0) return;
    float z = sqrt(max(0.0, 1.0 - l * l));
    float f = 1.0 - z;
    float swirl = fbm(q * 1.7 + vec2(uTime * 0.25, -uTime * 0.4));
    vec3 hue = 0.5 + 0.5 * cos(6.2831853 * (f * 1.2 + swirl * 1.3 + vec3(0.0, 0.33, 0.67)));
    vec3 col = mix(uHex, uLight, clamp(swirl * 1.3 - 0.1 + q.y * 0.25, 0.0, 1.0));
    col = mix(col, hue, 0.22 * f * body);
    float a = 0.16 + 0.12 * swirl + 0.72 * pow(f, 1.7);
    // Brew pooling at the bottom of the skin
    float pool = smoothstep(-0.35, -1.0, q.y + (swirl - 0.5) * 0.3);
    col = mix(col, uHex, pool * 0.6);
    a += pool * 0.35;
    float line = smoothstep(0.93, 0.985, l);
    col = mix(col, uDark, line * 0.55);
    a = max(a, line * 0.9);
    // Window up left, thin crescent down right
    float arc = smoothstep(0.075, 0.03, abs(l - 0.8)) * smoothstep(0.62, 0.9, dot(q / max(l, 0.001), normalize(vec2(-0.75, 0.66))));
    float dotk = smoothstep(0.075, 0.045, length(q - vec2(-0.27, 0.77)));
    float low = smoothstep(0.05, 0.0, abs(l - 0.87)) * smoothstep(0.8, 1.0, dot(q / max(l, 0.001), normalize(vec2(0.7, -0.7)))) * 0.6;
    float shine = clamp(arc + dotk + low, 0.0, 1.0);
    col = mix(col, vec3(1.0), shine);
    a = max(a, shine * 0.95);
    over(o, col, a * smoothstep(1.0 + aa, 1.0 - aa, l) * alive);
  }
  void main() {
    vec2 p = vec2((vUv.x - 0.5) * uSize.x, vUv.y) - uShake;
    vec4 o = vec4(0.0);
    float px = uSize.y;
    float on = smoothstep(-0.02, 0.06, uLevel);
    float h = surface(p.x);

    // Small bubbles leaving the surface
    for (int i = 0; i < 12; i++) {
      float s = float(i);
      float clock = uTime * (0.28 + 0.3 * hash21(vec2(s, 1.0))) + hash21(vec2(s, 2.0));
      float k = fract(clock);
      float seed = floor(clock) + s * 17.0;
      float r = (0.008 + 0.02 * hash21(vec2(seed, 3.0))) * smoothstep(0.0, 0.25, k);
      vec2 c = vec2((hash21(vec2(seed, 4.0)) - 0.5) * uSize.x, uLevel - 0.01 + k * (0.1 + 0.34 * hash21(vec2(seed, 5.0))));
      c.x += sin(k * 9.0 + s) * 0.012;
      film(o, p, c, r * (1.0 + 0.4 * smoothstep(0.93, 1.0, k)), 0.0, on * smoothstep(1.0, 0.95, k));
    }

    if (uPop < 0.0 && uBub.z > 0.002) {
      vec2 q = p - uBub.xy;
      float a = atan(q.y, q.x);
      // Column of water carrying the bubble
      if (uColumn > 0.0) {
        float top = uBub.y - uBub.z * 0.86;
        float k = clamp((p.y - uLevel) / max(0.02, top - uLevel), 0.0, 1.0);
        float sway = sin(p.y * 13.0 - uTime * 5.0) * 0.012 * k;
        float w = (0.2 + 0.2 * pow(1.0 - k, 3.0) + 0.24 * pow(k, 5.0)) * uBub.z * uColumn
          * (1.0 + 0.1 * sin(p.y * 34.0 - uTime * 13.0));
        float x = (p.x - uBub.x - sway) / max(w, 0.001);
        if (abs(x) < 1.1 && p.y > uLevel - 0.05 && p.y < top + 0.03) {
          float twist = pow(0.5 + 0.5 * sin(asin(clamp(x, -1.0, 1.0)) * 3.0 + p.y * 38.0 - uTime * 15.0), 3.0);
          vec3 c = mix(uHex, uLight, twist * 0.8);
          c = mix(c, uDark, smoothstep(0.72, 1.0, abs(x)) * 0.5);
          c = mix(c, vec3(1.0), smoothstep(0.12, 0.05, abs(x + 0.45)) * 0.6);
          over(o, c, smoothstep(1.0, 1.0 - px * 2.0 / max(w, 0.001), abs(x)) * smoothstep(top + 0.03, top, p.y) * 0.92);
        }
        for (int i = 0; i < 6; i++) {
          float s = float(i) * 1.0472 + uTime * 1.6;
          vec2 c = uBub.xy + vec2(cos(s) * 1.3, sin(s) * 0.34 - 0.1 + 0.12 * sin(uTime * 3.0 + s)) * uBub.z;
          film(o, p, c, uBub.z * (0.1 + 0.035 * sin(float(i) * 2.4)) * uColumn, 0.0, 1.0);
        }
      }
      float shiver = 0.012 + 0.016 * uTense;
      float r = uBub.z * (1.0 + shiver * sin(a * 3.0 + uTime * 8.0) + shiver * 0.7 * sin(a * 5.0 - uTime * 11.0)
        + 0.03 * (1.0 - uTense) * cos(a * 2.0 + uTime * 4.0));
      film(o, p, uBub.xy, r, 1.0, 1.0);
    } else if (uPop >= 0.0 && uPop < 0.9) {
      vec2 q = p - uBub.xy;
      float l = length(q);
      vec2 dir = q / max(l, 0.001);
      // The skin tears open from three points
      float r = uBub.z * (1.0 + uPop * 1.6);
      vec2 u = q / r;
      float hole = min(distance(u, vec2(-0.55, 0.6)), min(distance(u, vec2(0.7, 0.1)), distance(u, vec2(-0.1, -0.8)) + 0.2));
      hole += (fbm(u * 5.0) - 0.5) * 0.35;
      float open = uPop * 15.0;
      film(o, p, uBub.xy, r, 1.0, smoothstep(open, open + 0.05, hole));
      over(o, mix(uLight, vec3(1.0), 0.5), smoothstep(0.09, 0.02, abs(hole - open)) * smoothstep(1.02, 0.96, l / r) * step(l, r));
      // A sheet of brew thrown across the whole screen, ragged fingers first
      float n = fbm(dir * 2.6 + 3.0 + uTense);
      float fine = vnoise(dir * 13.0 + 7.0);
      float front = uBub.z * 0.7 + ease3(uPop / 0.34) * 1.75 * (0.35 + 0.85 * n + 0.3 * fine * fine);
      float back = uBub.z * 0.3 + pow(uPop / 0.34, 1.4) * 1.25 * (0.6 + 0.6 * vnoise(dir * 5.0 + 1.0));
      float sheet = smoothstep(front, front - px * 3.0, l) * smoothstep(back, back + px * 3.0, l);
      float rim = max(smoothstep(0.03, 0.0, front - l), smoothstep(0.022, 0.0, l - back));
      vec3 c = brewColor(q * 0.8 + 2.0, 0.0);
      c = mix(c, uLight, rim * 0.75);
      c += vec3(1.0) * smoothstep(0.68, 0.74, fbm(q * 7.0 - dir * uPop * 4.0)) * 0.5;
      over(o, c, sheet * smoothstep(0.62, 0.36, uPop) * 0.96);
    }

    // The brew itself, over everything that has not left it yet
    float depth = h - p.y;
    if (depth > -0.03 && uLevel > -0.09) {
      vec3 c = brewColor(p, max(depth, 0.0));
      // Thick glossy lip, foam, dark outline
      float lip = smoothstep(0.045, 0.012, depth);
      c = mix(c, uLight, lip * 0.75);
      float foam = smoothstep(0.035, 0.0, depth - 0.02 * vnoise(vec2(p.x * 26.0 + uTime * 0.5, uTime * 0.7)));
      c = mix(c, mix(uLight, vec3(1.0), 0.65), foam * 0.7);
      c = mix(c, vec3(1.0), smoothstep(0.006, 0.0, abs(depth - 0.03 - 0.012 * sin(p.x * 9.0 + uTime))) * smoothstep(0.45, 0.7, vnoise(vec2(p.x * 7.0 - uTime * 0.4, 1.0))) * 0.8);
      over(o, c, smoothstep(-px, px, depth) * 0.97);
      for (int i = 0; i < 10; i++) {
        float s = float(i) + 40.0;
        float clock = uTime * (0.35 + 0.3 * hash21(vec2(s, 1.0))) + hash21(vec2(s, 2.0));
        float k = fract(clock);
        float seed = floor(clock) + s * 7.0;
        vec2 b = vec2((hash21(vec2(seed, 4.0)) - 0.5) * uSize.x, mix(-0.03, uLevel - 0.012, k));
        film(o, p, b, 0.006 + 0.016 * hash21(vec2(seed, 3.0)), 0.0, 0.8 * smoothstep(0.0, 0.01, depth) * smoothstep(1.0, 0.9, k));
      }
    }
    gl_FragColor = o;
  }
`

/** Inclinaisons des couronnes de runes autour de la bulle. */
const CROWNS: Partial<Record<TransmuteRarity, number[][]>> = {
  EPIC: [[0, 0, 3.1]],
  LEGENDARY: [
    [0, 0, 2.55],
    [1.15, 0.45, 2.9],
    [1.15, -0.45, 2.9],
  ],
}

/** Breuvage plein écran et bulle. `bubbleRef` : repère posé sur la bulle. */
export function Tide({
  tide,
  rarity,
  bubbleRef,
}: {
  tide: TideState
  rarity: TransmuteRarity
  bubbleRef: RefObject<Group | null>
}) {
  const crowns = CROWNS[rarity]
  const rings = useRef<(Mesh | null)[]>([])
  const fx = useMemo(() => {
    const tone = getRarityTone(rarity)
    // Couleurs déjà en sRGB : ces plans mélangent directement à l'écran
    const raw = (hex: string) => new Color(hex).convertLinearToSRGB()
    const uniforms = {
      uHex: { value: raw(tone.hex) },
      uLight: { value: raw(tone.light) },
      uDark: { value: raw(tone.dark) },
      uBub: { value: tide.bubble },
      uShake: { value: tide.shake },
      uSize: { value: new Vector2(1, 0.001) },
      uTime: { value: 0 },
      uLevel: { value: 0 },
      uTense: { value: 0 },
      uPop: { value: -1 },
      uSuck: { value: 0 },
      uVeil: { value: 0 },
      uColumn: { value: 0 },
      uGold: { value: rarity === 'LEGENDARY' ? 1 : 0 },
    }
    const plane = (fragmentShader: string) =>
      new ShaderMaterial({
        vertexShader: SCREEN_VERTEX,
        fragmentShader,
        uniforms,
        transparent: true,
        premultipliedAlpha: true,
        depthTest: false,
        depthWrite: false,
      })
    const map = circleTexture(0, 18)
    return {
      uniforms,
      back: plane(BACK_FRAGMENT),
      front: plane(FRONT_FRAGMENT),
      map,
      seals: (crowns ?? []).map(() => sealMaterial(rarity, map)),
    }
  }, [rarity, tide, crowns])
  useEffect(
    () => () => {
      for (const it of [fx.back, fx.front, fx.map, ...fx.seals]) {
        it.dispose()
      }
    },
    [fx],
  )

  useFrame(({ size }) => {
    const u = fx.uniforms
    u.uSize.value.set(size.width / size.height, 1 / size.height)
    u.uTime.value = tide.time
    u.uLevel.value = tide.level
    u.uTense.value = tide.tense
    u.uPop.value = tide.pop
    u.uSuck.value = tide.suck
    u.uVeil.value = tide.veil
    u.uColumn.value = rarity === 'RARE' ? Math.min(1, tide.tense * 2.5) : 0
    for (const [i, m] of fx.seals.entries()) {
      m.uniforms.uPower.value = tide.pop < 0 ? tide.tense * 1.7 : 0
      const mesh = rings.current[i]
      if (mesh) {
        mesh.rotation.z = tide.time * (i % 2 ? -0.8 : 0.6)
      }
    }
  })

  return (
    <>
      <mesh material={fx.back} frustumCulled={false} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <mesh material={fx.front} frustumCulled={false} renderOrder={10.5}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <group ref={bubbleRef}>
        {(crowns ?? []).map(([x, y, wide], i) => (
          <mesh
            key={`${x}${y}`}
            ref={(m) => {
              rings.current[i] = m
            }}
            rotation={[x, y, 0]}
            scale={wide}
            material={fx.seals[i]}
            renderOrder={10.8}
          >
            <planeGeometry args={[1, 1]} />
          </mesh>
        ))}
      </group>
    </>
  )
}
