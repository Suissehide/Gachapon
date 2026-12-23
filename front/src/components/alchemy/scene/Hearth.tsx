import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  LatheGeometry,
  type MeshStandardMaterial,
  type PointLight,
  RepeatWrapping,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
} from 'three'

import { StudioLights } from '../../machine/StudioLights.tsx'
import { type BrewState, hash, mouthY } from './brewState.ts'
import { stoneTextures } from './glyphs.ts'
import { NOISE_GLSL, UV_VERTEX } from './shaderLib.ts'

const NIGHT = '#0d0a14'

function useStone(
  rows: number,
  cols: number,
  seed: number,
  repeat: [number, number],
) {
  const maps = useMemo(() => {
    const [color, bump] = stoneTextures(rows, cols, seed)
    const map = new CanvasTexture(color)
    map.colorSpace = SRGBColorSpace
    const bumpMap = new CanvasTexture(bump)
    for (const t of [map, bumpMap]) {
      t.wrapS = t.wrapT = RepeatWrapping
      t.repeat.set(...repeat)
      t.anisotropy = 8
    }
    return { map, bumpMap }
  }, [rows, cols, seed, repeat])
  useEffect(
    () => () => {
      maps.map.dispose()
      maps.bumpMap.dispose()
    },
    [maps],
  )
  return maps
}
const FLOOR_REPEAT: [number, number] = [3, 3]
const WALL_REPEAT: [number, number] = [2.4, 1.6]

// ── Feu ────────────────────────────────────────────────────────────────────

// Une nappe de langues de feu : l'enveloppe donne la hauteur à chaque
// endroit, le bruit qui monte y découpe les flammes.
const FLAME_FRAGMENT = /* glsl */ `
  uniform float uTime, uSeed, uPower, uTint;
  uniform vec3 uHex, uLight;
  varying vec2 vUv;
  ${NOISE_GLSL}
  void main() {
    float x = (vUv.x - 0.5) * 2.0;
    float y = vUv.y;
    float t = uTime * 1.25 + uSeed * 7.0;
    float sway = (fbm(vec2(x * 1.6 + uSeed, y * 1.4 - t * 0.8)) - 0.47) * 0.55 * y;
    float px = x + sway;
    float tongues = 0.45 + 0.75 * vnoise(vec2(px * 3.6 + uSeed * 3.0, t * 0.9));
    float top = pow(max(0.0, 1.0 - px * px), 0.6) * tongues * uPower;
    float n = fbm(vec2(px * 4.6 + uSeed, y * 2.4 - t * 1.9));
    float v = (top - y) * 1.25 + (n - 0.5) * 1.5;
    // Soft, curved base: no hard edge at ground level
    float heat = smoothstep(0.0, 1.0, v) * smoothstep(0.02 + 0.1 * px * px, 0.24 + 0.1 * px * px, y) * smoothstep(1.0, 0.8, y);
    if (heat < 0.01) discard;
    vec3 warm = mix(vec3(0.55, 0.03, 0.0), vec3(1.0, 0.17, 0.01), smoothstep(0.05, 0.4, heat));
    warm = mix(warm, vec3(1.0, 0.48, 0.05), smoothstep(0.4, 0.75, heat));
    warm = mix(warm, vec3(1.0, 0.85, 0.4), smoothstep(0.8, 1.0, heat));
    vec3 magic = mix(uHex * 0.35, uHex, smoothstep(0.05, 0.55, heat));
    magic = mix(magic, uLight, smoothstep(0.7, 1.0, heat) * 0.7);
    gl_FragColor = vec4(mix(warm, magic, uTint) * 1.1, smoothstep(0.0, 0.35, heat));
    #include <colorspace_fragment>
  }
`
/** Nappes : x, z, largeur, hauteur. Celles de derrière lèchent les flancs. */
const FLAMES = [
  [0, -0.55, 3.1, 1.75],
  [0.05, 0.25, 2.5, 1.2],
  [-0.05, 0.86, 1.9, 0.95],
] as const

const EMBER = new Color('#ff3a08')

function Fire({ state }: { state: BrewState }) {
  const mats = useMemo(
    () =>
      FLAMES.map(
        (_, i) =>
          new ShaderMaterial({
            vertexShader: UV_VERTEX,
            fragmentShader: FLAME_FRAGMENT,
            uniforms: {
              uTime: { value: 0 },
              uSeed: { value: i * 1.7 + 0.4 },
              uPower: { value: 0 },
              uTint: { value: 0 },
              uHex: { value: new Color() },
              uLight: { value: new Color() },
            },
            transparent: true,
            depthWrite: false,
          }),
      ),
    [],
  )
  useEffect(
    () => () => {
      for (const m of mats) {
        m.dispose()
      }
    },
    [mats],
  )
  const ember = useRef<MeshStandardMaterial>(null)
  useFrame(() => {
    for (const [i, m] of mats.entries()) {
      const u = m.uniforms
      u.uTime.value = state.time
      u.uPower.value =
        (0.44 + state.fire * 0.6) *
        (0.9 + 0.1 * Math.sin(state.time * 5 + i)) *
        state.room
      u.uTint.value = state.tint
      u.uHex.value.copy(state.hex)
      u.uLight.value.copy(state.light)
    }
    if (ember.current) {
      ember.current.emissive.copy(EMBER).lerp(state.hex, state.tint * 0.8)
      ember.current.emissiveIntensity =
        (0.3 + 0.1 * Math.sin(state.time * 2.3)) *
        (0.4 + state.fire) *
        state.room
    }
  })
  return (
    <group>
      {FLAMES.map(([x, z, w, h], i) => (
        <mesh
          key={z}
          position={[x, h / 2 - 0.06, z]}
          material={mats[i]}
          renderOrder={2}
        >
          <planeGeometry args={[w, h]} />
        </mesh>
      ))}
      {/* Bûches croisées et lit de braises */}
      {[
        [-0.42, 0.1, 0.5, 0.5],
        [0.44, 0.1, 0.48, -0.55],
        [0.02, 0.16, 0.62, 1.45],
        [-0.2, 0.09, -0.1, -0.9],
        [0.3, 0.09, -0.15, 0.95],
      ].map(([x, y, z, turn], i) => (
        <group key={turn} position={[x, y, z]} rotation={[0, turn, 0]}>
          <mesh rotation={[Math.PI / 2, i, 0]}>
            <cylinderGeometry args={[0.085, 0.1, 0.95, 9, 3]} />
            <meshStandardMaterial
              color="#3a2419"
              roughness={0.95}
              flatShading
            />
          </mesh>
          {[-1, 1].map((end) => (
            <mesh
              key={end}
              position={[0, 0, end * 0.477]}
              rotation={[0, end < 0 ? Math.PI : 0, 0]}
            >
              <circleGeometry args={[0.082, 9]} />
              <meshStandardMaterial color="#c08a55" roughness={0.9} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[0, 0.03, 0.2]} scale={[1, 0.16, 0.8]}>
        <icosahedronGeometry args={[0.72, 3]} />
        <meshStandardMaterial
          ref={ember}
          color="#1a0d0a"
          roughness={1}
          flatShading
        />
      </mesh>
      {/* Cercle de pierres du foyer */}
      {Array.from({ length: 17 }, (_, i) => {
        const a = (i / 17) * Math.PI * 2
        const s = 0.13 + hash(i) * 0.05
        return (
          <mesh
            key={a}
            position={[Math.sin(a) * 1.5, s * 0.3, Math.cos(a) * 1.42]}
            rotation={[0, a + hash(i + 1) - 0.5, 0]}
            scale={[s * 1.7, s * 0.95, s * 1.1]}
          >
            <dodecahedronGeometry args={[1, 1]} />
            <meshStandardMaterial
              color={i % 3 ? '#6b6478' : '#575065'}
              roughness={0.95}
              flatShading
            />
          </mesh>
        )
      })}
    </group>
  )
}

// ── Atelier autour du foyer ────────────────────────────────────────────────

const flask = new LatheGeometry(
  [
    [0, 0],
    [0.2, 0.01],
    [0.24, 0.08],
    [0.22, 0.2],
    [0.09, 0.34],
    [0.065, 0.4],
    [0.065, 0.52],
    [0.09, 0.54],
  ].map(([r, y]) => new Vector2(r, y)),
  28,
)
const vial = new LatheGeometry(
  [
    [0, 0],
    [0.11, 0.01],
    [0.125, 0.05],
    [0.125, 0.34],
    [0.06, 0.41],
    [0.06, 0.48],
    [0.085, 0.5],
  ].map(([r, y]) => new Vector2(r, y)),
  24,
)

const BOTTLES = [
  { at: [-2.05, 0, 0.05], scale: 1.25, hue: '#34d399', flat: true },
  { at: [-2.55, 0, 0.45], scale: 1.1, hue: '#f472b6', flat: false },
  { at: [2.2, 0, 0.2], scale: 1.15, hue: '#60a5fa', flat: false },
  { at: [2.72, 0, 0.5], scale: 1.4, hue: '#fbbf24', flat: true },
  { at: [-1.95, 2.12, -2.2], scale: 1, hue: '#a78bfa', flat: true },
  { at: [-2.5, 2.12, -2.2], scale: 0.95, hue: '#f87171', flat: false },
  { at: [-3.05, 2.12, -2.2], scale: 1.05, hue: '#4ade80', flat: true },
  { at: [2.0, 2.12, -2.2], scale: 1, hue: '#fb923c', flat: false },
  { at: [2.45, 2.12, -2.2], scale: 1.05, hue: '#22d3ee', flat: true },
  { at: [3.1, 2.12, -2.2], scale: 0.9, hue: '#e879f9', flat: false },
] as const

const CANDLES = [
  [-1.62, 0, -0.75, 0.42],
  [-1.86, 0, -0.62, 0.28],
  [1.72, 0, -0.7, 0.5],
  [1.95, 0, -0.5, 0.3],
  [1.55, 0, -0.42, 0.22],
] as const

function Candle({
  at,
  state,
}: {
  at: (typeof CANDLES)[number]
  state: BrewState
}) {
  const [x, y, z, h] = at
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: UV_VERTEX,
        fragmentShader: /* glsl */ `
          uniform float uTime, uRoom;
          varying vec2 vUv;
          void main() {
            vec2 p = (vUv - vec2(0.5, 0.36)) * 2.0;
            p.x += sin(uTime * 7.0 + p.y * 4.0) * 0.03 * max(0.0, p.y);
            float d = length(vec2(p.x * (2.6 + p.y * 2.4), p.y * (p.y > 0.0 ? 0.95 : 2.0)));
            float f = smoothstep(0.42, 0.12, d);
            float halo = pow(max(0.0, 1.0 - length(p)), 3.0) * 0.5;
            vec3 c = mix(vec3(1.0, 0.45, 0.08), vec3(1.0, 0.93, 0.7), f) * f * 1.6 + vec3(1.0, 0.5, 0.15) * halo;
            gl_FragColor = vec4(c * uRoom, 1.0);
            #include <colorspace_fragment>
          }
        `,
        uniforms: { uTime: { value: 0 }, uRoom: { value: 1 } },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [],
  )
  useEffect(() => () => mat.dispose(), [mat])
  useFrame(() => {
    mat.uniforms.uTime.value = state.time + x * 5
    mat.uniforms.uRoom.value = state.room
  })
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, h / 2, 0]}>
        <cylinderGeometry args={[0.085, 0.1, h, 18]} />
        <meshStandardMaterial
          color="#f1e2c4"
          emissive="#c96f2a"
          emissiveIntensity={0.22}
          roughness={0.6}
        />
      </mesh>
      <mesh position={[0, 0.012, 0]}>
        <cylinderGeometry args={[0.17, 0.2, 0.03, 18]} />
        <meshStandardMaterial color="#e6d3b0" roughness={0.6} />
      </mesh>
      <mesh position={[0, h + 0.13, 0.02]} material={mat} renderOrder={3}>
        <planeGeometry args={[0.52, 0.52]} />
      </mesh>
    </group>
  )
}

function Bottle({
  it,
  state,
}: {
  it: (typeof BOTTLES)[number]
  state: BrewState
}) {
  const liquid = useRef<MeshStandardMaterial>(null)
  useFrame(() => {
    if (liquid.current) {
      liquid.current.emissiveIntensity = 0.42 * state.room
    }
  })
  return (
    <group position={[...it.at]} scale={it.scale}>
      <mesh geometry={it.flat ? flask : vial} scale={[0.86, 0.58, 0.86]}>
        <meshStandardMaterial
          ref={liquid}
          color={it.hue}
          emissive={it.hue}
          emissiveIntensity={0.42}
          roughness={0.25}
        />
      </mesh>
      <mesh geometry={it.flat ? flask : vial} renderOrder={1}>
        <meshStandardMaterial
          color="#dfe9ff"
          transparent
          opacity={0.26}
          roughness={0.04}
          metalness={0.35}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, it.flat ? 0.56 : 0.52, 0]}>
        <cylinderGeometry args={[0.062, 0.05, 0.1, 12]} />
        <meshStandardMaterial color="#9a6b3f" roughness={0.9} />
      </mesh>
    </group>
  )
}

const BOOKS = [
  ['#7c2d3a', 0.86, 0.13, 0.1],
  ['#2f4a6b', 0.76, 0.11, -0.16],
  ['#6b4f2a', 0.66, 0.15, 0.24],
] as const

/** Fond et accessoires : la table de travail d'un alchimiste, dans l'ombre. */
function Workshop({ state }: { state: BrewState }) {
  const wall = useStone(6, 9, 3, WALL_REPEAT)
  const floor = useStone(5, 6, 57, FLOOR_REPEAT)
  let y = 0
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[18, 14]} />
        <meshStandardMaterial {...floor} bumpScale={5} roughness={0.88} />
      </mesh>
      <mesh position={[0, 4, -2.7]}>
        <planeGeometry args={[18, 9]} />
        <meshStandardMaterial {...wall} bumpScale={6} roughness={0.95} />
      </mesh>
      {[-2.5, 2.5].map((x) => (
        <group key={x} position={[x, 2.05, -2.25]}>
          <mesh>
            <boxGeometry args={[1.9, 0.12, 0.6]} />
            <meshStandardMaterial color="#5a3a24" roughness={0.85} />
          </mesh>
          {[-0.7, 0.7].map((bx) => (
            <mesh key={bx} position={[bx, -0.18, -0.08]}>
              <boxGeometry args={[0.1, 0.28, 0.38]} />
              <meshStandardMaterial color="#432a19" roughness={0.9} />
            </mesh>
          ))}
        </group>
      ))}
      {BOTTLES.map((it) => (
        <Bottle key={it.hue} it={it} state={state} />
      ))}
      {CANDLES.map((at) => (
        <Candle key={at[0]} at={at} state={state} />
      ))}
      <group position={[-2.7, 0, -0.55]} rotation={[0, 0.35, 0]}>
        {BOOKS.map(([color, w, h, turn]) => {
          y += h
          return (
            <group
              key={color}
              position={[0, y - h / 2, 0]}
              rotation={[0, turn, 0]}
            >
              <mesh>
                <boxGeometry args={[w, h, 0.56]} />
                <meshStandardMaterial color={color} roughness={0.7} />
              </mesh>
              <mesh position={[0.02, 0, 0.012]}>
                <boxGeometry args={[w * 0.98, h * 0.7, 0.56]} />
                <meshStandardMaterial color="#e9dcc0" roughness={0.9} />
              </mesh>
            </group>
          )
        })}
      </group>
    </group>
  )
}

/** Décor complet : foyer, atelier et toutes les lumières, réglées sur l'état. */
export function Hearth({ state }: { state: BrewState }) {
  const fireLight = useRef<PointLight>(null)
  const brewLight = useRef<PointLight>(null)
  const key = useRef<PointLight>(null)
  const scene = useThree((s) => s.scene)
  const warm = useMemo(() => new Color('#ff8a3c'), [])

  useFrame(() => {
    const flicker =
      0.86 +
      0.1 * Math.sin(state.time * 11) +
      0.06 * Math.sin(state.time * 23 + 1)
    if (fireLight.current) {
      fireLight.current.intensity = (3 + 7 * state.fire) * flicker * state.room
      fireLight.current.color.copy(warm).lerp(state.hex, state.tint)
    }
    if (brewLight.current) {
      brewLight.current.intensity =
        (1.5 + 6 * state.fill + 8 * state.boil) * state.room
      brewLight.current.color.copy(state.hex).lerp(state.light, 0.35)
      brewLight.current.position.y = mouthY(state) + 0.75
    }
    if (key.current) {
      key.current.intensity = 38 * state.room
    }
    scene.environmentIntensity = 0.5 * (0.12 + 0.88 * state.room)
  })

  return (
    <>
      <color attach="background" args={[NIGHT]} />
      <fog attach="fog" args={[NIGHT, 8, 15]} />
      <StudioLights />
      <pointLight
        ref={key}
        position={[-2.6, 4.6, 4.2]}
        color="#ffe6c4"
        distance={12}
      />
      <pointLight ref={fireLight} position={[0, 0.35, 2.1]} distance={8} />
      <pointLight ref={brewLight} position={[0, 2.3, 0]} distance={7} />
      <Workshop state={state} />
      <Fire state={state} />
    </>
  )
}
