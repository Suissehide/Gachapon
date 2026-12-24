import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

import { astralPalette, type CapsuleAnim } from './capsuleConfig'
import {
  ADDITIVE,
  noiseGlsl,
  SKY_POSITION,
  SKY_SIZE,
  skyVert,
} from './skyShaders'

// Rayon des astres : vu de la caméra, exactement celui de la capsule.
const RADIUS = 1.21
// Et le déplacement qui, à cette distance, suit celui de la capsule
const PARALLAX = 1.36

const eclipseFrag = /* glsl */ `
  uniform vec3 uGold;
  uniform vec3 uDay;
  uniform vec3 uPink;
  uniform vec3 uViolet;
  uniform float uTime;
  uniform float uSky;
  uniform float uFlash;
  uniform float uPower;
  uniform float uOpen;
  varying vec2 vP;
  ${noiseGlsl}
  const float R = ${RADIUS.toFixed(2)};

  void main() {
    float away = 1.0 - uSky;
    float arc = sin(uSky * 3.14159);
    vec2 sun = vec2(-7.0, -1.4) * away + vec2(0.0, 1.5 * arc);
    vec2 moon = vec2(7.0, 1.4) * away - vec2(0.0, 0.9 * arc);
    float gap = length(sun - moon);
    float total = smoothstep(0.7, 0.0, gap);
    float fadeIn = smoothstep(0.0, 0.12, uSky);

    float rs = length(vP - sun);
    vec2 m = vP - moon;
    float rm = length(m);
    vec2 dir = m / max(rm, 0.001);
    float covered = smoothstep(R + 0.015, R - 0.015, rm);

    float boil = n2((vP - sun) * 3.2 + uTime * 0.5) * 0.6
               + n2((vP - sun) * 7.0 - uTime * 0.7) * 0.4;
    vec3 fire = mix(uGold * vec3(1.0, 0.62, 0.3), vec3(1.0, 0.93, 0.74),
                    clamp(1.15 - rs / R * 0.8 + (boil - 0.5) * 0.7, 0.0, 1.0));
    float disc = smoothstep(R, R - 0.04, rs) * (1.0 - total);
    float halo = exp(-max(rs - R, 0.0) * 1.9) * 0.55 * (1.0 - total);
    vec3 col = (fire * disc * 1.5 + uGold * halo) * (1.0 - covered) * fadeIn;

    vec2 toSun = (sun - moon) / max(gap, 0.001);
    float limb = exp(-abs(rm - R) * 26.0);
    float lit = 0.25 + 0.75 * smoothstep(-0.2, 1.0, dot(dir, toSun));
    col += mix(uViolet, uPink, lit) * limb * lit * 0.9 * fadeIn * (1.0 - total);
    float seas = n2(m * 2.3 + 11.0) * 0.6 + n2(m * 5.0) * 0.4;
    col += uViolet * covered * (0.05 + 0.13 * seas) * fadeIn * (1.0 - total);

    float reach = max(rm - R, 0.0);
    float flow = n2(dir * 3.0 + vec2(uTime * 0.16, -uTime * 0.11));
    float fine = n2(dir * 11.0 + vec2(-uTime * 0.2, reach * 0.6));
    float strand = 0.35 + 1.3 * flow * flow + 0.5 * fine * fine;
    float corona = exp(-reach * 2.6 / (strand * (0.7 + uPower * 0.8)));
    corona += exp(-reach * 16.0) * 0.8;
    corona *= (1.0 - covered) * total * uPower;
    vec3 half0 = mix(mix(uViolet, uPink, 0.45), mix(uGold, uDay, 0.18),
                     smoothstep(-0.45, 0.45, dir.y));
    col += mix(half0, vec3(1.0), exp(-reach * 9.0) * 0.75) * corona * 1.5;

    float diamond = smoothstep(0.75, 0.2, gap) * smoothstep(0.0, 0.14, gap);
    vec2 d = m + toSun * -R;
    float spark = exp(-length(d) * 5.0)
      + exp(-abs(d.x) * 26.0) * exp(-abs(d.y) * 1.3)
      + exp(-abs(d.y) * 26.0) * exp(-abs(d.x) * 0.9);
    col += vec3(1.0, 0.95, 0.84) * spark * diamond * 1.6;

    float bloom = exp(-rm * 0.75) * uFlash * uFlash;
    float front0 = (rm - R - (1.0 - uFlash) * 6.0) * 2.4;
    float front = exp(-front0 * front0) * uFlash * step(0.001, uFlash);
    col += mix(half0, vec3(1.0), 0.5) * (bloom * 1.6 + front * 0.5);

    float wide0 = (rm - R - uOpen * 7.0) * (2.6 - uOpen * 1.4);
    float wave = exp(-wide0 * wide0) * (1.0 - uOpen) * step(0.001, uOpen);
    col += half0 * wave * (0.6 + 0.9 * fine);

    gl_FragColor = vec4(col, 1.0);
  }
`

/**
 * L'arrivée de la capsule astrale : le soleil et la lune traversent le ciel
 * l'un vers l'autre (`anim.sky`), un dernier éclat perce au bord de la lune,
 * et la couronne s'embrase, dorée en haut, violette en bas. La capsule naît
 * dans le disque noir. L'éclipse reste ensuite derrière elle, s'attise avec
 * la charge et souffle au loin à l'ouverture.
 */
export function Eclipse({ anim }: { anim: CapsuleAnim }) {
  const ref = useRef<THREE.Mesh>(null)
  const uniforms = useMemo(() => {
    const p = astralPalette()
    return {
      uGold: { value: new THREE.Color('#ffa726') },
      uDay: { value: new THREE.Color(p.daySky) },
      uPink: { value: new THREE.Color(p.nightPink) },
      uViolet: { value: new THREE.Color(p.nightViolet) },
      uTime: { value: 0 },
      uSky: { value: 0 },
      uFlash: { value: 0 },
      uPower: { value: 0 },
      uOpen: { value: 0 },
    }
  }, [])

  useFrame(({ clock }) => {
    // L'astre reste pile derrière la capsule quand elle descend et rebondit
    if (ref.current) {
      ref.current.position.y = SKY_POSITION[1] + anim.y * PARALLAX
    }
    uniforms.uTime.value = clock.elapsedTime
    uniforms.uSky.value = anim.sky
    uniforms.uFlash.value = anim.skyFlash
    uniforms.uOpen.value = anim.split
    uniforms.uPower.value =
      (0.45 + anim.skyFlash * 0.7 + anim.charge * 0.75) *
      (1 - anim.inhale * 0.5) *
      Math.max(0, 1 - anim.split * 1.6)
  })

  return (
    <mesh ref={ref} position={SKY_POSITION} renderOrder={-3}>
      <planeGeometry args={SKY_SIZE} />
      <shaderMaterial
        vertexShader={skyVert}
        fragmentShader={eclipseFrag}
        uniforms={uniforms}
        {...ADDITIVE}
      />
    </mesh>
  )
}
