import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  Vector4,
} from 'three'

import { getRarityTone } from '../../shared/tcg-card/config.ts'
import { NOISE_GLSL } from '../scene/shaderLib.ts'
import { ACTS, type TransmuteRarity } from './acts.ts'
import {
  type Bit,
  createDropSim,
  KIND,
  MAX_BITS,
  type Shield,
  speedOf,
  stepDrops,
} from './dropSim.ts'
import type { TideState } from './Tide.tsx'

const VERTEX = /* glsl */ `
  attribute vec4 iBox;   // center, half extents
  attribute vec4 iForm;  // axis, radius, kind
  attribute vec4 iLook;  // two shape numbers, seed, opacity
  uniform vec2 uSize, uShake;
  varying vec2 vP, vAxis, vScreen;
  varying vec4 vLook;
  varying vec2 vForm;
  void main() {
    vP = position.xy * 2.0 * iBox.zw;
    vAxis = iForm.xy;
    vForm = iForm.zw;
    vLook = iLook;
    vec2 at = iBox.xy + vP.y * vAxis + vP.x * vec2(vAxis.y, -vAxis.x);
    vScreen = at;
    at += uShake;
    gl_Position = vec4(at.x * 2.0 / uSize.x, at.y * 2.0 - 1.0, 0.0, 1.0);
  }
`
const FRAGMENT = /* glsl */ `
  uniform vec3 uHex, uLight, uDark;
  uniform vec2 uSize;
  uniform vec4 uCard; // center y, half width, half height, on
  uniform float uGlow, uMetal;
  varying vec2 vP, vAxis, vScreen;
  varying vec4 vLook;
  varying vec2 vForm;
  ${NOISE_GLSL}
  const vec2 SUN = vec2(-0.566, 0.824);

  // Thick water: dark rim, sharp glint, and the light it gathers opposite.
  // n: screen-facing normal, 0 at the heart, 1 at the edge.
  vec4 water(vec2 n) {
    float l = min(length(n), 1.0);
    float up = dot(n, SUN);
    vec3 c = mix(uHex, uDark, clamp(0.12 + up * 0.55, 0.0, 0.6));
    float gather = smoothstep(0.05, 0.75, -up) * smoothstep(1.0, 0.72, l);
    c = mix(c, uLight, gather * 0.85);
    c = mix(c, uDark, smoothstep(0.7, 0.97, l) * 0.7);
    float edge = smoothstep(0.09, 0.02, abs(l - 0.84)) * smoothstep(0.3, 0.75, -up);
    c = mix(c, vec3(1.0), edge * 0.65);
    float a = mix(0.56, 0.94, smoothstep(0.45, 0.95, l)) + gather * 0.2;
    // Violet that shines from within
    c = mix(c, mix(uLight, vec3(1.0), 0.45), uGlow * (1.0 - smoothstep(0.0, 0.75, l)) * 0.75);
    a += uGlow * 0.25;
    // Liquid gold: a hard horizon instead of transparency
    float m = n.y * 0.5 + 0.5 - n.x * 0.12;
    vec3 gold = mix(uDark * 0.75, uHex, smoothstep(0.08, 0.42, m));
    gold = mix(gold, vec3(1.0, 0.94, 0.68), smoothstep(0.5, 0.6, m) * smoothstep(0.86, 0.7, m));
    gold = mix(gold, uLight, smoothstep(0.2, 0.05, abs(m - 0.16)) * 0.5);
    gold = mix(gold, uDark, smoothstep(0.8, 1.0, l) * 0.6);
    c = mix(c, gold, uMetal);
    a = mix(a, 1.0, uMetal);
    vec2 g = n - SUN * 0.56;
    g = vec2(dot(g, vec2(SUN.y, -SUN.x)) * 0.62, dot(g, SUN));
    float glint = max(smoothstep(0.17, 0.1, length(g)), smoothstep(0.09, 0.05, length(n - SUN * 0.56 - vec2(0.36, 0.1))));
    c = mix(c, vec3(1.0), glint);
    return vec4(c, clamp(max(a, glint), 0.0, 1.0));
  }
  vec2 toScreen(vec2 n) { return n.y * vAxis + n.x * vec2(vAxis.y, -vAxis.x); }
  // Normal of a shape known only by its signed distance
  vec2 bulge(float d, float thick) {
    vec2 g = vec2(dFdx(d), dFdy(d));
    return g / max(length(g), 1e-6) * (1.0 - clamp(-d / thick, 0.0, 1.0));
  }

  void main() {
    float r = vForm.x, px = uSize.y, seed = vLook.z;
    vec4 o = vec4(0.0);
    float cover = 0.0;
    if (vForm.y < 0.5) {
      // Drop: stretched by speed, round at rest. x: stretch, y: blur
      float s = vLook.x, blur = vLook.y;
      vec2 half_ = vec2(r / sqrt(s), r * s);
      vec2 q = vP / half_;
      q.x /= mix(1.0, mix(0.55, 1.0, smoothstep(-1.0, 0.3, q.y)), clamp((s - 1.0) * 1.3, 0.0, 1.0));
      float l = length(q);
      float soft = max(px * 1.3 / half_.x, blur);
      cover = smoothstep(1.0 + soft * 0.5, 1.0 - soft * 0.5 - blur * 0.4, l);
      o = water(toScreen(q) * (1.0 - blur * 0.25));
      o.a *= 1.0 - blur * 0.45;
    } else if (vForm.y < 1.5) {
      // Strand: a thread that pinches into beads. x: pinch, y: beads
      float along = vLook.y;
      float len = abs(along);
      float beads = floor(vLook.w * 10.0 + 0.5);
      float k = vP.y / len;
      float x = vP.x - (seed * 7.0 - floor(seed * 7.0) - 0.5) * 0.05 * len * (1.0 - k * k);
      float w = r * mix(0.5, 1.15, k * 0.5 + 0.5);
      float turn = (k * 0.5 + 0.5) * beads;
      // Round beads, uneven, joined by a thinning neck
      float f = fract(turn) * 2.0 - 1.0;
      float bead = max(0.12, sqrt(max(0.0, 1.0 - f * f))) * (0.8 + 0.8 * hash21(vec2(floor(turn), seed)));
      w *= mix(1.0, bead, smoothstep(0.45, 1.0, vLook.x));
      w *= sqrt(max(0.0, 1.0 - pow(abs(k), 6.0)));
      if (w < px * 0.4) discard;
      float e = x / w;
      cover = smoothstep(1.0 + px / w, 1.0 - px / w, abs(e)) / vLook.w;
      float tilt = f * smoothstep(0.45, 1.0, vLook.x) * 0.6;
      o = water(toScreen(vec2(e, tilt * sqrt(max(0.0, 1.0 - min(e * e, 1.0))))));
    } else if (vForm.y < 2.5) {
      // Ripple on the brew, and the crown it throws up. x: progress
      float k = vLook.x;
      vec2 q = vec2(vP.x, vP.y / 0.3) / r;
      float l = length(q);
      float wave = 0.25 + 0.72 * (1.0 - (1.0 - k) * (1.0 - k));
      float ring = smoothstep(0.13, 0.03, abs(l - wave)) + 0.6 * smoothstep(0.1, 0.02, abs(l - wave * 0.55)) * step(0.15, k);
      float shade = smoothstep(0.16, 0.04, abs(l - wave + 0.13));
      float lip = 0.0;
      float rise = sin(min(k * 2.6, 1.0) * 3.1416) * 0.3;
      float spread = 0.28 + k * 0.5;
      float side = abs(vP.x / r) / spread;
      float h = vP.y / r;
      float jag = 0.65 + 0.35 * sin(vP.x / r * 21.0 + seed * 30.0);
      lip = smoothstep(0.0, 0.12, side - 0.45) * smoothstep(1.12, 0.95, side) * step(0.0, h) * smoothstep(rise * jag + 0.03, rise * jag - 0.03, h) * step(0.02, rise);
      cover = 1.0;
      float bright = clamp(ring + lip * 0.85, 0.0, 1.0);
      o = vec4(mix(uDark, mix(uLight, vec3(1.0), 0.5), bright / max(bright + shade * 0.5, 0.001)), clamp(bright * 0.8 + shade * 0.3, 0.0, 1.0) * pow(1.0 - k, 1.2));
    } else {
      // Splat on the glass. x: trail length, y: time since impact
      float trail = vLook.x, hit = vLook.y;
      vec2 p = vP + vec2(0.0, trail * 0.5);
      float a = atan(p.y, p.x);
      float grow = 1.0 - exp(-hit * 26.0);
      float rag = vnoise(vec2(cos(a), sin(a)) * 2.4 + seed * 90.0) - 0.5;
      // Flat and ragged at the hit, gathers into a hanging drop
      float calm = smoothstep(0.1, 0.55, hit);
      float R = r * grow * mix(1.2 + 0.7 * rag, 0.82 + 0.16 * rag, calm);
      float d = length(p * vec2(1.0, mix(1.0, p.y > 0.0 ? 0.72 : 1.0, calm))) - R;
      float up = clamp(p.y / max(trail, 0.001), 0.0, 1.0);
      float w = r * (0.5 - 0.36 * up) * (0.75 + 0.5 * vnoise(vec2(p.y * 40.0, seed * 50.0)));
      float t = p.y < 0.0 || trail < 0.004 ? 1.0 : max(abs(p.x) - w, p.y - trail);
      float s = r * 0.5;
      float m = clamp(0.5 + 0.5 * (t - d) / s, 0.0, 1.0);
      d = mix(t, d, m) - s * m * (1.0 - m);
      for (int i = 0; i < 6; i++) {
        float f = float(i);
        float b = f * 1.05 + seed * 20.0 + hash21(vec2(f, seed)) * 0.8;
        float far = r * grow * (1.5 + 0.9 * hash21(vec2(seed, f)));
        d = min(d, length(p - vec2(cos(b), sin(b)) * far - vec2(0.0, trail)) - r * (0.08 + 0.13 * hash21(vec2(f + 3.0, seed))));
      }
      cover = smoothstep(px, -px, d);
      o = water(bulge(d, r * 0.55));
      o.a *= 0.9;
    }
    // Once the card has settled, everything passes behind it
    vec2 e = abs(vec2(vScreen.x, vScreen.y - uCard.x)) - uCard.yz + 0.025;
    float card = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.025;
    cover *= mix(1.0, smoothstep(-px, px, card), uCard.w);
    float alpha = o.a * cover * vLook.w;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(clamp(o.rgb, 0.0, 1.0) * alpha, alpha);
  }
`

type Buffers = {
  box: InstancedBufferAttribute
  form: InstancedBufferAttribute
  look: InstancedBufferAttribute
}

/** Écrit une goutte à la place `i` des tampons. */
function write(to: Buffers, i: number, b: Bit) {
  const fade = Math.min(1, (b.life - b.age) / 0.25)
  if (b.kind === KIND.strand) {
    const dx = b.x - b.tx
    const dy = b.y - b.ty
    const long = Math.max(1e-4, Math.hypot(dx, dy))
    const half = long / 2 + b.r * 1.2
    const k = b.age / b.life
    to.box.setXYZW(
      i,
      (b.x + b.tx) / 2,
      (b.y + b.ty) / 2,
      b.r * 2.6 + half * 0.2,
      half,
    )
    to.form.setXYZW(i, dx / long, dy / long, b.r, b.kind)
    to.look.setXYZW(i, 0.12 + 0.92 * k ** 1.6, half, b.seed, b.beads / 10)
    return
  }
  if (b.kind === KIND.ripple) {
    to.box.setXYZW(i, b.x, b.y, b.r * 1.15, b.r * 0.6)
    to.form.setXYZW(i, 0, 1, b.r, b.kind)
    to.look.setXYZW(i, b.age / b.life, 0, b.seed, 0.7)
    return
  }
  if (b.kind === KIND.splat) {
    const trail = b.ty
    to.box.setXYZW(i, b.x, b.y + trail / 2, b.r * 2.8, trail / 2 + b.r * 2.8)
    to.form.setXYZW(i, 0, 1, b.r, b.kind)
    to.look.setXYZW(i, trail, b.age, b.seed, b.age > 0 ? fade : 0)
    return
  }
  const v = speedOf(b)
  // La tension la ramène au rond ; lente, elle tremble comme une gelée
  const jelly =
    Math.sin(b.age * (16 + 0.16 / b.r) + b.seed * 6) * 0.16 * Math.exp(-v * 1.4)
  const stretch = Math.max(
    0.8,
    1 + Math.min(b.near ? 0.15 : 0.55, v * 0.4) + jelly,
  )
  const blur = b.near ? 0.5 : 0
  const born = Math.min(1, b.age / 0.05)
  to.box.setXYZW(i, b.x, b.y, b.r * 1.7, b.r * stretch * 1.5)
  const still = v < 1e-3
  to.form.setXYZW(i, still ? 0 : b.vx / v, still ? 1 : b.vy / v, b.r, b.kind)
  to.look.setXYZW(i, stretch, blur, b.seed, born * fade)
}

/** Gouttes de l'éclatement. `card` : ce qui doit rester lisible. */
export function Drops({
  tide,
  rarity,
  card,
  small,
}: {
  tide: TideState
  rarity: TransmuteRarity
  card: Shield
  small: boolean
}) {
  const sim = useRef(createDropSim())
  const last = useRef(tide.time)
  const fx = useMemo(() => {
    const tone = getRarityTone(rarity)
    const raw = (hex: string) => new Color(hex).convertLinearToSRGB()
    const geometry = new InstancedBufferGeometry()
    const quad = new PlaneGeometry(1, 1)
    geometry.index = quad.index
    geometry.setAttribute('position', quad.attributes.position)
    const buffer = () =>
      new InstancedBufferAttribute(new Float32Array(MAX_BITS * 4), 4).setUsage(
        DynamicDrawUsage,
      ) as InstancedBufferAttribute
    const to = { box: buffer(), form: buffer(), look: buffer() }
    geometry.setAttribute('iBox', to.box)
    geometry.setAttribute('iForm', to.form)
    geometry.setAttribute('iLook', to.look)
    geometry.instanceCount = 0
    const material = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        uHex: { value: raw(tone.hex) },
        uLight: { value: raw(tone.light) },
        uDark: { value: raw(tone.dark) },
        uSize: { value: new Vector2(1, 0.001) },
        uShake: { value: tide.shake },
        uCard: { value: new Vector4() },
        uGlow: { value: rarity === 'EPIC' ? 1 : 0 },
        uMetal: { value: rarity === 'LEGENDARY' ? 1 : 0 },
      },
      transparent: true,
      premultipliedAlpha: true,
      depthTest: false,
      depthWrite: false,
    })
    return { geometry, material, to }
  }, [rarity, tide])
  useEffect(
    () => () => {
      fx.geometry.dispose()
      fx.material.dispose()
    },
    [fx],
  )

  useFrame(({ size }) => {
    const dt = tide.time - last.current
    last.current = tide.time
    if (tide.pop <= 0) {
      return
    }
    const wide = size.width / size.height
    stepDrops(sim.current, dt, tide, ACTS[rarity].splash, {
      wide,
      share: small ? 0.55 : 1,
      card,
    })
    const u = fx.material.uniforms
    u.uSize.value.set(wide, 1 / size.height)
    u.uCard.value.set(
      card.y,
      card.halfW,
      card.halfH,
      Math.min(1, Math.max(0, (tide.pop - 0.2) / 0.08)),
    )
    // Les plus proches de l'œil par-dessus
    const { bits } = sim.current
    const near = (b: Bit) => b.near || b.kind === KIND.splat
    let i = 0
    for (const front of [false, true]) {
      for (const b of bits) {
        if (near(b) === front) {
          write(fx.to, i++, b)
        }
      }
    }
    fx.geometry.instanceCount = i
    for (const attribute of Object.values(fx.to)) {
      attribute.needsUpdate = true
    }
  })

  return (
    <mesh
      geometry={fx.geometry}
      material={fx.material}
      frustumCulled={false}
      renderOrder={13}
    />
  )
}
