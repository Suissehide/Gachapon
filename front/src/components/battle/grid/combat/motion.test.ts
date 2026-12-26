import { describe, expect, it } from 'vitest'

import {
  CONTACT,
  type Gesture,
  gestureOf,
  gesturePose,
  recoil,
  timingOf,
} from './motion.ts'

const GESTURES: Gesture[] = [
  'cleave',
  'slam',
  'flurry',
  'shoot',
  'cast',
  'bless',
]

describe('gesturePose', () => {
  it('part de sa case et y revient, droite', () => {
    for (const gesture of GESTURES) {
      for (const u of [0, 1]) {
        const { spin, ...pose } = gesturePose(gesture, u)
        for (const value of Object.values(pose)) {
          expect(value).toBeCloseTo(0, 5)
        }
        expect(Math.cos(spin)).toBeCloseTo(1, 5)
      }
    }
  })

  it('touche sa cible au contact, en mêlée seulement', () => {
    for (const gesture of GESTURES) {
      const melee = ['cleave', 'slam', 'flurry'].includes(gesture)
      expect(gesturePose(gesture, CONTACT).along).toBeCloseTo(melee ? 1 : 0, 5)
    }
  })

  it('ne saute pas d’une image à l’autre', () => {
    for (const gesture of GESTURES) {
      for (let i = 0; i < 100; i++) {
        const a = gesturePose(gesture, i / 100)
        const b = gesturePose(gesture, (i + 1) / 100)
        expect(Math.abs(b.along - a.along)).toBeLessThan(0.12)
        expect(Math.abs(b.lift - a.lift)).toBeLessThan(0.16)
      }
    }
  })
})

describe('gestureOf', () => {
  it('suit la distance avant l’archétype', () => {
    expect(gestureOf('TANK', false)).toBe('slam')
    expect(gestureOf('TANK', true)).toBe('shoot')
    expect(gestureOf('MAGE', true)).toBe('cast')
    expect(gestureOf('ASSASSIN', false)).toBe('flurry')
  })
})

describe('recoil', () => {
  it('ne vaut rien hors du coup', () => {
    expect(recoil(-1)).toBe(0)
    expect(recoil(1.2)).toBe(0)
    expect(recoil(0.15)).toBeGreaterThan(0.95)
  })
})

describe('timingOf', () => {
  it('fait tenir le sort dans son annonce, à toute vitesse', () => {
    for (const speed of [1, 2, 3, 4]) {
      const { chant, fall } = timingOf(250 / speed)
      expect(chant + fall).toBeLessThan(Math.max(0.45, 0.9 / speed))
    }
  })
})
