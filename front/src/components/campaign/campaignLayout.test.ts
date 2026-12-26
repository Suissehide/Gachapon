import { OrthographicCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'

import { CAM_LOOK, CAM_POS } from '../battle/grid/framing.ts'
import { edgeInk, edgeSize } from './mapEdge.ts'
import { mapLayout, markSide } from './mapLayout.ts'
import { trailLayout } from './trailLayout.ts'
import { CHAPTER_LABELS, LEVEL_SPOTS } from './worldMap.data.ts'

const SCREENS = [
  [390, 726],
  [360, 520],
  [820, 1060],
  [1280, 700],
  [1920, 960],
  [2560, 1300],
] as const

describe('mapLayout', () => {
  it.each(
    SCREENS,
  )('garde tous les chapitres dans la carte en %i×%i', (w, h) => {
    for (const zoom of [1, 1.9]) {
      const { width, height, image } = mapLayout(w, h, zoom)
      expect(width).toBeGreaterThanOrEqual(w)
      expect(height).toBeGreaterThanOrEqual(h)
      for (const [x, y] of [...CHAPTER_LABELS, ...LEVEL_SPOTS]) {
        const at = [image.left + x * image.width, image.top + y * image.height]
        expect(at[0]).toBeGreaterThan(0)
        expect(at[0]).toBeLessThan(width)
        expect(at[1]).toBeGreaterThan(20)
        expect(at[1]).toBeLessThan(height - 84)
      }
    }
  })

  it('place dix niveaux par chapitre', () => {
    expect(LEVEL_SPOTS).toHaveLength(CHAPTER_LABELS.length * 10)
  })
})

describe('markSide', () => {
  const image = { width: 1000, height: 500 }

  it('plante le médaillon au-dessus du niveau', () => {
    expect(markSide([0.5, 0.5], [], image)).toBe('above')
    expect(markSide([0.5, 0.5], [[0.5, 0.57]], image)).toBe('above')
  })

  it('passe dessous quand un nom de chapitre est au-dessus', () => {
    expect(markSide([0.5, 0.5], [[0.5, 0.43]], image)).toBe('below')
  })
})

describe('mapEdge', () => {
  it.each(SCREENS)('dessine un cadre sans trou en %i×%i', (w, h) => {
    const { frame, scale, waves } = edgeInk(w, h)
    for (const path of [frame, scale, waves]) {
      expect(path).toMatch(/^M/)
      expect(path).not.toMatch(/NaN|undefined|Infinity/)
    }
  })

  it.each(SCREENS)('laisse les chapitres hors du papier en %i×%i', (w, h) => {
    const { width, height, image } = mapLayout(w, h, 1)
    const { inset } = edgeSize(width, height)
    for (const [x, y] of LEVEL_SPOTS) {
      const [a, b] = [
        image.left + x * image.width,
        image.top + y * image.height,
      ]
      expect(Math.min(a, b, width - a, height - b)).toBeGreaterThan(inset)
    }
  })
})

describe('trailLayout', () => {
  it.each(SCREENS)('garde les dix cases à l’écran en %i×%i', (w, h) => {
    const { spots, height } = trailLayout(w, h)
    for (const { x, y } of spots) {
      expect(x).toBeGreaterThan(38)
      expect(x).toBeLessThan(w - 38)
      expect(y).toBeGreaterThan(150)
      expect(y).toBeLessThan(height - 110)
    }
  })

  it('pose les étiquettes là où la caméra voit les cases', () => {
    const [w, h] = [1280, 700]
    const { spots, land, zoom, lift } = trailLayout(w, h)
    const camera = new OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2)
    camera.position.set(...CAM_POS)
    camera.zoom = zoom
    camera.lookAt(...CAM_LOOK)
    camera.translateY(lift / zoom)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    land.forEach(([x, z], i) => {
      const p = new Vector3(x, 0.13, z).project(camera)
      expect((p.x + 1) * (w / 2)).toBeCloseTo(spots[i].x, 1)
      expect((1 - p.y) * (h / 2)).toBeCloseTo(spots[i].y, 1)
    })
  })
})
