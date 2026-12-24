// Les matières dessinées au pixel : brique, bois, métal, pierre. Une forme
// simple y gagne ses joints, son fil ou ses coups de marteau sans un triangle
// de plus. Chaque sommet porte sa matière et sa place dans le dessin.
import { type BufferGeometry, Float32BufferAttribute } from 'three'

import { hash } from './noise.ts'

export type Skin = 'brick' | 'wood' | 'metal' | 'stone'

const KIND: Record<Skin, number> = { brick: 1, wood: 2, metal: 3, stone: 4 }

/** Une brique : sa largeur et sa hauteur, joint compris. */
export const BRICK_SIZE = [0.36, 0.25] as const

/** Un mur rond se déroule ; la couture tombe derrière, du côté de -z. */
function unrolled(geo: BufferGeometry): Float32Array {
  const pos = geo.attributes.position
  let r = 0
  let low = Number.POSITIVE_INFINITY
  for (let i = 0; i < pos.count; i++) {
    r = Math.max(r, Math.hypot(pos.getX(i), pos.getZ(i)))
    low = Math.min(low, pos.getY(i))
  }
  const round = Math.max(6, Math.round((Math.PI * 2 * r) / BRICK_SIZE[0]))
  const out = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i += 3) {
    const turns = [0, 1, 2].map(
      (k) => Math.atan2(pos.getX(i + k), pos.getZ(i + k)) / (Math.PI * 2),
    )
    const most = Math.max(...turns)
    for (let k = 0; k < 3; k++) {
      const turn = most - turns[k] > 0.5 ? turns[k] + 1 : turns[k]
      out.set(
        [KIND.brick, turn * round, (pos.getY(i + k) - low) / BRICK_SIZE[1]],
        (i + k) * 3,
      )
    }
  }
  return out
}

/** La place de chaque sommet dans le dessin, prise sur la forme avant sa pose. */
export function skinOf(
  geo: BufferGeometry,
  skin: Skin,
  at: readonly [number, number, number] = [0, 0, 0],
): Float32BufferAttribute {
  if (skin === 'brick') {
    return new Float32BufferAttribute(unrolled(geo), 3)
  }
  const pos = geo.attributes.position
  geo.computeBoundingBox()
  const { min, max } = geo.boundingBox ?? { min: at, max: at }
  const spans =
    'x' in min && 'x' in max
      ? [max.x - min.x, max.y - min.y, max.z - min.z]
      : [1, 1, 1]
  // Le fil du bois court dans la longueur ; deux pièces ne se répètent pas.
  const long = spans.indexOf(Math.max(...spans))
  const shift = hash(at[0] * 3.1 + at[2], at[1] * 2.3 + spans[long]) * 9
  const out = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const v = [pos.getX(i), pos.getY(i), pos.getZ(i)]
    const across = v[(long + 1) % 3] + v[(long + 2) % 3]
    out.set([KIND[skin], v[long] + shift, across + shift], i * 3)
  }
  return new Float32BufferAttribute(out, 3)
}

/** Des briques aux coins ronds ; par plaques, l'enduit les recouvre encore. */
const BRICKS = `
          vec2 size = vec2(${BRICK_SIZE[0]}, ${BRICK_SIZE[1]});
          float soft = fwidth(vSkin.z) * size.y;
          vec2 q = vSkin.yz;
          float row = floor(q.y);
          q.x += 0.5 * mod(row, 2.0);
          vec2 id = vec2(floor(q.x), row);
          vec2 f = fract(q) - 0.5;
          vec4 cloth = texture2D(uNoise, vSkin.yz * vec2(0.075, 0.05));
          float rough = texture2D(uNoise, vSkin.yz * 0.31).g - 0.5;
          vec2 e = abs(f) * size - size * 0.5 + 0.052;
          float gap = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.04 + rough * 0.012;
          float body = 1.0 - smoothstep(-soft, soft, gap);
          float pick = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.55);
          vec3 fired = diffuseColor.rgb * mix(0.84, 1.14, pick);
          fired = mix(fired, fired * vec3(1.16, 0.98, 0.8), step(0.8, pick));
          float rim = smoothstep(-0.035, 0.0, gap);
          fired *= 1.0 + rim * f.y * 0.55 + rough * 0.16;
          float coat = smoothstep(0.53, 0.55, cloth.r + rough * 0.07);
          float lip = coat * smoothstep(0.59, 0.55, cloth.r + rough * 0.07);
          vec3 render = diffuseColor.rgb * vec3(1.2, 1.14, 1.06) * (1.0 + rough * 0.12 + lip * 0.16);
          diffuseColor.rgb = mix(mix(diffuseColor.rgb * 0.62, fired, body), render, coat);
          diffuseColor.rgb *= 1.0 + (cloth.r - 0.5) * 0.35;`

/** Le fil du bois : des veines franches qui ondulent, coupées par endroits. */
const WOOD = `
          float wander = texture2D(uNoise, vSkin.yz * vec2(0.16, 0.42)).r;
          float vein = abs(fract(vSkin.z * 7.0 + wander * 5.0) - 0.5) * 2.0;
          float broken = smoothstep(0.38, 0.52, texture2D(uNoise, vSkin.yz * vec2(0.5, 1.3)).g);
          float fibre = texture2D(uNoise, vSkin.yz * vec2(0.22, 2.6)).g - 0.5;
          diffuseColor.rgb *= 1.0 - smoothstep(0.24, 0.08, vein) * broken * 0.34
            + smoothstep(0.3, 0.5, vein) * smoothstep(0.75, 0.5, vein) * 0.07 + fibre * 0.42;`

/** Le métal : un brossage léger, des rayures claires, une patine aux bords nets. */
const METAL = `
          float brush = texture2D(uNoise, vSkin.yz * vec2(0.3, 2.4)).g - 0.5;
          float bloom = texture2D(uNoise, vSkin.yz * 0.23 + 0.4).r + brush * 0.1;
          float patina = smoothstep(0.56, 0.59, bloom);
          float nick = smoothstep(0.71, 0.75, texture2D(uNoise, vec2(vSkin.y * 0.2 + vSkin.z * 1.1, vSkin.z * 0.16 + 0.3)).g);
          diffuseColor.rgb *= 1.0 + brush * 0.3 - patina * 0.17 + nick * 0.28;`

/** La pierre : des éclats éclairés d'un bord, quelques fissures, du grain. */
const STONE = `
          float flake = texture2D(uNoise, vSkin.yz * 0.34).b;
          float lean = flake - texture2D(uNoise, vSkin.yz * 0.34 + vec2(0.01, -0.016)).b;
          float aged = smoothstep(0.46, 0.54, texture2D(uNoise, vSkin.yz * 0.21).r);
          float pit = smoothstep(0.13, 0.09, texture2D(uNoise, vSkin.yz * 0.8).a) * (1.0 - aged);
          diffuseColor.rgb *= 1.0 + clamp(lean * 2.4, -0.22, 0.26) * (0.4 + aged * 0.6)
            - smoothstep(0.06, 0.025, flake) * aged * 0.34 - pit * 0.2;`

export const SKINS = `
        if (vSkin.x > 0.5) {
          if (vSkin.x < 1.5) {${BRICKS}
          } else if (vSkin.x < 2.5) {${WOOD}
          } else if (vSkin.x < 3.5) {${METAL}
          } else {${STONE}
          }
        }`

/** Seul le métal accroche un reflet. */
export const SKIN_GLOSS = `
        if (vSkin.x > 2.5 && vSkin.x < 3.5) { roughnessFactor = 0.42; }`
