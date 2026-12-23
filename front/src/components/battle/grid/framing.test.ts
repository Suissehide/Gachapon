import { OrthographicCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'

import { CAM_LOOK, CAM_POS, fitOf, frameOf, framing } from './framing.ts'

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
      const shown = framing(w, h, reach)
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
})
