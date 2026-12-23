import { describe, expect, it } from 'vitest'

import { createPace } from './quality.ts'

const run = (dt: number, frames: number) => {
  const pace = createPace()
  return Array.from({ length: frames }, () => pace(dt)).filter(Boolean).length
}

describe('createPace', () => {
  it('leaves a smooth scene alone', () => {
    expect(run(1 / 60, 600)).toBe(0)
  })
  it('asks for a lighter render when frames drag on, one step at a time', () => {
    expect(run(1 / 25, 65)).toBe(1)
    expect(run(1 / 25, 119)).toBe(1)
    expect(run(1 / 25, 120)).toBe(2)
  })
  it('ignores the gap left by a hidden tab', () => {
    const pace = createPace()
    const seen = Array.from({ length: 300 }, (_, i) =>
      pace(i % 10 === 5 ? 3 : 1 / 60),
    )
    expect(seen).not.toContain(true)
  })
})
