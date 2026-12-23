import { useFrame } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo, useRef } from 'react'
import {
  Color,
  DoubleSide,
  type Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  type Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
} from 'three'

import { getRarityTone } from '../../shared/tcg-card/config.ts'
import { easeOut, hash, span } from '../scene/brewState.ts'
import { atlasTexture, circleTexture } from '../scene/glyphs.ts'
import { GLOW_OUT, NOISE_GLSL, UV_VERTEX } from '../scene/shaderLib.ts'
import { ACTS, type Family, type Grain, type TransmuteRarity } from './acts.ts'

// Tout ce qui jaillit de la carte. Le groupe est posé sur elle et lui fait
// face ; l'unité vaut un peu moins qu'une hauteur de carte. Chaque effet est
// une fonction pure du temps écoulé depuis la détonation.

const GRAIN_ID: Record<Grain, number> = { glow: 0, drop: 1, flake: 2, rune: 3 }
/** Demi-dimensions de la carte à l'écran, dans le repère du groupe. */
const HALF_W = 0.5
const HALF_H = 0.75

const GRAIN_VERTEX = /* glsl */ `
  attribute vec3 iDir;
  attribute vec3 iFrom;
  attribute vec4 iData; // speed, size, life, random
  uniform float uT, uDrag, uGravity, uStretch, uSpin;
  varying vec2 vUv;
  varying float vAge;
  varying float vSeed;
  varying float vGlint;
  vec3 at(float t) {
    float travel = (1.0 - exp(-uDrag * t)) / uDrag;
    float a = uSpin * travel;
    vec3 d = vec3(cos(a) * iDir.x - sin(a) * iDir.y, sin(a) * iDir.x + cos(a) * iDir.y, iDir.z);
    vec3 p = iFrom + d * iData.x * travel;
    p.y -= uGravity * (t - travel) / uDrag;
    return p;
  }
  void main() {
    vUv = uv;
    vSeed = iData.w;
    vAge = uT / iData.z;
    vGlint = 1.0;
    if (uT <= 0.0 || vAge >= 1.0) {
      gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
      return;
    }
    vec4 head = modelViewMatrix * vec4(at(uT), 1.0);
    vec4 tail = modelViewMatrix * vec4(at(max(0.0, uT - 0.016)), 1.0);
    vec2 run = (head.xy - tail.xy) / 0.016;
    float speed = length(run);
    float size = iData.y * smoothstep(0.0, 0.03, uT) * (1.0 - 0.55 * vAge);
    vec2 along = speed > 0.02 && uStretch > 0.0 ? run / speed : vec2(0.0, 1.0);
    vec2 corner = position.xy;
    #if GRAIN >= 2
      // Flakes and runes spin
      float turn = vSeed * 6.283 + uT * (vSeed - 0.5) * (GRAIN == 2 ? 9.0 : 3.0);
      corner = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * corner;
      #if GRAIN == 2
        float face = cos(uT * (4.0 + 7.0 * vSeed) + vSeed * 40.0);
        corner.x *= 0.15 + 0.85 * abs(face);
        vGlint = pow(abs(face), 6.0);
      #endif
    #endif
    vec2 across = vec2(-along.y, along.x);
    head.xy += across * corner.x * size * 2.0
      + along * corner.y * (size * 2.0 + speed * uStretch)
      - along * speed * uStretch * 0.5;
    gl_Position = projectionMatrix * head;
  }
`
const GRAIN_FRAGMENT = /* glsl */ `
  uniform vec3 uHex, uLight, uDark;
  uniform sampler2D uAtlas;
  uniform float uPower;
  varying vec2 vUv;
  varying float vAge;
  varying float vSeed;
  varying float vGlint;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    // White at birth, then the rarity tone
    vec3 col = mix(mix(uLight, vec3(1.0), 0.6), uLight, smoothstep(0.0, 0.07, vAge));
    col = mix(col, mix(uHex, uLight, 0.3), smoothstep(0.04, 0.34, vAge));
    float fade = 1.0 - vAge * vAge;
    #if GRAIN == 0
      float d = dot(p, p);
      float g = exp(-d * 5.0) * 0.6 + exp(-d * 26.0) * 1.1;
      g *= smoothstep(1.0, 0.7, d);
      gl_FragColor = vec4(col * g * fade * uPower * 1.15, 1.0);
    #elif GRAIN == 1
      // Drop: round head, thin tail, dark rim and highlight
      p.x /= mix(0.35, 1.0, smoothstep(-1.0, 0.5, p.y));
      float d = length(p);
      if (d > 0.95) discard;
      vec3 c = mix(uDark, uHex, smoothstep(0.95, 0.55, d));
      c = mix(c, uLight, smoothstep(0.75, 0.0, length(p - vec2(-0.12, 0.2))));
      c += vec3(1.0) * smoothstep(0.34, 0.1, length(p - vec2(-0.28, 0.38))) * 0.9;
      gl_FragColor = vec4(c * 1.15, smoothstep(0.95, 0.8, d) * smoothstep(1.0, 0.75, vAge));
    #elif GRAIN == 2
      // Gold leaf
      if (abs(p.x) + abs(p.y) * 0.72 > 0.8) discard;
      vec3 c = mix(uHex * 0.75, uLight, 0.2 + 0.4 * vUv.y) + vec3(1.0, 0.9, 0.6) * vGlint * 0.6;
      gl_FragColor = vec4(c, smoothstep(1.0, 0.8, vAge));
    #else
      float id = floor(vSeed * 11.99);
      vec2 cell = vec2(mod(id, 4.0), 2.0 - floor(id / 4.0));
      float a = texture2D(uAtlas, (cell + vUv) / vec2(4.0, 3.0)).a;
      gl_FragColor = vec4(mix(col, uLight, 0.4) * a * fade * uPower * 1.3, 1.0);
    #endif
    #if GRAIN == 0 || GRAIN == 3
    ${GLOW_OUT}
    #else
      #include <colorspace_fragment>
    #endif
  }
`

/** Point du contour de la carte dans la direction `a`. */
function edge(a: number) {
  const c = Math.cos(a)
  const s = Math.sin(a)
  const k = Math.min(
    HALF_W / Math.max(1e-4, Math.abs(c)),
    HALF_H / Math.max(1e-4, Math.abs(s)),
  )
  return [c * k, s * k] as const
}

function sprayGeometry(f: Family, count: number) {
  const g = new InstancedBufferGeometry()
  const quad = new PlaneGeometry(1, 1)
  g.index = quad.index
  g.setAttribute('position', quad.attributes.position)
  g.setAttribute('uv', quad.attributes.uv)
  g.instanceCount = count
  const dir = new Float32Array(count * 3)
  const from = new Float32Array(count * 3)
  const data = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    let a = Math.random() * Math.PI * 2
    let boost = 1
    if (f.spray === 'star') {
      // Huit branches, une longue sur deux
      const arm = Math.floor(Math.random() * 8)
      a = (arm / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.16
      boost = arm % 2 ? 0.6 : 1
    } else if (f.spray === 'spiral') {
      const arm = i % 4
      a = (arm / 4) * Math.PI * 2 + (i / count) * 1.5
    } else if (f.spray === 'crown') {
      // Vers le haut surtout, comme une éclaboussure
      a = Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.35
    }
    const lean = (Math.random() - 0.5) * 1.5
    const flat = Math.cos(lean)
    const [ex, ey] = edge(a)
    const start = 0.55 + Math.random() * 0.45
    dir.set([Math.cos(a) * flat, Math.sin(a) * flat, Math.sin(lean)], i * 3)
    from.set([ex * start, ey * start, (Math.random() - 0.5) * 0.3], i * 3)
    // Peu de grains très rapides, beaucoup de lents : un nuage, pas un anneau
    const rush = Math.random() ** 1.7
    const pick = (r: [number, number], k: number) => r[0] + (r[1] - r[0]) * k
    data.set(
      [
        pick(f.speed, rush) * boost,
        pick(f.size, Math.random() ** 1.6),
        pick(f.life, Math.random()),
        Math.random(),
      ],
      i * 4,
    )
  }
  g.setAttribute('iDir', new InstancedBufferAttribute(dir, 3))
  g.setAttribute('iFrom', new InstancedBufferAttribute(from, 3))
  g.setAttribute('iData', new InstancedBufferAttribute(data, 4))
  return g
}

const RING_FRAGMENT = /* glsl */ `
  uniform vec3 uHex, uLight;
  uniform float uK, uWidth;
  varying vec2 vUv;
  ${NOISE_GLSL}
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float w = uWidth * (1.0 - 0.75 * uK) + 0.004;
    float d = r - 0.88;
    // Sharp front, soft inner trail, torn apart at the end
    float body = d > 0.0 ? exp(-d * d / (w * w * 0.12)) : exp(d / (w * 0.9)) * 0.7;
    float core = exp(-d * d / (w * w * 0.05));
    float tear = smoothstep(uK * 1.25 - 0.45, uK * 1.25, fbm(vec2(atan(p.y, p.x) * 3.0, r * 5.0)) + 0.25);
    float fade = pow(1.0 - uK, 1.4) * step(0.0001, uK);
    float rim = smoothstep(1.0, 0.95, r);
    gl_FragColor = vec4((uHex * body + mix(uLight, vec3(1.0), 0.6) * core * 0.9) * tear * fade * rim * 1.15, 1.0);
    ${GLOW_OUT}
  }
`
// Éclair de cœur, halo qui respire et rayons lents, derrière la carte.
const HALO_FRAGMENT = /* glsl */ `
  uniform vec3 uHex, uLight;
  uniform float uFlash, uHalo, uRays, uTime;
  varying vec2 vUv;
  ${NOISE_GLSL}
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float edge = smoothstep(1.0, 0.55, r);
    float a = atan(p.y, p.x);
    vec3 col = mix(uLight, vec3(1.0), 0.65) * exp(-r * r * 60.0) * uFlash * 0.8;
    col += uHex * exp(-r * r * 11.0) * uFlash * 0.5;
    col += uHex * exp(-r * r * 15.0) * uHalo;
    float turn = a / 6.2831853;
    float ray = pow(vnoise(vec2(abs(fract(turn + uTime * 0.012) - 0.5) * 34.0, 2.0)), 3.0)
      + 0.7 * pow(vnoise(vec2(abs(fract(turn - uTime * 0.017) - 0.5) * 58.0, 9.0)), 3.0);
    col += mix(uHex, uLight, 0.4) * ray * exp(-r * 3.8) * uRays * 1.9;
    gl_FragColor = vec4(col * edge, 1.0);
    ${GLOW_OUT}
  }
`
const SEAL_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uHex, uLight;
  uniform float uPower, uBreak;
  varying vec2 vUv;
  ${NOISE_GLSL}
  void main() {
    float a = texture2D(uMap, vUv).a;
    float n = fbm(vUv * 9.0);
    float keep = smoothstep(uBreak * 1.3 - 0.3, uBreak * 1.3 - 0.12, n);
    float burn = keep * (1.0 - smoothstep(uBreak * 1.3 - 0.12, uBreak * 1.3 + 0.06, n));
    vec2 p = (vUv - 0.5) * 2.0;
    float glow = exp(-abs(length(p) - 0.86) * 13.0) * 0.16;
    vec3 col = mix(uHex, uLight, 0.45) * (a * 1.5 + glow) * keep + vec3(1.0) * a * burn * step(0.01, uBreak);
    gl_FragColor = vec4(col * uPower, 1.0);
    ${GLOW_OUT}
  }
`

const toneUniforms = (rarity: TransmuteRarity) => {
  const tone = getRarityTone(rarity)
  return {
    uHex: { value: new Color(tone.hex) },
    uLight: { value: new Color(tone.light) },
    uDark: { value: new Color(tone.dark) },
  }
}

export function sealMaterial(rarity: TransmuteRarity, map: Texture) {
  return new ShaderMaterial({
    vertexShader: UV_VERTEX,
    fragmentShader: SEAL_FRAGMENT,
    uniforms: {
      ...toneUniforms(rarity),
      uMap: { value: map },
      uPower: { value: 0 },
      uBreak: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    premultipliedAlpha: true,
  })
}

/** Horloge de l'explosion : négative avant, secondes écoulées après. */
export type BlastClock = { t: number; time: number }

export function Blast({
  rarity,
  clock,
  groupRef,
  small,
}: {
  rarity: TransmuteRarity
  clock: BlastClock
  groupRef: RefObject<Group | null>
  small: boolean
}) {
  const act = ACTS[rarity]
  const rings = useRef<(Mesh | null)[]>([])
  const seals = useRef<(Mesh | null)[]>([])

  const fx = useMemo(() => {
    const tone = toneUniforms(rarity)
    const atlas = atlasTexture()
    const sealMap = circleTexture(0, 18)
    // Lumières prémultipliées plutôt qu'additives : empilées, elles gardent leur
    // teinte au lieu de virer au blanc ou au jaune citron
    const light = {
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      premultipliedAlpha: true,
    }
    return {
      atlas,
      sealMap,
      sprays: act.families.map((f) => ({
        f,
        geometry: sprayGeometry(f, Math.round(f.count * (small ? 0.5 : 1))),
        material: new ShaderMaterial({
          ...light,
          defines: { GRAIN: GRAIN_ID[f.grain] },
          premultipliedAlpha: f.grain === 'glow' || f.grain === 'rune',
          vertexShader: GRAIN_VERTEX,
          fragmentShader: GRAIN_FRAGMENT,
          uniforms: {
            ...tone,
            uT: { value: -1 },
            uDrag: { value: f.drag },
            uGravity: { value: f.gravity },
            uStretch: { value: f.stretch },
            uSpin: { value: f.spin ?? 0 },
            uAtlas: { value: atlas },
            uPower: { value: 1 },
          },
        }),
      })),
      rings: act.rings.map(
        (r) =>
          new ShaderMaterial({
            ...light,
            vertexShader: UV_VERTEX,
            fragmentShader: RING_FRAGMENT,
            uniforms: {
              ...tone,
              uK: { value: 0 },
              uWidth: { value: r.width },
            },
          }),
      ),
      // Dessiné derrière la carte quoi qu'il arrive, même pendant son vol
      halo: new ShaderMaterial({
        ...light,
        depthTest: false,
        vertexShader: UV_VERTEX,
        fragmentShader: HALO_FRAGMENT,
        uniforms: {
          ...tone,
          uFlash: { value: 0 },
          uHalo: { value: 0 },
          uRays: { value: 0 },
          uTime: { value: 0 },
        },
      }),
      seals: Array.from({ length: act.runes }, () =>
        sealMaterial(rarity, sealMap),
      ),
    }
  }, [act, rarity, small])

  useEffect(
    () => () => {
      fx.atlas.dispose()
      fx.sealMap.dispose()
      fx.halo.dispose()
      for (const m of [...fx.rings, ...fx.seals]) {
        m.dispose()
      }
      for (const s of fx.sprays) {
        s.geometry.dispose()
        s.material.dispose()
      }
    },
    [fx],
  )

  useFrame(() => {
    const t = clock.t
    for (const s of fx.sprays) {
      s.material.uniforms.uT.value = t - s.f.delay
    }
    for (const [i, r] of act.rings.entries()) {
      const k = span(t, r.delay, r.delay + r.duration)
      fx.rings[i].uniforms.uK.value = k
      const mesh = rings.current[i]
      if (mesh) {
        mesh.visible = k < 1
        // Presque tout le chemin dans le premier quart du temps
        mesh.scale.setScalar(0.5 + r.radius * 2.2 * (1 - (1 - k) ** 4))
      }
    }
    const hit = (at: number) => (t > at ? Math.exp(-(t - at) * 11) : 0)
    const echo = act.echo === null ? 0 : hit(act.echo) * 0.75
    const h = fx.halo.uniforms
    h.uTime.value = clock.time
    h.uFlash.value = (hit(0) + echo) * act.flash * 0.7
    const settled = t > 0 ? easeOut(span(t, 0.05, 0.6)) : 0
    h.uHalo.value =
      settled * (0.32 + act.rays * 0.3) * (1 + 0.1 * Math.sin(clock.time * 3))
    h.uRays.value = settled * act.rays
    for (const [i, m] of fx.seals.entries()) {
      const delay = i * (act.echo ?? 0)
      const k = span(t, delay, delay + 1.05)
      const mesh = seals.current[i]
      m.uniforms.uPower.value = k > 0 && k < 1 ? 1.2 * (1 - k * k) : 0
      m.uniforms.uBreak.value = span(k, 0.28, 1)
      if (mesh) {
        mesh.scale.setScalar(1 + (3.6 + i * 1.8) * (1 - (1 - k) ** 3.5))
        mesh.rotation.z = (i % 2 ? -1 : 1) * (0.4 + easeOut(k) * 1.8)
      }
    }
  })

  return (
    <group ref={groupRef}>
      <mesh material={fx.halo} position={[0, 0, -0.62]} renderOrder={9}>
        <planeGeometry args={[11, 11]} />
      </mesh>
      {act.rings.map((r, i) => (
        <mesh
          key={`${r.radius}-${r.delay}`}
          ref={(m) => {
            rings.current[i] = m
          }}
          material={fx.rings[i]}
          position={[0, 0, r.tilt ? 0 : -0.06]}
          rotation={[r.tilt?.[0] ?? 0, r.tilt?.[1] ?? 0, hash(i) * 6]}
          renderOrder={11}
        >
          <planeGeometry args={[1, 1]} />
        </mesh>
      ))}
      {fx.seals.map((m, i) => (
        <mesh
          key={m.uuid}
          ref={(mesh) => {
            seals.current[i] = mesh
          }}
          material={m}
          position={[0, 0, -0.08]}
          renderOrder={11}
        >
          <planeGeometry args={[1, 1]} />
        </mesh>
      ))}
      {fx.sprays.map((s) => (
        <mesh
          key={s.material.uuid}
          geometry={s.geometry}
          material={s.material}
          frustumCulled={false}
          renderOrder={12}
        />
      ))}
    </group>
  )
}
