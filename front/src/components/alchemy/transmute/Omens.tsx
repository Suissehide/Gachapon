import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  FrontSide,
  type Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LatheGeometry,
  type Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Side,
  Vector2,
} from 'three'

import {
  type BrewState,
  clamp01,
  mouthY,
  smooth,
  span,
} from '../scene/brewState.ts'
import { circleTexture } from '../scene/glyphs.ts'
import { NOISE_GLSL } from '../scene/shaderLib.ts'
import { ACTS, type TransmuteRarity } from './acts.ts'
import { sealMaterial } from './Blast.tsx'

/** Avancement de la montée (0 → 1), et de sa disparition à la détonation. */
export type OmenClock = { charge: number; gone: number }

type Props = {
  state: BrewState
  rarity: TransmuteRarity
  clock: OmenClock
}

// ── Aspiration : la lumière de la pièce file vers le col ───────────────────

const SUCK_VERTEX = /* glsl */ `
  attribute vec4 iSeed;
  uniform float uTime, uPower;
  uniform vec3 uMouth;
  varying vec2 vUv;
  varying float vA;
  vec3 at(float k) {
    float r = mix(3.4 + 1.6 * iSeed.x, 0.05, k * k);
    float a = iSeed.y * 6.283 + k * k * 4.5;
    float y = mix((iSeed.z - 0.32) * 3.6, 0.0, k * k);
    return uMouth + vec3(cos(a) * r, y, sin(a) * r * 0.75);
  }
  void main() {
    vUv = uv;
    float k = fract(uTime * (0.55 + 0.5 * iSeed.w) + iSeed.x * 7.0);
    vec4 head = modelViewMatrix * vec4(at(k), 1.0);
    vec4 tail = modelViewMatrix * vec4(at(max(0.0, k - 0.035)), 1.0);
    vec2 run = head.xy - tail.xy;
    float len = length(run);
    vec2 along = len > 0.001 ? run / len : vec2(0.0, 1.0);
    float on = step(iSeed.w, uPower * 1.05);
    float size = (0.02 + 0.03 * iSeed.z) * on;
    head.xy += vec2(-along.y, along.x) * position.x * size * 2.0 + along * position.y * (size * 2.0 + len * on);
    vA = smoothstep(0.0, 0.25, k) * smoothstep(1.0, 0.92, k) * uPower;
    gl_Position = projectionMatrix * head;
  }
`
const SUCK_FRAGMENT = /* glsl */ `
  uniform vec3 uHex, uLight;
  varying vec2 vUv;
  varying float vA;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float g = exp(-dot(p, p) * 5.0);
    gl_FragColor = vec4(mix(uHex, uLight, g) * g * vA * 2.2, 1.0);
    #include <colorspace_fragment>
  }
`

export function Suction({ state, rarity, clock }: Props) {
  const fx = useMemo(() => {
    const count = 180
    const geometry = new InstancedBufferGeometry()
    const quad = new PlaneGeometry(1, 1)
    geometry.index = quad.index
    geometry.setAttribute('position', quad.attributes.position)
    geometry.setAttribute('uv', quad.attributes.uv)
    geometry.instanceCount = count
    geometry.setAttribute(
      'iSeed',
      new InstancedBufferAttribute(
        new Float32Array(count * 4).map(() => Math.random()),
        4,
      ),
    )
    const material = new ShaderMaterial({
      vertexShader: SUCK_VERTEX,
      fragmentShader: SUCK_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uPower: { value: 0 },
        uMouth: { value: { x: 0, y: 0, z: 0 } },
        uHex: { value: new Color() },
        uLight: { value: new Color() },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
    })
    return { geometry, material }
  }, [])
  useEffect(
    () => () => {
      fx.geometry.dispose()
      fx.material.dispose()
    },
    [fx],
  )
  useFrame(() => {
    const u = fx.material.uniforms
    u.uTime.value = state.time
    u.uPower.value =
      ACTS[rarity].suction * smooth(clock.charge) * (1 - clock.gone)
    u.uMouth.value.y = mouthY(state) + 0.1
    u.uHex.value.copy(state.hex)
    u.uLight.value.copy(state.light)
  })
  return (
    <mesh
      geometry={fx.geometry}
      material={fx.material}
      frustumCulled={false}
      renderOrder={8}
    />
  )
}

// ── Peu commune : la bulle ─────────────────────────────────────────────────

const BUBBLE_VERTEX = /* glsl */ `
  uniform float uTime, uGrow;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vP;
  void main() {
    vec3 p = position;
    float w = sin(p.y * 4.0 + uTime * 9.0) * 0.03 + sin(p.x * 5.0 - uTime * 7.0) * 0.025 + cos(p.z * 6.0 + uTime * 11.0) * 0.02;
    p *= 1.0 + w * (0.4 + uGrow);
    vP = p;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`
const BUBBLE_FRAGMENT = /* glsl */ `
  uniform vec3 uHex, uLight, uDark;
  uniform float uTime, uGrow;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vP;
  ${NOISE_GLSL}
  void main() {
    float f = 1.0 - max(0.0, dot(vN, vV));
    float n = fbm(vP.xy * 2.6 + vec2(0.0, -uTime * 0.9));
    vec3 col = mix(uDark, uHex, n * 0.9);
    col = mix(col, uLight, pow(f, 2.0));
    // Workshop window and fire, mirrored in the skin
    float window = smoothstep(0.25, 0.1, length((vN.xy - vec2(-0.42, 0.5)) * vec2(1.0, 0.75)));
    float low = smoothstep(0.5, 0.1, length(vN.xy - vec2(0.1, -0.78)));
    col += vec3(1.0) * window * 0.95 + vec3(1.0, 0.55, 0.2) * low * 0.5;
    float a = 0.2 + 0.7 * pow(f, 1.8) + window * 0.7 + n * 0.25;
    col += uHex * uGrow * uGrow * 0.25;
    gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
    #include <colorspace_fragment>
  }
`

// ── Rare : la trombe ───────────────────────────────────────────────────────

const SPOUT_VERTEX = /* glsl */ `
  uniform float uTime, uGrow, uShell;
  varying vec2 vUv;
  varying float vF;
  void main() {
    vUv = uv;
    vec3 p = position;
    float h = p.y;
    // The tube twists and whips, more so at the top
    p.xz *= (0.62 + 0.38 * uGrow) * uShell * (1.0 + 0.09 * sin(uv.x * 18.85 + h * 7.0 - uTime * 16.0));
    p.x += sin(h * 2.6 - uTime * 6.0) * 0.09 * h;
    p.z += cos(h * 2.2 - uTime * 5.0) * 0.07 * h;
    p.y *= uGrow;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec3 n = normalize(normalMatrix * normal);
    vF = 1.0 - abs(dot(n, normalize(-mv.xyz)));
    gl_Position = projectionMatrix * mv;
  }
`
const SPOUT_FRAGMENT = /* glsl */ `
  uniform vec3 uHex, uLight, uDark;
  uniform float uTime, uGrow, uShell, uGone;
  varying vec2 vUv;
  varying float vF;
  ${NOISE_GLSL}
  void main() {
    float a = vUv.x * 3.0 + vUv.y * 2.2 - uTime * 2.4 * (2.0 - uShell);
    float bands = vnoise(vec2(fract(a) * 7.0, vUv.y * 3.0 - uTime * 1.2));
    float fil = pow(1.0 - abs(fract(a * 2.0) - 0.5) * 2.0, 3.0);
    vec3 col = mix(uDark, uHex, 0.3 + bands);
    col = mix(col, uLight, clamp(fil * 0.8 + pow(vF, 3.0) * 0.6, 0.0, 1.0));
    col = mix(col, vec3(1.0), smoothstep(0.72, 1.0, fil * bands * 1.6));
    float torn = smoothstep(1.0, 0.62, vUv.y + (bands - 0.5) * 0.7);
    float alpha = (0.3 + 0.55 * fil + 0.4 * vF) * torn * smoothstep(0.0, 0.08, uGrow);
    // Tears from the bottom up, never spilling past the pot
    alpha *= smoothstep(uGone, uGone + 0.12, vUv.y + 0.12) * (1.0 - uGone);
    gl_FragColor = vec4(col * 1.2, clamp(alpha, 0.0, 0.95));
    #include <colorspace_fragment>
  }
`

const spoutGeometry = new LatheGeometry(
  Array.from({ length: 34 }, (_, i) => {
    const y = i / 33
    return new Vector2(0.46 * (1 - y) ** 5 + 0.2 + 0.52 * y ** 1.7, y * 2)
  }),
  40,
)

function useLiquid(
  vertexShader: string,
  fragmentShader: string,
  side: Side,
  shell = 1,
) {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uTime: { value: 0 },
          uGrow: { value: 0 },
          uShell: { value: shell },
          uGone: { value: 0 },
          uHex: { value: new Color() },
          uLight: { value: new Color() },
          uDark: { value: new Color() },
        },
        transparent: true,
        depthWrite: false,
        side,
      }),
    [vertexShader, fragmentShader, side, shell],
  )
  useEffect(() => () => material.dispose(), [material])
  return material
}

function sync(m: ShaderMaterial, state: BrewState, grow: number) {
  m.uniforms.uTime.value = state.time
  m.uniforms.uGrow.value = grow
  m.uniforms.uHex.value.copy(state.hex)
  m.uniforms.uLight.value.copy(state.light)
  m.uniforms.uDark.value.copy(state.dark)
}

export function Bubble({ state, clock }: Props) {
  const ref = useRef<Mesh>(null)
  const material = useLiquid(BUBBLE_VERTEX, BUBBLE_FRAGMENT, FrontSide)
  useFrame(() => {
    const k = clock.charge
    // Elle enfle par à-coups, comme on souffle
    const grow = clamp01(k + Math.sin(k * 19) * 0.045 * (1 - k))
    sync(material, state, grow)
    const mesh = ref.current
    if (mesh) {
      const r = 0.12 + 0.78 * smooth(grow)
      mesh.visible = k > 0.01 && clock.gone < 0.12
      const pop = 1 + clock.gone * 3
      mesh.scale.set(r * pop, r * 1.06 * pop, r * pop)
      mesh.position.set(0, mouthY(state) + r * 0.72, 0)
    }
  })
  return (
    <mesh ref={ref} material={material} renderOrder={5}>
      <sphereGeometry args={[1, 64, 40]} />
    </mesh>
  )
}

export function Spout({ state, clock }: Props) {
  const ref = useRef<Group>(null)
  const inner = useLiquid(SPOUT_VERTEX, SPOUT_FRAGMENT, DoubleSide, 0.62)
  const outer = useLiquid(SPOUT_VERTEX, SPOUT_FRAGMENT, DoubleSide)
  useFrame(() => {
    const grow = smooth(clock.charge) * (1 + clock.gone * 0.6)
    sync(inner, state, grow)
    sync(outer, state, grow)
    const gone = clamp01(clock.gone * 3)
    inner.uniforms.uGone.value = gone
    outer.uniforms.uGone.value = gone
    if (ref.current) {
      ref.current.visible = clock.charge > 0.01 && gone < 1
      const wide = 1 + clock.gone * 2.4
      ref.current.scale.set(wide, 1, wide)
      ref.current.position.y = mouthY(state) - 0.12
    }
  })
  return (
    <group ref={ref}>
      <mesh geometry={spoutGeometry} material={inner} renderOrder={5} />
      <mesh geometry={spoutGeometry} material={outer} renderOrder={6} />
    </group>
  )
}

// ── Épique et légendaire : cercles de transmutation ────────────────────────

/** Anneaux autour de la marmite : rayon, hauteur, inclinaison, vitesse. */
const HALOS: Record<'EPIC' | 'LEGENDARY', number[][]> = {
  EPIC: [[1.75, 1.95, 0, 1.1]],
  LEGENDARY: [
    [2.1, 0.75, 0.42, 0.9],
    [2.3, 0.75, -0.5, -0.75],
    [1.6, 2.2, 0, 1.3],
  ],
}

export function Circles({ state, rarity, clock }: Props) {
  const kind = rarity === 'LEGENDARY' ? 'LEGENDARY' : 'EPIC'
  const floor = useRef<Mesh>(null)
  const rings = useRef<(Mesh | null)[]>([])
  const fx = useMemo(() => {
    const star = circleTexture(kind === 'LEGENDARY' ? 8 : 6, 24)
    const crown = circleTexture(0, 26)
    return {
      star,
      crown,
      floor: sealMaterial(kind, star),
      halos: HALOS[kind].map(() => sealMaterial(kind, crown)),
    }
  }, [kind])
  useEffect(
    () => () => {
      fx.star.dispose()
      fx.crown.dispose()
      fx.floor.dispose()
      for (const m of fx.halos) {
        m.dispose()
      }
    },
    [fx],
  )
  useFrame(() => {
    const on = smooth(span(clock.charge, 0, 0.4))
    const live = 1 - clock.gone
    const beat = 0.85 + 0.15 * Math.sin(state.time * 8)
    fx.floor.uniforms.uPower.value = on * live * beat * 0.95
    fx.floor.uniforms.uBreak.value = clock.gone
    if (floor.current) {
      floor.current.rotation.z = state.swirl * 0.22
      floor.current.scale.setScalar(5.6 * (0.7 + 0.3 * on + clock.gone * 0.7))
    }
    for (const [i, [radius, y, , speed]] of HALOS[kind].entries()) {
      const mesh = rings.current[i]
      const k = smooth(span(clock.charge, 0.15 + i * 0.18, 0.6 + i * 0.18))
      fx.halos[i].uniforms.uPower.value = k * live * beat
      fx.halos[i].uniforms.uBreak.value = clock.gone
      if (mesh) {
        // Ils se resserrent à mesure que la pression monte
        const squeeze = 1.35 - 0.35 * k - 0.16 * clock.charge ** 4
        mesh.scale.setScalar(radius * 2 * (squeeze + clock.gone * 1.2))
        mesh.rotation.z = state.swirl * speed * 0.5
        mesh.position.y = y + state.lift
      }
    }
  })
  return (
    <>
      <mesh
        ref={floor}
        material={fx.floor}
        position={[0, 0.045, 0.1]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={1}
      >
        <planeGeometry args={[1, 1]} />
      </mesh>
      {HALOS[kind].map(([radius, y, tilt], i) => (
        <mesh
          key={radius}
          ref={(m) => {
            rings.current[i] = m
          }}
          material={fx.halos[i]}
          position={[0, y, 0]}
          rotation={[-Math.PI / 2, tilt, 0]}
          renderOrder={7}
        >
          <planeGeometry args={[1, 1]} />
        </mesh>
      ))}
    </>
  )
}
