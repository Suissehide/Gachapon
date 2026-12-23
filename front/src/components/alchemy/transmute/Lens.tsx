import { useFrame, useThree } from '@react-three/fiber'
import { EffectComposer } from '@react-three/postprocessing'
import { BloomEffect, Effect, VignetteEffect } from 'postprocessing'
import { useEffect, useMemo } from 'react'
import { Uniform, Vector2, Vector3 } from 'three'

/** Ce que l'explosion fait à l'image : écrit à chaque image par la scène. */
export type LensState = {
  bloom: number
  /** Point d'origine à l'écran, 0 → 1, y vers le haut. */
  center: Vector2
  /** Deux fronts d'onde : x rayon, y force, z épaisseur. */
  waves: [Vector3, Vector3]
  /** Séparation des couleurs. */
  split: number
  vignette: number
}

export const createLens = (): LensState => ({
  bloom: 0,
  center: new Vector2(0.5, 0.5),
  waves: [new Vector3(0, 0, 0.1), new Vector3(0, 0, 0.1)],
  split: 0,
  vignette: 0,
})

// L'air est réellement déformé au passage du front, qui sort de l'écran.
const WAVE_FRAGMENT = /* glsl */ `
  uniform vec2 uCenter;
  uniform vec3 uA, uB;
  uniform float uSplit;
  vec2 push(vec2 uv, vec3 w) {
    vec2 d = (uv - uCenter) * vec2(aspect, 1.0);
    float r = length(d);
    float x = (r - w.x) / w.z;
    float f = exp(-x * x * 4.0) * w.y;
    return (d / max(r, 0.001)) * f * vec2(1.0 / aspect, 1.0);
  }
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec2 bend = push(uv, uA) + push(uv, uB);
    vec2 away = (uv - uCenter) * uSplit;
    vec2 p = uv - bend;
    vec2 s = away + bend * 0.05;
    outputColor = vec4(
      texture2D(inputBuffer, p - s).r,
      texture2D(inputBuffer, p).g,
      texture2D(inputBuffer, p + s).b,
      1.0);
  }
`

class BlastWaveEffect extends Effect {
  constructor(lens: LensState) {
    super('BlastWave', WAVE_FRAGMENT, {
      uniforms: new Map<string, Uniform>([
        ['uCenter', new Uniform(lens.center)],
        ['uA', new Uniform(lens.waves[0])],
        ['uB', new Uniform(lens.waves[1])],
        ['uSplit', new Uniform(0)],
      ]),
    })
  }
}

export function Lens({ lens, small }: { lens: LensState; small: boolean }) {
  const gl = useThree((s) => s.gl)
  const fx = useMemo(
    () => ({
      wave: new BlastWaveEffect(lens),
      bloom: new BloomEffect({
        mipmapBlur: true,
        luminanceThreshold: 0.62,
        luminanceSmoothing: 0.3,
        intensity: 0,
        radius: 0.72,
      }),
      vignette: new VignetteEffect({ offset: 0.28, darkness: 0 }),
    }),
    [lens],
  )
  useEffect(
    () => () => {
      fx.wave.dispose()
      fx.bloom.dispose()
      fx.vignette.dispose()
    },
    [fx],
  )
  useFrame(() => {
    fx.bloom.intensity = lens.bloom
    fx.vignette.darkness = lens.vignette
    const split = fx.wave.uniforms.get('uSplit')
    if (split) {
      split.value = lens.split
    }
  })
  return (
    <EffectComposer multisampling={small || !gl.capabilities.isWebGL2 ? 0 : 4}>
      <primitive object={fx.wave} />
      <primitive object={fx.bloom} />
      <primitive object={fx.vignette} />
    </EffectComposer>
  )
}
