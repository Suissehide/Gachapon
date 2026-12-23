import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  NormalBlending,
  ShaderMaterial,
} from 'three'

import { type BrewState, FOV, mouthY } from './brewState.ts'
import { NOISE_GLSL } from './shaderLib.ts'

const POINT_SIZE = /* glsl */ `
  uniform float uPx;
  float sizeAt(float world, vec4 mv) { return world * uPx / -mv.z; }
`
// Volutes qui montent du col, enroulées et teintées par le breuvage.
const STEAM_VERTEX = /* glsl */ `
  attribute vec3 aSeed;
  uniform float uTime, uBoil, uY;
  varying float vA;
  varying float vSeed;
  ${POINT_SIZE}
  void main() {
    float k = fract(uTime * (0.12 + 0.08 * aSeed.x + 0.12 * uBoil) + aSeed.y);
    float a = aSeed.z * 6.283 + k * 3.0 + uTime * 0.2;
    float r = mix(0.55 * sqrt(aSeed.x), 0.35 + 0.5 * aSeed.x, k);
    vec4 mv = modelViewMatrix * vec4(cos(a) * r, uY + k * (1.1 + 0.8 * uBoil), sin(a) * r * 0.7, 1.0);
    vA = smoothstep(0.0, 0.2, k) * pow(1.0 - k, 1.5);
    vSeed = aSeed.z * 20.0 + k * 0.8;
    gl_Position = projectionMatrix * mv;
    gl_PointSize = sizeAt(0.55 + 0.75 * k, mv);
  }
`
const STEAM_FRAGMENT = /* glsl */ `
  uniform vec3 uHex, uLight;
  uniform float uBoil, uRoom, uFill;
  varying float vA;
  varying float vSeed;
  ${NOISE_GLSL}
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float soft = smoothstep(0.5, 0.05, length(p));
    float n = fbm(gl_PointCoord * 2.6 + vSeed);
    float a = soft * smoothstep(0.3, 0.75, n) * vA * (0.1 + 0.16 * uFill + 0.34 * uBoil) * uRoom;
    gl_FragColor = vec4(mix(mix(uHex, uLight, 0.7), vec3(1.0), 0.25), a);
    #include <colorspace_fragment>
  }
`
// Escarbilles du feu et gouttes de lumière du breuvage.
const MOTE_VERTEX = /* glsl */ `
  attribute vec3 aSeed;
  uniform float uTime, uBoil, uFire, uY;
  varying vec3 vC;
  varying float vA;
  uniform vec3 uHex, uLight;
  ${POINT_SIZE}
  void main() {
    float brew = step(0.45, aSeed.z);
    float k = fract(uTime * (0.22 + 0.3 * aSeed.x) + aSeed.y * 7.0);
    float a = aSeed.y * 43.0 + sin(uTime + aSeed.x * 9.0) * 0.4;
    vec3 fire = vec3(cos(a) * (0.75 + 0.5 * k), 0.1 + k * 2.1, 0.75 + sin(a) * 0.4);
    vec3 pot = vec3(cos(a) * (0.6 * aSeed.x + 0.5 * k), uY + k * 1.5, sin(a) * 0.5);
    vec3 p = mix(fire, pot, brew);
    vC = mix(mix(vec3(1.0, 0.75, 0.3), vec3(1.0, 0.25, 0.04), k), mix(uLight, uHex, k), brew);
    float twinkle = 0.55 + 0.45 * sin(uTime * 9.0 + aSeed.x * 60.0);
    vA = smoothstep(0.0, 0.08, k) * (1.0 - k) * twinkle * mix(uFire, 0.15 + uBoil, brew);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = sizeAt(0.05 + 0.07 * aSeed.x, mv);
  }
`
const MOTE_FRAGMENT = /* glsl */ `
  uniform float uRoom;
  varying vec3 vC;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float g = exp(-d * d * 5.0) + exp(-d * d * 40.0) * 1.5;
    gl_FragColor = vec4(vC * g * vA * uRoom * 1.6, 1.0);
    #include <colorspace_fragment>
  }
`

function cloud(count: number) {
  const g = new BufferGeometry()
  const seeds = new Float32Array(count * 3).map(() => Math.random())
  g.setAttribute('aSeed', new BufferAttribute(seeds, 3))
  g.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(count * 3), 3),
  )
  return g
}

/** Vapeur, escarbilles et particules du breuvage. */
export function Vapor({ state }: { state: BrewState }) {
  const fx = useMemo(() => {
    const u = {
      uTime: { value: 0 },
      uBoil: { value: 0 },
      uFill: { value: 0 },
      uFire: { value: 0 },
      uRoom: { value: 1 },
      uY: { value: 1 },
      uPx: { value: 1 },
      uHex: { value: new Color() },
      uLight: { value: new Color() },
    }
    const shared = { uniforms: u, transparent: true, depthWrite: false }
    return {
      u,
      steam: cloud(20),
      motes: cloud(70),
      steamMat: new ShaderMaterial({
        ...shared,
        vertexShader: STEAM_VERTEX,
        fragmentShader: STEAM_FRAGMENT,
        blending: NormalBlending,
      }),
      moteMat: new ShaderMaterial({
        ...shared,
        vertexShader: MOTE_VERTEX,
        fragmentShader: MOTE_FRAGMENT,
        blending: AdditiveBlending,
      }),
    }
  }, [])
  useEffect(
    () => () => {
      fx.steam.dispose()
      fx.motes.dispose()
      fx.steamMat.dispose()
      fx.moteMat.dispose()
    },
    [fx],
  )
  useFrame(({ camera, viewport }) => {
    const { u } = fx
    u.uTime.value = state.time
    u.uBoil.value = state.boil
    u.uFill.value = state.fill
    u.uFire.value = state.fire
    u.uRoom.value = state.room
    u.uY.value = mouthY(state)
    u.uHex.value.copy(state.hex)
    u.uLight.value.copy(state.light)
    // Hauteur (px) du cadre de la vue : la taille des points la suit
    const view = (camera as { view?: { fullHeight: number } }).view
    u.uPx.value =
      ((view?.fullHeight ?? 1) * viewport.dpr) /
      (2 * Math.tan((FOV * Math.PI) / 360))
  })
  return (
    <>
      <points
        geometry={fx.steam}
        material={fx.steamMat}
        frustumCulled={false}
        renderOrder={7}
      />
      <points
        geometry={fx.motes}
        material={fx.moteMat}
        frustumCulled={false}
        renderOrder={8}
      />
    </>
  )
}
