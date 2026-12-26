import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  type Group,
  type InstancedMesh,
  LatheGeometry,
  type Mesh,
  MeshStandardMaterial,
  Object3D,
  RingGeometry,
  ShaderMaterial,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three'

import { type BrewState, brewLevel, hash, mix, POT_Y } from './brewState.ts'
import { BAND_GLYPHS, bandTexture, hammeredTexture } from './glyphs.ts'
import { GLOW_OUT, NOISE_GLSL } from './shaderLib.ts'

// Profil de la marmite (rayon, hauteur) : panse ronde, col resserré, lèvre
// épaisse, puis la paroi intérieure.
const PROFILE = [
  [0.001, 0],
  [0.36, 0.01],
  [0.66, 0.1],
  [0.9, 0.29],
  [1.02, 0.55],
  [1.0, 0.8],
  [0.89, 1.02],
  [0.83, 1.13],
  [0.86, 1.2],
  [0.96, 1.25],
  [1.0, 1.3],
  [0.97, 1.355],
  [0.88, 1.365],
  [0.8, 1.31],
  [0.77, 1.18],
  [0.82, 1.02],
  [0.92, 0.8],
  [0.93, 0.55],
  [0.82, 0.3],
  [0.5, 0.12],
  [0.001, 0.09],
] as const

const curve = new CatmullRomCurve3(
  PROFILE.map(([r, y]) => new Vector3(r, y, 0)),
  false,
  'centripetal',
)
const outline = curve
  .getPoints(90)
  .map((p) => new Vector2(Math.max(p.x, 0), p.y))

/** Portion de la panse entre deux hauteurs, décollée d'un cheveu. */
function bellySlice(from: number, to: number, off: number) {
  const outer = outline.slice(0, 46).filter((p) => p.y >= from && p.y <= to)
  return outer.map((p) => new Vector2(p.x + off, p.y))
}
const radiusAt = (y: number) =>
  outline
    .slice(0, 46)
    .reduce((best, p) => (Math.abs(p.y - y) < Math.abs(best.y - y) ? p : best))
    .x

/**
 * Métal du chaudron. `gold` fait monter une ligne de
 * fusion qui laisse de l'or derrière elle : la fonte est transmutée elle aussi.
 */
function useMetal(state: BrewState) {
  const metal = useMemo(() => {
    const uniforms = {
      uGold: { value: 0 },
      uLift: { value: 0 },
    }
    const bump = hammeredTexture()
    const build = (color: string, roughness: number, hammered: boolean) => {
      const m = new MeshStandardMaterial({
        color,
        roughness,
        metalness: 0.82,
        side: DoubleSide,
        bumpMap: hammered ? bump : null,
        bumpScale: 2.4,
      })
      m.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms)
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
          .replace(
            '#include <project_vertex>',
            '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;',
          )
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            varying vec3 vW;
            uniform float uGold, uLift;
            float goldK = 0.0, goldEdge = 0.0;
            ${NOISE_GLSL}`,
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            float hy = (vW.y - uLift - 0.1) / 1.75;
            float around = atan(vW.x, vW.z);
            float n = fbm(vec2(around * 2.6, hy * 4.0));
            float front = uGold * 1.5 - 0.25;
            float d = front - hy - (n - 0.5) * 0.34;
            goldK = smoothstep(0.0, 0.025, d);
            goldEdge = exp(-abs(d) * 26.0) * step(0.001, uGold) * step(uGold, 0.999);
            // Patina: soot at the bottom, uneven wear above
            float soot = smoothstep(0.42, 0.0, hy) * 0.55;
            diffuseColor.rgb *= (1.0 - soot * (1.0 - goldK)) * (0.82 + 0.36 * n);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.62, 0.16) * (0.85 + 0.3 * n), goldK);`,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
            roughnessFactor = mix(roughnessFactor + (n - 0.5) * 0.25, 0.24, goldK);`,
          )
          .replace(
            '#include <metalnessmap_fragment>',
            `#include <metalnessmap_fragment>
            metalnessFactor = mix(metalnessFactor, 1.0, goldK);`,
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
            totalEmissiveRadiance += vec3(1.0, 0.72, 0.28) * goldEdge * 2.6;
            totalEmissiveRadiance += vec3(1.0, 0.55, 0.1) * goldK * 0.1;`,
          )
      }
      return m
    }
    return {
      uniforms,
      bump,
      iron: build('#6a5f78', 0.5, true),
      rim: build('#7d7189', 0.42, true),
      brass: build('#b98a4a', 0.34, false),
    }
  }, [])

  useEffect(
    () => () => {
      metal.bump.dispose()
      metal.iron.dispose()
      metal.rim.dispose()
      metal.brass.dispose()
    },
    [metal],
  )

  useFrame(() => {
    const u = metal.uniforms
    u.uGold.value = state.gold
    u.uLift.value = state.lift
  })
  return metal
}

// ── Runes de la panse ──────────────────────────────────────────────────────

const BAND_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uHex, uLight;
  uniform float uLit, uTime;
  varying vec2 vUv;
  void main() {
    float a = texture2D(uMap, vUv).a;
    if (a < 0.02) discard;
    // Lit one by one, from front to back
    float cell = (floor(vUv.x * ${BAND_GLYPHS}.0) + 0.5) / ${BAND_GLYPHS}.0;
    float away = abs(fract(cell + 0.5) - 0.5) * 2.0;
    float on = smoothstep(away * 0.62 - 0.02, away * 0.62 + 0.05, uLit);
    float pulse = 0.82 + 0.18 * sin(uTime * 3.0 - away * 9.0);
    vec3 cold = vec3(0.05, 0.04, 0.07);
    vec3 hot = mix(uHex, uLight, 0.55) * 1.7 * pulse;
    gl_FragColor = vec4(mix(cold, hot, on), a * mix(0.75, 1.0, on));
    #include <colorspace_fragment>
  }
`
const LATHE_UV_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = vec2(uv.x, uv.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

// ── Breuvage ───────────────────────────────────────────────────────────────

const BREW_VERTEX = /* glsl */ `
  uniform float uTime, uBoil, uSink;
  uniform vec4 uSplash; // x, z, age, power
  varying vec2 vP;
  varying float vH;
  ${NOISE_GLSL}
  void main() {
    vP = position.xy;
    float r = length(vP);
    float h = (fbm(vP * 3.2 + uTime * 0.5) - 0.47) * (0.05 + 0.16 * uBoil);
    float d = distance(vP, uSplash.xy);
    h += sin(d * 24.0 - uSplash.z * 17.0) * exp(-d * 3.0 - uSplash.z * 3.2) * 0.13 * uSplash.w;
    h -= uSink * 0.55 * pow(1.0 - r, 2.0);
    h += uSink * 0.03 * smoothstep(0.5, 1.0, r);
    h *= smoothstep(1.0, 0.9, r) * 0.9 + 0.1;
    vH = h;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, h, 1.0);
  }
`
const BREW_FRAGMENT = /* glsl */ `
  uniform vec3 uHex, uLight, uDark;
  uniform float uTime, uBoil, uSwirl, uSink, uFill;
  uniform vec4 uSplash;
  varying vec2 vP;
  varying float vH;
  ${NOISE_GLSL}
  void main() {
    float r = length(vP);
    // The swirl runs faster near the core and stretches the veins
    float a = uSwirl * (0.35 + 0.65 * (1.0 - r)) + (1.0 - r) * (0.9 + 3.6 * uSink);
    mat2 rot = mat2(cos(a), -sin(a), sin(a), cos(a));
    vec2 p = rot * vP * 2.1;
    vec2 q = vec2(fbm(p + uTime * 0.13), fbm(p + 4.7 - uTime * 0.11));
    float n = fbm(p + q * 1.9 + uTime * 0.07);
    float vein = 1.0 - abs(fbm(p * 1.5 + q * 2.6) - 0.5) * 2.0;
    vein = pow(vein, 7.0);
    vec3 col = mix(uDark * 0.55, uHex, smoothstep(0.25, 0.62, n));
    col = mix(col, uLight, smoothstep(0.58, 0.85, n + vH * 1.4) * 0.75);
    col += mix(uHex, uLight, 0.6) * vein * (0.3 + 0.4 * uBoil);
    // Foam clinging to the iron
    float foam = smoothstep(0.72, 1.0, r + (vnoise(vP * 11.0 + uTime * 0.35) - 0.5) * 0.24);
    col = mix(col, mix(uLight, vec3(1.0), 0.45), foam * (0.25 + 0.35 * uBoil));
    // Hot core while boiling
    col += mix(uLight, vec3(1.0), 0.35) * exp(-r * r * 6.0) * uBoil * (0.12 + uSink * 1.5);
    float ringD = distance(vP, uSplash.xy);
    col += uLight * exp(-abs(ringD - uSplash.z * 1.5) * 13.0) * exp(-uSplash.z * 3.6) * uSplash.w;
    col *= 0.55 + 0.3 * uFill + 0.2 * uBoil;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

const BUBBLES = 16
const dummy = new Object3D()

/** Bulles à la surface : elles gonflent, crèvent, et renaissent ailleurs. */
function Bubbles({ state }: { state: BrewState }) {
  const ref = useRef<InstancedMesh>(null)
  const material = useRef<MeshStandardMaterial>(null)
  useFrame(() => {
    const mesh = ref.current
    if (!mesh) {
      return
    }
    material.current?.color.copy(state.light)
    material.current?.emissive.copy(state.hex)
    if (material.current) {
      material.current.emissiveIntensity = 0.35 + state.boil * 0.5
    }
    for (let i = 0; i < BUBBLES; i++) {
      const beat = 0.5 + hash(i) * 0.7 + state.boil * 0.9
      const clock = state.time * beat + hash(i + 0.5)
      const turn = Math.floor(clock)
      const k = clock - turn
      const seed = turn * 13.7 + i * 3.1
      const r = Math.sqrt(hash(seed)) * 0.62
      const a = hash(seed + 0.3) * Math.PI * 2 + state.swirl * 0.3
      const alive = i / BUBBLES < 0.12 + state.boil * 1.1 ? 1 : 0
      // Gonfle, dépasse un peu, crève net
      const grow = k < 0.86 ? Math.sin((k / 0.86) * Math.PI * 0.5) : 0
      const size =
        (0.035 + hash(seed + 0.6) * 0.085) * grow * alive * (1 - state.sink)
      dummy.position.set(Math.cos(a) * r, size * 0.25, Math.sin(a) * r)
      dummy.scale.set(size, size * 0.85, size)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, BUBBLES]}
      frustumCulled={false}
    >
      <sphereGeometry args={[1, 20, 12]} />
      <meshStandardMaterial
        ref={material}
        roughness={0.08}
        metalness={0.1}
        transparent
        opacity={0.85}
      />
    </instancedMesh>
  )
}

/** Pied griffu : un tube cintré, terminé par une boule. */
function footGeometry() {
  return new TubeGeometry(
    new CatmullRomCurve3([
      new Vector3(0.52, 0.2, 0),
      new Vector3(0.78, 0.04, 0),
      new Vector3(0.84, -0.14, 0),
      new Vector3(0.94, -0.3, 0),
    ]),
    16,
    0.095,
    12,
  )
}

export function Pot({ state }: { state: BrewState }) {
  const metal = useMetal(state)
  const group = useRef<Group>(null)
  const surface = useRef<Mesh>(null)
  const inner = useRef<Group>(null)

  const parts = useMemo(() => {
    const colors = {
      uHex: { value: new Color() },
      uLight: { value: new Color() },
      uDark: { value: new Color() },
      uTime: { value: 0 },
    }
    const map = bandTexture()
    return {
      colors,
      map,
      pot: new LatheGeometry(outline, 96),
      band: new LatheGeometry(bellySlice(0.4, 0.74, 0.012), 96),
      foot: footGeometry(),
      // Disque dense : la surface ondule vraiment
      disc: new RingGeometry(0.0001, 1, 72, 26),
      bandMat: new ShaderMaterial({
        vertexShader: LATHE_UV_VERTEX,
        fragmentShader: BAND_FRAGMENT,
        uniforms: { ...colors, uMap: { value: map }, uLit: { value: 0 } },
        transparent: true,
        depthWrite: false,
      }),
      brewMat: new ShaderMaterial({
        vertexShader: BREW_VERTEX,
        fragmentShader: BREW_FRAGMENT,
        side: DoubleSide,
        uniforms: {
          ...colors,
          uBoil: { value: 0 },
          uSwirl: { value: 0 },
          uSink: { value: 0 },
          uFill: { value: 0 },
          uSplash: { value: { x: 0, y: 0, z: 10, w: 0 } },
        },
      }),
      shadowMat: new ShaderMaterial({
        vertexShader: LATHE_UV_VERTEX,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            float d = length(vUv - 0.5) * 2.0;
            gl_FragColor = vec4(0.07, 0.05, 0.1, 0.42 * pow(max(0.0, 1.0 - d), 1.6));
          }
        `,
        transparent: true,
        depthWrite: false,
      }),
      glowMat: new ShaderMaterial({
        vertexShader: LATHE_UV_VERTEX,
        fragmentShader: /* glsl */ `
          uniform vec3 uHex, uLight;
          uniform float uPower;
          varying vec2 vUv;
          void main() {
            float d = length(vUv - 0.5) * 2.0;
            float g = pow(max(0.0, 1.0 - d), 2.2);
            gl_FragColor = vec4(mix(uHex, uLight, g) * g * uPower, 1.0);
            ${GLOW_OUT}
          }
        `,
        uniforms: { ...colors, uPower: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        premultipliedAlpha: true,
      }),
    }
  }, [])

  useEffect(
    () => () => {
      parts.map.dispose()
      for (const it of [
        parts.pot,
        parts.band,
        parts.foot,
        parts.disc,
        parts.bandMat,
        parts.brewMat,
        parts.glowMat,
        parts.shadowMat,
      ]) {
        it.dispose()
      }
    },
    [parts],
  )

  useFrame(() => {
    const c = parts.colors
    c.uHex.value.copy(state.hex)
    c.uLight.value.copy(state.light)
    c.uDark.value.copy(state.dark)
    c.uTime.value = state.time
    parts.bandMat.uniforms.uLit.value = state.runes
    const b = parts.brewMat.uniforms
    b.uBoil.value = state.boil
    b.uSwirl.value = state.swirl
    b.uSink.value = state.sink
    b.uFill.value = state.fill
    const s = b.uSplash.value
    s.x = state.splash.x
    s.y = -state.splash.z
    s.z = state.time - state.splash.at
    s.w = state.splash.power
    parts.glowMat.uniforms.uPower.value =
      0.08 + 0.14 * state.fill + 0.26 * state.boil
    if (group.current) {
      const j = state.shake
      const t = state.time
      group.current.position.set(
        Math.sin(t * 71) * 0.022 * j,
        POT_Y + state.lift + Math.abs(Math.sin(t * 47)) * 0.02 * j,
        Math.cos(t * 59) * 0.014 * j,
      )
      group.current.rotation.z = Math.sin(t * 53) * 0.022 * j
      group.current.rotation.x = Math.cos(t * 61) * 0.012 * j
    }
    const y = brewLevel(state.fill)
    // La surface suit la paroi intérieure, plus large au ventre qu'au col
    const r = mix(0.9, 0.78, state.fill)
    surface.current?.scale.set(r, r, 1)
    if (inner.current) {
      inner.current.position.y = y
    }
  })

  return (
    <>
      {/* Ombre de contact, posée au sol pendant que la marmite tremble */}
      <mesh
        position={[0, -0.05, 0.05]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={parts.shadowMat}
      >
        <planeGeometry args={[3.6, 2.9]} />
      </mesh>
      <group ref={group}>
        <mesh geometry={parts.pot} material={metal.iron} />
        {/* Bourrelet de la lèvre et ses rivets */}
        <mesh
          material={metal.rim}
          position={[0, 1.3, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <torusGeometry args={[0.965, 0.072, 14, 96]} />
        </mesh>
        {[0.375, 0.765].map((y) => (
          <mesh
            key={y}
            material={metal.brass}
            position={[0, y, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <torusGeometry args={[radiusAt(y) + 0.004, 0.026, 10, 96]} />
          </mesh>
        ))}
        {Array.from({ length: 14 }, (_, i) => {
          const a = ((i + 0.5) / 14) * Math.PI * 2
          const r = radiusAt(1.08) + 0.004
          return (
            <mesh
              key={a}
              material={metal.brass}
              position={[Math.sin(a) * r, 1.08, Math.cos(a) * r]}
            >
              <sphereGeometry args={[0.032, 12, 8]} />
            </mesh>
          )
        })}
        <mesh geometry={parts.band} material={parts.bandMat} renderOrder={1} />
        {/* Anneaux de portage */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.98, 0.98, 0]}>
            <mesh material={metal.brass} rotation={[0, 0, side * -0.5]}>
              <boxGeometry args={[0.16, 0.13, 0.2]} />
            </mesh>
            <mesh
              material={metal.brass}
              position={[side * 0.12, -0.16, 0]}
              rotation={[0, Math.PI / 2 - side * 0.35, side * 0.2]}
            >
              <torusGeometry args={[0.19, 0.036, 12, 40]} />
            </mesh>
          </group>
        ))}
        {[Math.PI / 2 - 0.02, -0.62, Math.PI + 0.62].map((a) => (
          <group key={a} rotation={[0, a, 0]}>
            <mesh geometry={parts.foot} material={metal.iron} />
            <mesh material={metal.brass} position={[0.95, -0.29, 0]}>
              <sphereGeometry args={[0.115, 18, 12]} />
            </mesh>
          </group>
        ))}
        <group ref={inner}>
          <mesh
            ref={surface}
            geometry={parts.disc}
            material={parts.brewMat}
            rotation={[-Math.PI / 2, 0, 0]}
          />
          <Bubbles state={state} />
        </group>
        {/* Lueur au-dessus du col */}
        <mesh
          position={[0, 1.55, 0.2]}
          material={parts.glowMat}
          renderOrder={6}
        >
          <planeGeometry args={[4.2, 2.7]} />
        </mesh>
      </group>
    </>
  )
}
