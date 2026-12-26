import {
  AddEquation,
  Color,
  CustomBlending,
  MeshStandardMaterial,
  OneFactor,
  ShaderMaterial,
  SrcAlphaFactor,
  UniformsLib,
  UniformsUtils,
  ZeroFactor,
} from 'three'

import { noiseTexture } from './noise.ts'
import { SKIN_GLOSS, SKINS } from './skins.ts'

/** L'horloge du décor, partagée par le vent, l'eau et la lave. */
export const sceneTime = { value: 0 }
/** Force des ombres de nuages, propre au décor affiché. */
export const sceneClouds = { value: 0 }

/** Les teintes d'un sol de roche, choisies au pixel et non au sommet. */
export type RockLook = {
  land: readonly [string, string]
  cliff: readonly [string, string]
  shore: string
  /** Niveau du liquide, d'où part le liseré. */
  level: number
  /** Lueur propre du liseré. */
  glow: number
}

/**
 * Le dessin de la roche. Le bruit partagé est flou de près : on ne garde que
 * ses seuils, qui restent francs à toute échelle. `relief` tient le bord éclairé et le bord
 * à l'ombre de chaque pan.
 */
const rockLines = (flat: number) => `
        vec3 axis = abs(vFacing);
        vec2 at = axis.y > ${flat} ? vGround.xz : (axis.x > axis.z ? vGround.zy : vGround.xy);
        float fine = texture2D(uNoise, at * 0.55).g;
        vec2 bend = vec2(texture2D(uNoise, at * 0.21).r, fine * 0.25) * 0.09;
        float slab = texture2D(uNoise, at * 0.115 + bend).b;
        float chip = texture2D(uNoise, at * 0.31 + bend * 1.7).b;
        float slabLit = texture2D(uNoise, (at + vec2(-0.05, 0.03)) * 0.115 + bend).b - slab;
        float chipLit = texture2D(uNoise, (at + vec2(-0.03, 0.018)) * 0.31 + bend * 1.7).b - chip;
        float worn = smoothstep(0.48, 0.52, texture2D(uNoise, at * 0.08).r + (fine - 0.5) * 0.16);
        float crack = smoothstep(0.1, 0.055, slab);
        float hair = smoothstep(0.075, 0.035, chip) * worn;
        float relief = clamp(-slabLit * 5.0, -0.5, 0.5) * smoothstep(0.32, 0.1, slab)
          + clamp(-chipLit * 2.6, -0.4, 0.4) * smoothstep(0.24, 0.08, chip) * worn;
        float speck = smoothstep(0.16, 0.12, texture2D(uNoise, at * 0.42 + 0.3).a) * (1.0 - worn);`

type PaintedOptions = {
  /** Force du grain : 0 pour une surface lisse. */
  grain?: number
  /** Taille du grain, en répétitions par unité. */
  scale?: number
  /** Balancement au vent, proportionnel à la hauteur. */
  sway?: number
  /** Flotte : monte, descend et tangue avec la surface. */
  afloat?: boolean
  /** Les sommets portent leur couleur et leur lueur (décor modelé). */
  painted?: boolean
  /** Une roche au trait net, dessinée au pixel : pans, fissures, liserés. */
  rock?: RockLook
  /** Un trait léger : usure, fêlures et éclats, pour une pierre taillée. */
  etched?: boolean
  /** La roche s'ouvre sur la lave là où les sommets portent une lueur. */
  molten?: boolean
  /** Force des reflets d'eau qui ondulent dessus, sous la mer. */
  caustics?: number
  /** Transparent, copie par copie : l'attribut `veil` dit combien il se voit. */
  veiled?: boolean
  /** Part de sa propre teinte que la surface garde quel que soit l'éclairage. */
  own?: number
}

/** Le sol : dalles, à-pics en strates, et un liseré franc au ras du liquide.
 * L'ombre des cases, posée au sommet, reste sur la terre qui les borde. */
const rockSoil = ({ level, glow }: RockLook) => `
        vec3 stone = mix(uLand[0], uLand[1], worn * 0.75 + relief * 0.9);
        stone *= 1.0 - crack * 0.5 - hair * 0.3;
        stone = mix(stone, uLand[1] * 1.25, speck * 0.45);
        float steep = smoothstep(0.8, 0.74, vFacing.y + (fine - 0.5) * 0.24);
        float bed = vGround.y * 2.6 + (texture2D(uNoise, vGround.xz * 0.12).r - 0.5) * 4.5;
        float layer = smoothstep(0.42, 0.5, abs(fract(bed) - 0.5) * 2.0 + (fine - 0.5) * 0.3);
        float rib = texture2D(uNoise, vec2((vGround.x + vGround.z) * 0.24, vGround.y * 0.07)).b;
        vec3 wall = mix(uCliff[0], uCliff[1], layer * 0.45);
        wall *= 1.0 - smoothstep(0.12, 0.07, rib) * 0.5;
        wall *= 1.0 + smoothstep(0.12, 0.17, rib) * smoothstep(0.3, 0.2, rib) * 0.35;
        stone = mix(stone, wall, steep);
        diffuseColor.rgb = stone * vColor.r;
        float above = vGround.y - ${level.toFixed(2)} + (fine - 0.5) * 0.1;
        float wash = smoothstep(0.34, 0.29, above);
        float rim = smoothstep(0.15, 0.11, above);
        diffuseColor.rgb = mix(diffuseColor.rgb, uShore, wash * 0.4 + rim * 0.55);
        kindled = uShore * (wash * 0.25 + rim * 0.75) * ${glow.toFixed(2)};`

/**
 * Le volcan : la coulée se découpe net dans la roche, le cœur plus clair, et
 * des écailles à demi figées glissent dessus.
 */
const MOLTEN_ROCK = `
        diffuseColor.rgb *= 1.0 + relief * 1.1 + worn * 0.14 - crack * 0.5 - hair * 0.32;
        float heat = vGlow + (fine - 0.5) * 0.4 + (texture2D(uNoise, at * 0.3).r - 0.5) * 0.3;
        float flow = smoothstep(0.44, 0.49, heat) * step(0.02, vGlow);
        float core = smoothstep(0.84, 0.89, heat) * 0.85;
        float scorch = smoothstep(0.24, 0.3, heat) * step(0.02, vGlow);
        vec3 lava = mix(vec3(0.93, 0.2, 0.045), vec3(1.0, 0.55, 0.12), core);
        float scale = texture2D(uNoise, vec2(vGround.x + vGround.z, vGround.y * 1.3 + uTime * 0.05) * 0.5).b;
        lava = mix(lava, vec3(0.5, 0.07, 0.03), smoothstep(0.42, 0.48, scale) * 0.6);
        diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - scorch * 0.45), lava, flow);
        kindled = lava * flow * 0.6;`

/** Une dalle : mêmes traits que la roche, assez pâles pour laisser lire le camp. */
const ETCHED = `
        diffuseColor.rgb *= 0.985 + relief * 0.2 + worn * 0.05 - hair * 0.13 - speck * 0.07;`

/** Une traîne : le bas ondule, d'autant plus qu'il pend, et s'estompe. */
const TRAILING = `
        float hang = smoothstep(0.1, -0.7, position.y);
        float wave = uTime * 2.2 + position.y * 5.0;
        #ifdef USE_INSTANCING
          wave += instanceMatrix[3].x;
        #endif
        transformed.xz += vec2(sin(wave), cos(wave * 0.8)) * hang * 0.14;
        vVeil = veil * (1.0 - smoothstep(0.1, 0.95, hang));`

/** Le filet de lumière que la surface de l'eau projette au fond. */
const causticsOf = (force: number) => `
        vec2 sea = vGround.xz * 0.12 + vGround.y * 0.1;
        float netA = texture2D(uNoise, sea + uTime * vec2(0.012, 0.007)).b;
        float netB = texture2D(uNoise, sea * 1.3 - uTime * vec2(0.009, 0.013)).b;
        diffuseColor.rgb *= 1.0 + pow(1.0 - min(netA, netB), 8.0) * ${force.toFixed(2)} * 3.0 * max(0.0, vFacing.y);`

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
    afloat = false,
    painted = false,
    own = 0,
    rock,
    molten = false,
    etched = false,
    caustics = 0,
    veiled = false,
  }: PaintedOptions = {},
): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    color,
    roughness: 0.92,
    vertexColors: painted,
    emissive: color,
    emissiveIntensity: own,
    transparent: veiled,
  })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNoise = { value: noiseTexture() }
    shader.uniforms.uTime = sceneTime
    shader.uniforms.uClouds = sceneClouds
    if (rock) {
      shader.uniforms.uLand = { value: rock.land.map((c) => new Color(c)) }
      shader.uniforms.uCliff = { value: rock.cliff.map((c) => new Color(c)) }
      shader.uniforms.uShore = { value: new Color(rock.shore) }
    }
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vGround;
        varying vec3 vFacing;
        ${painted ? 'attribute float glow; varying float vGlow; attribute vec3 skin; varying vec3 vSkin;' : ''}
        ${veiled ? 'attribute float veil; varying float vVeil;' : ''}`,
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
        ${
          afloat
            ? `float bob = uTime * 1.3 + placed.x * 0.8 + placed.z * 1.1;
        transformed.y += sin(bob) * 0.02 + position.x * sin(bob * 0.8) * 0.07;
        transformed.xz += vec2(sin(bob * 0.37), cos(bob * 0.29)) * 0.07;`
            : ''
        }
        vGround = placed.xyz;
        vFacing = normalize(mat3(place) * normal);
        ${painted ? 'vGlow = glow; vSkin = skin;' : ''}
        ${veiled ? TRAILING : ''}`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uNoise;
        uniform float uTime;
        uniform float uClouds;
        varying vec3 vGround;
        varying vec3 vFacing;
        ${rock ? 'uniform vec3 uLand[2]; uniform vec3 uCliff[2]; uniform vec3 uShore;' : ''}
        ${painted ? 'varying float vGlow; varying vec3 vSkin;' : ''}
        ${veiled ? 'varying float vVeil;' : ''}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 kindled = vec3(0.0);
        ${rock || molten || etched ? rockLines(molten ? 0.3 : 0.55) : ''}
        ${rock ? rockSoil(rock) : ''}
        ${molten ? MOLTEN_ROCK : ''}
        ${etched ? ETCHED : ''}
        ${painted && !rock && !molten ? SKINS : ''}
        vec3 side = abs(vFacing);
        side /= side.x + side.y + side.z;
        vec4 tex = texture2D(uNoise, vGround.zy * ${scale.toFixed(3)}) * side.x
          + texture2D(uNoise, vGround.xz * ${scale.toFixed(3)}) * side.y
          + texture2D(uNoise, vGround.xy * ${scale.toFixed(3)}) * side.z;
        float grain = (tex.r - 0.5) * 0.9 + (tex.g - 0.5) * 1.1;
        diffuseColor.rgb *= 1.0 + grain * ${(grain * 2).toFixed(3)};
        float cloud = texture2D(uNoise, vGround.xz * 0.02 + uTime * vec2(-0.011, -0.004)).r;
        diffuseColor.rgb *= 1.0 - uClouds * smoothstep(0.5, 0.62, cloud);
        ${caustics ? causticsOf(caustics) : ''}
        ${veiled ? 'diffuseColor.a = vVeil * 0.9;' : ''}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        ${painted ? SKIN_GLOSS : ''}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        ${
          painted
            ? `float lit = uTime * 6.0 + dot(vGround, vec3(5.0, 3.0, 7.0)) * 0.6;
        totalEmissiveRadiance += ${rock || molten ? 'kindled' : 'vColor * vGlow'} * (0.92 + 0.1 * sin(lit) * sin(lit * 0.37 + 1.0));`
            : ''
        }`,
      )
  }
  material.customProgramCacheKey = () =>
    `grounded-${grain}-${scale}-${sway}-${painted}-${afloat}-${molten}-${etched}-${caustics}-${veiled}-${rock ? `${rock.level}-${rock.glow}` : ''}`
  return material
}

/**
 * Une lumière qui s'ajoute au décor sans toucher à l'opacité du canevas : là
 * où la page se voit au travers, elle l'éclaire aussi. `AdditiveBlending` la
 * noircirait.
 */
export const LIGHT_BLENDING = {
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: SrcAlphaFactor,
  blendDst: OneFactor,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor,
} as const

export type LiquidKind = 'water' | 'lava' | 'ice' | 'void' | 'mist' | 'clouds'

/** Des nuées en aplats, l'une sur l'autre, au contour ourlé de clair. */
const BILLOWS = `
    float slow = texture2D(uNoise, vWorld * 0.02 + uTime * vec2(0.007, -0.005)).r;
    float mist = texture2D(uNoise, vWorld * 0.035 + slow * 0.6 - uTime * vec2(0.012, 0.007)).r;
    mist += (texture2D(uNoise, vWorld * 0.075 + slow * 0.4 - uTime * vec2(0.01, 0.004)).r - 0.5) * 0.2;
    color = uDeep;
    for (int i = 0; i < 4; i++) {
      float edge = 0.43 + float(i) * 0.085;
      float inside = smoothstep(edge, edge + 0.008, mist);
      float hem = inside * smoothstep(edge + 0.028, edge + 0.008, mist);
      color = mix(color, mix(uShallow, uGlint, float(i) * 0.09), inside * 0.34);
      color += uShallow * hem * 0.28;
    }`

const LIQUID_BODY: Record<LiquidKind, string> = {
  // Du turquoise au bleu profond, un filet de lumière et une écume au bord.
  // Dans une rivière, tout glisse au fil du courant ; en mer, la houle avance.
  water: `
    float river = vCourse.z;
    vec2 at = vec2(vCourse.x - uTime * 0.75 * river, vCourse.y);
    float swell = texture2D(uNoise, at * 0.05 + uTime * vec2(0.008, 0.005)).r;
    vec2 bend = vec2(swell) * 0.35;
    float a = texture2D(uNoise, at * 0.075 + bend + uTime * vec2(0.022, 0.014)).b;
    float b = texture2D(uNoise, at * 0.11 - bend - uTime * vec2(0.016, 0.022)).b;
    float web = pow(1.0 - min(a, b), 9.0);
    float depth = clamp(vDepth / 1.1, 0.0, 1.0);
    color = mix(uShallow, uDeep, smoothstep(0.0, 1.0, depth + (swell - 0.5) * 0.3));
    color += uGlint * web * mix(0.42, 0.07, depth) * (0.4 + swell);
    float thread = texture2D(uNoise, vec2((vCourse.x - uTime * 1.25) * 0.045, vCourse.y * 0.42)).r;
    color = mix(color, uGlint, smoothstep(0.6, 0.74, thread) * 0.3 * river);
    float roll = dot(vWorld, vec2(0.62, 0.38)) - uTime * 0.7 + swell * 7.0;
    float crest = smoothstep(0.94, 1.0, sin(roll)) * smoothstep(0.42, 0.6, texture2D(uNoise, vWorld * 0.06).r);
    color = mix(color, uGlint, crest * 0.28 * (1.0 - river) * smoothstep(0.3, 0.8, vDepth));
    float wave = sin(vDepth * 17.0 + uTime * 1.9 + swell * 9.0) * 0.5 + 0.5;
    float foam = smoothstep(0.08, 0.02, vDepth + (swell - 0.5) * 0.08);
    foam = max(foam, wave * smoothstep(0.45, 0.12, vDepth) * 0.3);
    color = mix(color, uGlint, foam * 0.85);
    alpha = mix(0.8, 1.0, smoothstep(0.0, 0.5, vDepth));`,
  // Un lac en fusion : clair partout, des courants plus chauds, et quelques
  // plaques refroidies qui dérivent. Rien d'aussi sombre que la roche.
  lava: `
    float swell = texture2D(uNoise, vWorld * 0.028 + uTime * vec2(0.008, 0.005)).r;
    vec2 at = vWorld * 0.045 + swell * 0.4 + uTime * vec2(0.012, -0.008);
    float cell = texture2D(uNoise, at).b;
    float stream = texture2D(uNoise, vWorld * vec2(0.035, 0.06) + swell * 0.5 - uTime * vec2(0.02, 0.012)).r;
    float bite = (texture2D(uNoise, vWorld * 0.11 + swell * 0.2).r - 0.5) * 0.14;
    float hot = smoothstep(0.56, 0.6, stream + bite);
    color = mix(uDeep, uShallow, smoothstep(0.3, 0.62, swell * 0.55 + stream * 0.5));
    color = mix(color, uGlint, hot * 0.22 + smoothstep(0.64, 0.68, stream + bite) * 0.2);
    color = mix(color, uGlint, smoothstep(0.2, 0.0, cell) * 0.2 + smoothstep(0.09, 0.06, cell + bite * 0.3) * 0.32);
    float crust = min(cell * 1.15, 1.02 - stream) + bite;
    float plate = smoothstep(0.5, 0.52, crust);
    color = mix(color, uDeep * 0.62, plate * 0.72);
    color = mix(color, uDeep * 0.4, smoothstep(0.62, 0.64, crust) * 0.5);
    color = mix(color, uGlint, smoothstep(0.455, 0.48, crust) * (1.0 - plate) * 0.45);
    color = mix(color, uGlint * 1.05, smoothstep(0.34, 0.0, vDepth) * 0.75);
    color *= 0.97 + 0.07 * sin(uTime * 1.1 + swell * 14.0);`,
  // Une glace claire, veinée de fêlures, la neige au bord.
  ice: `
    float cloud = texture2D(uNoise, vWorld * 0.05).r;
    float crack = texture2D(uNoise, vWorld * 0.07 + cloud * 0.12).b;
    float fine = texture2D(uNoise, vWorld * 0.19 + 0.4).b;
    color = mix(uShallow, uDeep, smoothstep(0.1, 1.1, vDepth + (cloud - 0.5) * 0.9));
    color = mix(color, uGlint, smoothstep(0.09, 0.0, crack) * 0.75);
    color = mix(color, uGlint, smoothstep(0.07, 0.0, fine) * 0.3);
    float sheen = smoothstep(0.62, 0.8, texture2D(uNoise, vWorld * vec2(0.03, 0.011) - uTime * vec2(0.035, 0.004)).r);
    color = mix(color, uGlint, sheen * 0.35 + smoothstep(0.22, 0.0, vDepth) * 0.8);`,
  // Un gouffre : des nappes de brume qui tournent, et des étoiles au fond,
  // dessinées dans le plan de l'écran pour rester rondes malgré la vue plongeante.
  void: `
    ${BILLOWS}
    vec2 screen = vec2(vWorld.x + vWorld.y, (vWorld.x - vWorld.y) * 0.51) * 0.64;
    vec2 star = fract(screen) - 0.5;
    vec2 id = floor(screen);
    float pick = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453);
    float twinkle = 0.55 + 0.45 * sin(uTime * (1.0 + pick * 2.0) + pick * 40.0);
    color += uGlint * step(0.86, pick) * smoothstep(0.08, 0.0, length(star)) * twinkle;
    color += uShallow * smoothstep(1.3, 0.0, vDepth) * 0.5;`,
  // Les mêmes nuées sans étoiles : une fosse marine, ou une mer de nuages.
  mist: BILLOWS,
  // Une mer de nuages : des houppes rondes serrées les unes contre les autres,
  // éclairées d'un côté. Deux tailles, qui dérivent à peine.
  clouds: `
    vec2 bend = vec2(texture2D(uNoise, vWorld * 0.05).r, texture2D(uNoise, vWorld * 0.05 + 0.37).r) * 1.6;
    float lift = 0.0;
    vec2 lean = vec2(0.0);
    for (int k = 0; k < 2; k++) {
      float size = k == 0 ? 0.42 : 0.95;
      vec2 at = vWorld * size + bend + vec2(0.05, -0.03) * uTime * (k == 0 ? 1.0 : 1.7) + float(k) * 7.3;
      vec2 cell = floor(at);
      float mass = 0.0001;
      float top = 0.0;
      vec2 side = vec2(0.0);
      for (int i = -1; i <= 1; i++) {
        for (int j = -1; j <= 1; j++) {
          vec2 id = cell + vec2(float(i), float(j));
          vec2 seed = fract(sin(vec2(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)))) * 43758.5453);
          vec2 away = at - id - 0.5 - (seed - 0.5) * 0.7;
          float dome = (0.75 + seed.x * 0.4) - dot(away, away) * 1.25;
          float hold = exp(dome * 9.0);
          mass += hold;
          top += dome * hold;
          side += away * hold;
        }
      }
      float part = (k == 0 ? 0.68 : 0.32) / mass;
      lift += top * part;
      lean += side * part;
    }
    float light = 0.5 + dot(lean, vec2(-0.55, -0.75)) * 0.75;
    color = mix(uDeep, uShallow, smoothstep(0.3, 0.88, lift));
    color = mix(color, uDeep, smoothstep(0.42, 0.1, light) * 0.55);
    color = mix(color, uGlint, smoothstep(0.56, 0.86, light) * 0.6);
    color = mix(color, uShallow, smoothstep(0.5, 0.0, vDepth) * 0.6);`,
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
      attribute vec3 course;
      varying vec3 vCourse;
      varying float vDepth;
      varying vec2 vWorld;
      #include <fog_pars_vertex>
      void main() {
        vDepth = depth;
        vCourse = course;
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
      varying vec3 vCourse;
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
