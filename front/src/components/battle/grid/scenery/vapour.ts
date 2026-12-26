// Ce qui n'a pas de matière : nuages, fumées et flammes. Un nuage est un amas
// de lobes éclairé d'un bloc, en aplats ; une flamme, une feuille toujours face
// à la caméra où le feu se dessine au pixel.
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  IcosahedronGeometry,
  PlaneGeometry,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector3,
} from 'three'

import type { Actor } from './life.ts'
import { sceneTime } from './materials.ts'
import { isFine, type Paint, paint } from './modeling.ts'
import { hash, noiseTexture } from './noise.ts'

/** Un lobe : [x, y, z, rayon]. */
export type Lobe = readonly [number, number, number, number]

/** Part de l'éclairage prise à l'amas entier plutôt qu'à chaque lobe. */
const TOGETHER = 0.42

/**
 * Un amas de lobes. Ce qui est noyé dans un voisin n'est pas gardé, et les
 * normales s'ouvrent depuis le cœur : on lit une masse, pas un tas de boules.
 */
export function billow(lobes: Lobe[], p: Paint, belly = 1): BufferGeometry {
  const heart = new Vector3()
  for (const [x, y, z] of lobes) {
    heart.add(new Vector3(x, y, z).divideScalar(lobes.length))
  }
  const position: number[] = []
  const normal: number[] = []
  const v = new Vector3()
  const n = new Vector3()
  const away = new Vector3()
  lobes.forEach(([x, y, z, r], me) => {
    const raw = new IcosahedronGeometry(r, isFine() ? 6 : 4)
    const pos = raw.attributes.position
    for (let i = 0; i < pos.count; i += 3) {
      const corners = [0, 1, 2].map((k) =>
        v
          .fromBufferAttribute(pos, i + k)
          .add(n.set(x, y, z))
          .clone(),
      )
      const drowned = lobes.some(
        ([ox, oy, oz, or], other) =>
          other !== me &&
          corners.every(
            (c) => Math.hypot(c.x - ox, c.y - oy, c.z - oz) < or * 0.97,
          ),
      )
      if (drowned) {
        continue
      }
      for (const c of corners) {
        n.set(c.x - x, c.y - y, c.z - z).normalize()
        away.copy(c).sub(heart).normalize()
        n.lerp(away, TOGETHER).normalize()
        normal.push(n.x, n.y, n.z)
        position.push(c.x, c.y < 0 ? c.y * belly : c.y, c.z)
      }
    }
    raw.dispose()
  })
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(position, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(normal, 3))
  return paint(geo, p)
}

/** Un cumulus : une assise large au ventre plat, des bourgeons par-dessus. */
export const cumulus = (seed: number, p: Paint): BufferGeometry => {
  const wide = 5 + (seed % 3)
  const base = Array.from({ length: wide }, (_, i): Lobe => {
    const u = (i / (wide - 1)) * 2 - 1
    const r = 0.62 - u * u * 0.32 + hash(i, seed) * 0.12
    return [u * wide * 0.27, r * 0.35, (hash(i, seed, 2) - 0.5) * 0.45, r]
  })
  const heap = Array.from({ length: wide - 1 }, (_, i): Lobe => {
    const u = (i / (wide - 2)) * 2 - 1
    const r = 0.5 - u * u * 0.2 + hash(i, seed, 3) * 0.14
    return [
      u * wide * 0.15 + (hash(seed, 4) - 0.5) * 0.7,
      0.66 - u * u * 0.22 + hash(i, seed, 5) * 0.16,
      (hash(i, seed, 6) - 0.5) * 0.4,
      r,
    ]
  })
  const buds = Array.from({ length: 6 }, (_, i): Lobe => {
    const [x, y, z, r] = [...heap, ...base][i]
    const a = 0.6 + hash(i, seed, 7) * 1.9
    return [
      x + Math.cos(a) * r * 0.8,
      y + Math.sin(a) * r * 0.75,
      z + r * 0.35,
      r * (0.4 + hash(i, seed, 8) * 0.2),
    ]
  })
  return billow([...base, ...heap, ...buds], p, 0.3)
}

/** Une bouffée de fumée : un cœur, des lobes de trois tailles qui bourgeonnent. */
export const puff = (seed: number, p: Paint): BufferGeometry =>
  billow(
    [
      [0, 0, 0, 0.52],
      ...Array.from({ length: 5 }, (_, i): Lobe => {
        const a = i * 1.2566 + seed
        const y = (hash(i, seed) - 0.45) * 0.55
        return [
          Math.cos(a) * 0.42,
          y,
          Math.sin(a) * 0.42,
          0.27 + hash(i, seed, 2) * 0.13,
        ]
      }),
      ...Array.from({ length: 4 }, (_, i): Lobe => {
        const a = i * 1.5708 + seed * 2.3
        return [
          Math.cos(a) * 0.3,
          0.38 + hash(i, seed, 3) * 0.12,
          Math.sin(a) * 0.3,
          0.19 + hash(i, seed, 4) * 0.1,
        ]
      }),
    ],
    p,
  )

/** D'où vient le soleil du décor. */
const SUN = new Vector3(-9, 15, 1).normalize()

/**
 * Nuages et fumées, en trois aplats au bord franc. Le voile ne les rend pas
 * transparents : il les troue, de plus en plus, jusqu'à les dissoudre.
 */
export function puffMaterial(): ShaderMaterial {
  const material = new ShaderMaterial({
    fog: true,
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.fog),
      uSun: { value: SUN },
    },
    vertexShader: `
      attribute vec3 color;
      attribute float glow;
      attribute float veil;
      varying vec3 vTint;
      varying vec3 vN;
      varying vec3 vP;
      varying float vGlow;
      varying float vVeil;
      #include <fog_pars_vertex>
      void main() {
        vTint = color;
        vGlow = glow;
        vVeil = veil;
        vP = position + instanceMatrix[3].z;
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform sampler2D uNoise;
      uniform vec3 uSun;
      varying vec3 vTint;
      varying vec3 vN;
      varying vec3 vP;
      varying float vGlow;
      varying float vVeil;
      #include <fog_pars_fragment>
      void main() {
        float worn = smoothstep(0.3, 0.7, texture2D(uNoise, vP.xy * 0.3 + vP.z * 0.24).r);
        if (worn > vVeil * 1.02) discard;
        float curl = texture2D(uNoise, vP.xy * 0.42 + vP.z * 0.31).g - 0.5;
        float lit = dot(normalize(vN), uSun) * 0.5 + 0.5 + curl * 0.07;
        vec3 shade = mix(vTint, vTint * vTint, 0.55) * vec3(0.82, 0.8, 0.94);
        vec3 light = mix(vTint, vec3(1.0, 0.95, 0.88), 0.13);
        vec3 color = mix(shade, mix(shade, vTint, 0.55), smoothstep(0.3, 0.35, lit));
        color = mix(color, vTint, smoothstep(0.52, 0.565, lit));
        color = mix(color, light, smoothstep(0.8, 0.845, lit));
        color += vTint * vGlow * 0.5;
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
  material.uniforms.uNoise = { value: noiseTexture() }
  return material
}

/**
 * Le feu, du rouge au cœur crème. Chaque feuille porte trois langues (`lick`) :
 * une grande, deux plus courtes qui s'en détachent, au pied fondu.
 */
export function flameMaterial(): ShaderMaterial {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTones: {
        value: ['#d93a12', '#ff7a18', '#ffb92e', '#fff0a6'].map(
          (c) => new Color(c),
        ),
      },
    },
    vertexShader: `
      varying vec2 vAt;
      varying float vSeed;
      void main() {
        vAt = uv;
        vec4 center = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vSeed = fract(instanceMatrix[3].x * 3.71 + instanceMatrix[3].z * 2.37 + instanceMatrix[3].y * 0.61);
        center.xy += position.xy * length(instanceMatrix[0].xyz);
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      uniform sampler2D uNoise;
      uniform float uTime;
      uniform vec3 uTones[4];
      varying vec2 vAt;
      varying float vSeed;
      float lick(vec2 p, vec3 shape, float s, float t) {
        float v = p.y / shape.y;
        float x = p.x - shape.x
          - sin(v * 5.2 - t * 3.3 + s * 6.3) * 0.15 * v
          - (s - 0.5) * 0.55 * v * v;
        float wide = shape.z * sqrt(smoothstep(-0.1, 0.26, v)) * pow(max(0.0, 1.0 - v), 0.85);
        return max(-1.5, 1.0 - abs(x) / max(wide, 0.02)) - 4.0 * smoothstep(0.86, 1.0, v);
      }
      void main() {
        float y = vAt.y;
        float t = uTime * (0.85 + vSeed * 0.35) + vSeed * 9.0;
        vec2 p = vec2((vAt.x - 0.5) * 2.4, y);
        float s2 = fract(vSeed * 7.13);
        float s3 = fract(vSeed * 13.7);
        float side = s2 > 0.5 ? 1.0 : -1.0;
        float heat = lick(p, vec3(0.0, 0.98, 0.5), vSeed, t);
        heat = max(heat, lick(p, vec3(side * 0.42, 0.5 + s2 * 0.22, 0.34), s2, t * 1.2 + 2.0));
        heat = max(heat, lick(p, vec3(-side * 0.46, 0.34 + s3 * 0.2, 0.32), s3, t * 1.35 + 4.0));
        float tear = texture2D(uNoise, vec2(p.x * 0.13 + vSeed * 5.0, y * 0.17 - t * 0.21)).r
          + (texture2D(uNoise, vec2(p.x * 0.3 - vSeed, y * 0.36 - t * 0.38)).g - 0.5) * 0.35;
        heat += (tear - 0.5) * 2.1 * smoothstep(0.1, 0.7, y);
        float soft = fwidth(heat) * 0.8 + 0.004;
        float alpha = smoothstep(0.0, soft, heat) * smoothstep(0.0, 0.16, y - p.x * p.x * 0.09);
        if (alpha < 0.01) discard;
        float cool = y * 0.62;
        vec3 color = mix(uTones[0], uTones[1], smoothstep(0.13, 0.13 + soft, heat - cool * 0.25));
        color = mix(color, uTones[2], smoothstep(0.36, 0.36 + soft, heat - cool * 0.6));
        color = mix(color, uTones[3], smoothstep(0.66, 0.66 + soft, heat - cool));
        gl_FragColor = vec4(color, alpha);
        #include <colorspace_fragment>
      }`,
  })
  material.uniforms.uTime = sceneTime
  material.uniforms.uNoise = { value: noiseTexture() }
  return material
}

/** Une langue de feu : [x, y, z, hauteur]. */
export type Tongue = readonly [number, number, number, number]

/** Un feu : des langues plantées là, celles du fond dessinées d'abord. */
export const fire = (id: string, tongues: Tongue[]): Actor => {
  const placed = [...tongues].sort((a, b) => a[2] - b[2])
  return {
    id,
    count: placed.length,
    flame: true,
    fixture: true,
    parts: [{ geometry: new PlaneGeometry(1.05, 1).translate(0, 0.46, 0) }],
    pose: (i, t, out) => {
      const [x, y, z, tall] = placed[i]
      out.x = x
      out.y = y
      out.z = z
      out.size = tall * (1 + Math.sin(t * 2.3 + i * 1.9) * 0.05)
    },
  }
}
