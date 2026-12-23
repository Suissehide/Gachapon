import {
  Color,
  MeshStandardMaterial,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
} from 'three'

import { noiseTexture } from './noise.ts'

/** L'horloge du décor, partagée par le vent, l'eau et la lave. */
export const sceneTime = { value: 0 }

type PaintedOptions = {
  /** Force du grain : 0 pour une surface lisse. */
  grain?: number
  /** Taille du grain, en répétitions par unité. */
  scale?: number
  /** Balancement au vent, proportionnel à la hauteur. */
  sway?: number
  /** Les sommets portent leur couleur et leur lueur (décor modelé). */
  painted?: boolean
  /** Part de sa propre teinte que la surface garde quel que soit l'éclairage. */
  own?: number
}

/**
 * Un matériau éclairé, au grain peint : le bruit module la teinte sur trois
 * plans, ce qui évite l'aplat de plastique sans charger de texture.
 */
export function groundedMaterial(
  color: string,
  {
    grain = 0.2,
    scale = 0.16,
    sway = 0,
    painted = false,
    own = 0,
  }: PaintedOptions = {},
): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    color,
    roughness: 0.92,
    vertexColors: painted,
    emissive: color,
    emissiveIntensity: own,
  })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNoise = { value: noiseTexture() }
    shader.uniforms.uTime = sceneTime
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vGround;
        varying vec3 vFacing;
        ${painted ? 'attribute float glow; varying float vGlow;' : ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        mat4 place = modelMatrix;
        #ifdef USE_INSTANCING
          place = modelMatrix * instanceMatrix;
        #endif
        vec4 placed = place * vec4(position, 1.0);
        ${
          sway
            ? `float gust = sin(uTime * 1.6 + placed.x * 0.5 + placed.z * 0.7) + 0.5 * sin(uTime * 3.7 + placed.x * 1.9);
        transformed.x += gust * ${sway.toFixed(3)} * max(0.0, position.y) * max(0.0, position.y);`
            : ''
        }
        vGround = placed.xyz;
        vFacing = normalize(mat3(place) * normal);
        ${painted ? 'vGlow = glow;' : ''}`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uNoise;
        varying vec3 vGround;
        varying vec3 vFacing;
        ${painted ? 'varying float vGlow;' : ''}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 side = abs(vFacing);
        side /= side.x + side.y + side.z;
        vec4 tex = texture2D(uNoise, vGround.zy * ${scale.toFixed(3)}) * side.x
          + texture2D(uNoise, vGround.xz * ${scale.toFixed(3)}) * side.y
          + texture2D(uNoise, vGround.xy * ${scale.toFixed(3)}) * side.z;
        float grain = (tex.r - 0.5) * 0.9 + (tex.g - 0.5) * 1.1;
        diffuseColor.rgb *= 1.0 + grain * ${(grain * 2).toFixed(3)};`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        ${painted ? 'totalEmissiveRadiance += vColor * vGlow;' : ''}`,
      )
  }
  material.customProgramCacheKey = () =>
    `grounded-${grain}-${scale}-${sway}-${painted}`
  return material
}

export type LiquidKind = 'water' | 'lava' | 'ice' | 'void'

const LIQUID_BODY: Record<LiquidKind, string> = {
  // Du turquoise au bleu profond, un filet de lumière et une écume au bord.
  water: `
    float swell = texture2D(uNoise, vWorld * 0.05 + uTime * vec2(0.006, 0.004)).r;
    vec2 bend = vec2(swell) * 0.35;
    float a = texture2D(uNoise, vWorld * 0.075 + bend + uTime * vec2(0.012, 0.008)).b;
    float b = texture2D(uNoise, vWorld * 0.11 - bend - uTime * vec2(0.009, 0.013)).b;
    float web = pow(1.0 - min(a, b), 9.0);
    float depth = clamp(vDepth / 1.1, 0.0, 1.0);
    color = mix(uShallow, uDeep, smoothstep(0.0, 1.0, depth + (swell - 0.5) * 0.3));
    color += uGlint * web * mix(0.42, 0.07, depth) * (0.4 + swell);
    float wave = sin(vDepth * 17.0 - uTime * 1.7 + swell * 9.0) * 0.5 + 0.5;
    float foam = smoothstep(0.08, 0.02, vDepth + (swell - 0.5) * 0.08);
    foam = max(foam, wave * smoothstep(0.45, 0.12, vDepth) * 0.22);
    color = mix(color, uGlint, foam * 0.85);
    alpha = mix(0.8, 1.0, smoothstep(0.0, 0.5, vDepth));`,
  // Un lac en fusion : clair partout, des courants plus chauds, et quelques
  // plaques refroidies qui dérivent. Rien d'aussi sombre que la roche.
  lava: `
    float swell = texture2D(uNoise, vWorld * 0.028 + uTime * vec2(0.003, 0.002)).r;
    vec2 at = vWorld * 0.045 + swell * 0.4 + uTime * vec2(0.003, -0.002);
    float cell = texture2D(uNoise, at).b;
    float stream = texture2D(uNoise, vWorld * vec2(0.035, 0.06) + swell * 0.5 - uTime * vec2(0.005, 0.003)).r;
    float hot = smoothstep(0.42, 0.74, stream);
    color = mix(uDeep, uShallow, smoothstep(0.3, 0.62, swell * 0.55 + stream * 0.5));
    color = mix(color, uGlint, hot * 0.45);
    color = mix(color, uGlint, smoothstep(0.16, 0.0, cell) * 0.38);
    float plate = smoothstep(0.42, 0.56, cell) * smoothstep(0.56, 0.42, stream);
    color = mix(color, uDeep * 0.62, plate * 0.7);
    color = mix(color, uGlint * 1.05, smoothstep(0.34, 0.0, vDepth) * 0.75);
    color *= 0.97 + 0.05 * sin(uTime * 0.6 + swell * 12.0);`,
  // Une glace claire, veinée de fêlures, la neige au bord.
  ice: `
    float cloud = texture2D(uNoise, vWorld * 0.05).r;
    float crack = texture2D(uNoise, vWorld * 0.07 + cloud * 0.12).b;
    float fine = texture2D(uNoise, vWorld * 0.19 + 0.4).b;
    color = mix(uShallow, uDeep, smoothstep(0.1, 1.1, vDepth + (cloud - 0.5) * 0.9));
    color = mix(color, uGlint, smoothstep(0.09, 0.0, crack) * 0.75);
    color = mix(color, uGlint, smoothstep(0.07, 0.0, fine) * 0.3);
    float sheen = smoothstep(0.62, 0.8, texture2D(uNoise, vWorld * vec2(0.03, 0.011) + uTime * 0.003).r);
    color = mix(color, uGlint, sheen * 0.35 + smoothstep(0.22, 0.0, vDepth) * 0.8);`,
  // Un gouffre : des nappes de brume qui tournent, et des étoiles au fond,
  // dessinées dans le plan de l'écran pour rester rondes malgré la vue plongeante.
  void: `
    float slow = texture2D(uNoise, vWorld * 0.02 + uTime * vec2(0.002, -0.0015)).r;
    float mist = texture2D(uNoise, vWorld * 0.035 + slow * 0.6 - uTime * vec2(0.004, 0.002)).r;
    color = mix(uDeep, uShallow, smoothstep(0.42, 0.78, mist));
    color = mix(color, uGlint, smoothstep(0.62, 0.85, mist * 0.6 + slow * 0.5) * 0.45);
    vec2 screen = vec2(vWorld.x + vWorld.y, (vWorld.x - vWorld.y) * 0.51) * 0.64;
    vec2 star = fract(screen) - 0.5;
    vec2 id = floor(screen);
    float pick = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453);
    float twinkle = 0.55 + 0.45 * sin(uTime * (1.0 + pick * 2.0) + pick * 40.0);
    color += uGlint * step(0.86, pick) * smoothstep(0.08, 0.0, length(star)) * twinkle;
    color += uShallow * smoothstep(1.3, 0.0, vDepth) * 0.5;`,
}

export type LiquidColors = { shallow: string; deep: string; glint: string }

/** La surface qui remplit les creux. L'attribut `depth` porte la profondeur. */
export function liquidMaterial(
  kind: LiquidKind,
  { shallow, deep, glint }: LiquidColors,
): ShaderMaterial {
  const material = new ShaderMaterial({
    fog: true,
    transparent: kind === 'water',
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.fog),
      uShallow: { value: new Color(shallow) },
      uDeep: { value: new Color(deep) },
      uGlint: { value: new Color(glint) },
    },
    vertexShader: `
      attribute float depth;
      varying float vDepth;
      varying vec2 vWorld;
      #include <fog_pars_vertex>
      void main() {
        vDepth = depth;
        vWorld = position.xz;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D uNoise;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uGlint;
      varying float vDepth;
      varying vec2 vWorld;
      #include <fog_pars_fragment>
      void main() {
        vec3 color;
        float alpha = 1.0;
        ${LIQUID_BODY[kind]}
        gl_FragColor = vec4(color, alpha);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
  // Hors de `UniformsUtils.clone`, qui copierait l'horloge et la texture.
  material.uniforms.uTime = sceneTime
  material.uniforms.uNoise = { value: noiseTexture() }
  return material
}
