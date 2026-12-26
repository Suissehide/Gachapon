// Les matières des sorts : traînée de lame, colonne d'énergie, bulle, éclats.
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  ShaderMaterial,
  type Texture,
} from 'three'

const UV = `varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

const see = (color: string, vertexShader: string, fragmentShader: string) =>
  new ShaderMaterial({
    uniforms: { uT: { value: 0 }, uColor: { value: new Color(color) } },
    vertexShader,
    fragmentShader: `${fragmentShader}
#include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
  })

/** Une lame qui balaie un croissant : cœur blanc, bord à la couleur du coup. */
export const slashMaterial = (color: string) =>
  see(
    color,
    UV,
    `uniform float uT; uniform vec3 uColor; varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float a = atan(p.y, p.x) / 3.14159;
  float along = (a + 0.8) / 1.6;
  float head = smoothstep(0.0, 0.42, uT) * 1.35;
  float tail = smoothstep(0.18, 1.0, uT) * 1.2;
  float body = smoothstep(tail - 0.12, tail + 0.25, along) * (1.0 - smoothstep(head - 0.1, head, along));
  float width = 0.3 * sin(clamp(along, 0.0, 1.0) * 3.14159);
  float d = abs(length(p) - 0.74 + width * 0.35);
  float blade = 1.0 - smoothstep(width * 0.55, width * 0.7 + 0.004, d);
  float core = 1.0 - smoothstep(width * 0.1, width * 0.42 + 0.004, d);
  float alpha = blade * body * step(0.02, width);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(mix(uColor, vec3(1.0), core), alpha);`,
  )

/** Une colonne qui jaillit ou s'abat, zébrée de filets qui montent. */
export const columnMaterial = (color: string) =>
  see(
    color,
    UV,
    `uniform float uT; uniform vec3 uColor; varying vec2 vUv;
void main() {
  float open = smoothstep(0.0, 0.14, uT) * (1.0 - smoothstep(0.5, 1.0, uT));
  float streak = sin(vUv.x * 75.0 + sin(vUv.y * 7.0 - uT * 16.0) * 1.6) * 0.5 + 0.5;
  float flow = sin(vUv.x * 31.0 - vUv.y * 9.0 + uT * 38.0) * 0.5 + 0.5;
  float fade = pow(1.0 - vUv.y, 0.75);
  float alpha = open * fade * (0.34 + streak * 0.36 + flow * 0.24);
  vec3 c = mix(uColor, vec3(1.0), smoothstep(0.55, 1.0, streak * flow + (1.0 - vUv.y) * 0.3));
  gl_FragColor = vec4(c, alpha);`,
  )

/** La bulle d'un bouclier : invisible de face, vive sur le bord, alvéolée. */
export const wardMaterial = (color: string) => {
  const made = see(
    color,
    `varying vec3 vN; varying vec3 vP;
void main() { vN = normalize(normalMatrix * normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    `uniform float uT; uniform float uHit; uniform float uOn; uniform vec3 uColor; varying vec3 vN; varying vec3 vP;
float cell(vec2 p) {
  vec2 s = vec2(1.0, 1.732);
  vec2 a = mod(p, s) - s * 0.5;
  vec2 b = mod(p - s * 0.5, s) - s * 0.5;
  vec2 g = dot(a, a) < dot(b, b) ? a : b;
  g = abs(g);
  return max(dot(g, vec2(0.5, 0.866)), g.x);
}
void main() {
  float rim = pow(1.0 - abs(vN.z), 2.2);
  float net = smoothstep(0.43, 0.5, cell(vec2(atan(vP.x, vP.z) * 3.2, vP.y * 4.6)));
  float wave = exp(-pow((vP.y + 1.0 - fract(uT * 0.45) * 2.6) * 4.0, 2.0));
  float alpha = uOn * (0.06 + rim * 0.75 + net * (0.12 + rim * 0.3 + wave * 0.4 + uHit * 0.7) + uHit * 0.28);
  gl_FragColor = vec4(mix(uColor, vec3(1.0), clamp(rim * 0.35 + uHit * 0.6 + net * 0.2, 0.0, 1.0)), min(alpha, 0.92));`,
  )
  made.uniforms.uHit = { value: 0 }
  made.uniforms.uOn = { value: 0 }
  return made
}

/** La carte qui vole en éclats : chaque triangle part de son côté. */
export function shatterMaterial(map: Texture): ShaderMaterial {
  const made = see(
    '#ffffff',
    `attribute vec3 aMid; attribute vec4 aSeed; uniform float uT; varying vec2 vUv; varying float vLit;
mat3 turn(vec3 axis, float a) {
  float c = cos(a), s = sin(a); vec3 k = normalize(axis);
  return mat3(c + k.x*k.x*(1.0-c), k.x*k.y*(1.0-c)+k.z*s, k.x*k.z*(1.0-c)-k.y*s,
    k.y*k.x*(1.0-c)-k.z*s, c + k.y*k.y*(1.0-c), k.y*k.z*(1.0-c)+k.x*s,
    k.z*k.x*(1.0-c)+k.y*s, k.z*k.y*(1.0-c)-k.x*s, c + k.z*k.z*(1.0-c));
}
void main() {
  vUv = uv;
  float t = max(0.0, uT - aSeed.w * 0.16);
  vec3 out_ = normalize(vec3(aMid.x, (aMid.y - 0.6) * 0.8, 0.35 + aSeed.z * 0.9));
  vec3 p = turn(aSeed.xyz - 0.5, t * (5.0 + aSeed.x * 9.0)) * (position - aMid) * (1.0 - smoothstep(0.55, 1.0, uT));
  p += aMid + out_ * (1.0 - exp(-t * 3.2)) * (0.75 + aSeed.y * 0.95);
  p.y -= t * t * 2.1;
  vLit = 1.0 - smoothstep(0.0, 0.3, uT);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,
    `uniform sampler2D uMap; varying vec2 vUv; varying float vLit;
void main() {
  vec4 ink = texture2D(uMap, vUv);
  if (ink.a < 0.4) discard;
  gl_FragColor = vec4(mix(ink.rgb, vec3(1.0), vLit * 0.75), 1.0);`,
  )
  made.uniforms.uMap = { value: map }
  made.transparent = false
  made.depthWrite = true
  return made
}

/** La carte découpée en triangles irréguliers, prêts à se séparer. */
export function shatterGeometry(w: number, h: number): BufferGeometry {
  const [cols, rows] = [6, 9]
  const point = (i: number, j: number): [number, number] => {
    const inside = i > 0 && i < cols && j > 0 && j < rows
    const wobble = (k: number) =>
      inside ? (Math.sin(i * 12.9 + j * 78.2 + k * 37.7) * 0.5) % 1 : 0
    return [
      ((i + wobble(1) * 0.7) / cols - 0.5) * w,
      ((j + wobble(2) * 0.7) / rows) * h,
    ]
  }
  const position: number[] = []
  const uv: number[] = []
  const mid: number[] = []
  const seed: number[] = []
  let n = 0
  const piece = (...corners: [number, number][]) => {
    const cx = (corners[0][0] + corners[1][0] + corners[2][0]) / 3
    const cy = (corners[0][1] + corners[1][1] + corners[2][1]) / 3
    n += 1
    const pick = (k: number) =>
      Math.abs(Math.sin(n * 91.7 + k * 47.3) * 43.7) % 1
    const own = [pick(1), pick(2), pick(3), pick(4)]
    for (const [x, y] of corners) {
      position.push(x, y, 0)
      uv.push(x / w + 0.5, y / h)
      mid.push(cx, cy, 0)
      seed.push(...own)
    }
  }
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const [a, b, c, d] = [
        point(i, j),
        point(i + 1, j),
        point(i + 1, j + 1),
        point(i, j + 1),
      ]
      if ((i + j) % 2) {
        piece(a, b, c)
        piece(a, c, d)
      } else {
        piece(a, b, d)
        piece(b, c, d)
      }
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(position, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setAttribute('aMid', new Float32BufferAttribute(mid, 3))
  geo.setAttribute('aSeed', new Float32BufferAttribute(seed, 4))
  return geo
}

let rune: CanvasTexture | null = null
/** Le cercle d'incantation : anneaux, étoile et graduations, en blanc. */
export function runeTexture(): CanvasTexture {
  if (rune) {
    return rune
  }
  const S = 512
  const canvas = document.createElement('canvas')
  canvas.width = S
  canvas.height = S
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.translate(S / 2, S / 2)
    ctx.strokeStyle = '#ffffff'
    ctx.fillStyle = '#ffffff'
    const circle = (r: number, width: number) => {
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.stroke()
    }
    circle(244, 9)
    circle(222, 3)
    circle(168, 6)
    circle(74, 5)
    for (const phase of [0, Math.PI / 3]) {
      ctx.lineWidth = 6
      ctx.beginPath()
      for (let i = 0; i < 3; i++) {
        const a = phase + (i / 3) * Math.PI * 2 - Math.PI / 2
        ctx.lineTo(Math.cos(a) * 168, Math.sin(a) * 168)
      }
      ctx.closePath()
      ctx.stroke()
    }
    for (let i = 0; i < 36; i++) {
      ctx.save()
      ctx.rotate((i / 36) * Math.PI * 2)
      ctx.fillRect(-3, -214, 6, i % 3 ? 14 : 34)
      ctx.restore()
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2
      ctx.beginPath()
      ctx.arc(Math.cos(a) * 168, Math.sin(a) * 168, 15, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  rune = new CanvasTexture(canvas)
  return rune
}
