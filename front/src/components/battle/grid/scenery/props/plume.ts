// La fumée du décor : des bouffées rondes et pleines, comme dessinées.
import type { Actor } from '../life.ts'
import type { Paint } from '../modeling.ts'
import { hash } from '../noise.ts'
import { puff } from '../vapour.ts'

const ease = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Le panache : des bouffées qui enflent, penchent au vent, puis fondent. */
export const plume = (
  id: string,
  count: number,
  from: readonly [number, number, number],
  {
    seed,
    paint,
    rise,
    drift: [dx, dz],
    size,
    speed,
  }: {
    seed: number
    paint: Paint
    rise: number
    /** Où le vent porte la fin du panache, dans le repère du modèle. */
    drift: readonly [number, number]
    size: number
    speed: number
  },
): Actor => ({
  id,
  count,
  puff: true,
  parts: [{ geometry: puff(seed, paint) }],
  pose: (i, t, out) => {
    const u = (t * speed + (i + hash(i, seed) * 0.5) / count) % 1
    const away = u ** 1.5
    const sway = Math.sin(t * 0.5 + i * 2.1) * 0.12 * u
    out.x = from[0] + away * dx + (hash(i, seed, 3) - 0.5) * 0.35 * size + sway
    out.z = from[2] + away * dz + (hash(i, seed, 4) - 0.5) * 0.35 * size
    out.y = from[1] + rise * (1 - (1 - u) ** 1.6)
    out.yaw = t * 0.25 + i * 2
    out.roll = Math.sin(t * 0.4 + i) * 0.2
    // La fumée ne rapetisse pas : elle se troue et se dissout.
    out.veil = ease(1, 0.55, u)
    out.size =
      size *
      (0.45 + u * 0.9) *
      ease(0, 0.14, u) *
      (0.8 + hash(i, seed, 5) * 0.4)
  },
})
