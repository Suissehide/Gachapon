import { describe, expect, it } from 'vitest'

import { createPace, type Device, OVERWHELMED, tierOf } from './quality.ts'

const run = (dt: number, frames: number) => {
  const pace = createPace()
  return Array.from({ length: frames }, () => pace(dt)).filter(Boolean).length
}

describe('createPace', () => {
  it('leaves a smooth scene alone', () => {
    expect(run(1 / 60, 600)).toBe(0)
  })
  it('asks for a lighter render when frames drag on, one step at a time', () => {
    // 50 images de mise en route, puis 45 observées, puis 10 passées et 45.
    expect(run(1 / 25, 90)).toBe(0)
    expect(run(1 / 25, 100)).toBe(1)
    expect(run(1 / 25, 160)).toBe(2)
  })
  it('keeps the picture sharp through the stutters of a loading team', () => {
    for (const hz of [60, 120]) {
      const pace = createPace()
      const seen = Array.from({ length: hz * 10 }, (_, i) =>
        pace(i % 40 === 0 ? 0.18 : 1 / hz),
      )
      expect(seen.every((slow) => slow === 0)).toBe(true)
    }
  })
  it('gives the frame length, so that power saving is not taken for a struggle', () => {
    const slowest = (dt: number) => {
      const pace = createPace()
      return Math.max(...Array.from({ length: 200 }, () => pace(dt)))
    }
    expect(slowest(1 / 30)).toBeGreaterThan(0)
    expect(slowest(1 / 30)).toBeLessThan(OVERWHELMED)
    expect(slowest(1 / 18)).toBeGreaterThan(OVERWHELMED)
  })
  it('judges a crawling scene in seconds, not in frames', () => {
    expect(run(1, 20)).toBeGreaterThan(1)
  })
  it('ignores the gap left by a hidden tab', () => {
    const pace = createPace()
    const seen = Array.from({ length: 300 }, (_, i) =>
      pace(i % 10 === 5 ? 3 : 1 / 60),
    )
    expect(seen.every((slow) => slow === 0)).toBe(true)
  })
})

describe('tierOf', () => {
  const computer: Device = { small: false, memory: 8, cores: 8 }
  // Safari tait la mémoire et n'annonce que quatre cœurs.
  const iphone: Device = { small: true, cores: 4 }
  const modest: Device = { small: true, memory: 2, cores: 8 }

  it('fits the device by itself', () => {
    expect(tierOf('auto', false, computer)).toBe('full')
    expect(tierOf('auto', false, iphone)).toBe('simple')
    expect(tierOf('auto', false, modest)).toBe('light')
  })
  it('stays light once the device has struggled', () => {
    expect(tierOf('auto', true, computer)).toBe('light')
  })
  it('lets the player decide', () => {
    expect(tierOf('light', false, computer)).toBe('light')
    expect(tierOf('high', true, modest)).toBe('simple')
    expect(tierOf('high', true, computer)).toBe('full')
  })
})
