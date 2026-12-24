import { OrthographicCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'

import { trailLayout } from '../../campaign/trailLayout.ts'
import {
  boardView,
  CAM_LOOK,
  CAM_POS,
  fitOf,
  frameOf,
  framing,
  viewOf,
} from './framing.ts'

describe('framing', () => {
  it.each([
    [1900, 1000],
    [390, 760],
  ])('garde tout ce que la caméra montre en %i×%i', (w, h) => {
    for (const reach of [7, 8, 10.5]) {
      const { base, lift } = frameOf(w, h, fitOf(reach))
      const camera = new OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2)
      camera.position.set(...CAM_POS)
      camera.zoom = base
      camera.lookAt(...CAM_LOOK)
      camera.translateY(-lift / base)
      camera.updateMatrixWorld()
      camera.updateProjectionMatrix()
      const shown = framing(boardView(w, h, reach))
      let hidden = 0
      for (let x = -60; x <= 60; x += 3) {
        for (let z = -60; z <= 60; z += 3) {
          const at = new Vector3(x, 0, z).project(camera)
          if (Math.abs(at.x) <= 1 && Math.abs(at.y) <= 1) {
            expect(shown(x, z, 0)).toBe(true)
          } else if (!shown(x, z, 0)) {
            hidden++
          }
        }
      }
      expect(hidden).toBeGreaterThan(0)
    }
  })

  it('garde tout ce que montre un sentier de téléphone, et pas plus', () => {
    const { zoom, lift, height } = trailLayout(390, 760)
    const camera = new OrthographicCamera(-195, 195, height / 2, -height / 2)
    camera.position.set(...CAM_POS)
    camera.zoom = zoom
    camera.lookAt(...CAM_LOOK)
    camera.translateY(lift / zoom)
    camera.updateMatrixWorld()
    camera.updateProjectionMatrix()
    const shown = framing(viewOf(390, height, zoom, lift))
    const spots = Array.from({ length: 41 * 41 }, (_, i) => [
      (i % 41) * 2 - 40,
      Math.floor(i / 41) * 2 - 40,
    ])
    const seen = spots.filter(([x, z]) => {
      const at = new Vector3(x, 0, z).project(camera)
      return Math.abs(at.x) <= 1 && Math.abs(at.y) <= 1
    })
    const kept = spots.filter(([x, z]) => shown(x, z, 0))
    expect(kept).toEqual(expect.arrayContaining(seen))
    expect(kept.length).toBeLessThan(spots.length / 3)
  })
})
