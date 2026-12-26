import { useEffect, useState } from 'react'

/** Écart de rouge entre deux chapitres (scripts/world-map/map.tsx). */
const OWNER_STEP = 12

/** Ne laisse opaques que les pixels des chapitres verrouillés. */
function maskLocked({ data, width }: ImageData, open: Set<number>) {
  const locked = Uint8Array.from({ length: data.length / 4 }, (_, k) => {
    const chapter = Math.round(data[k * 4] / OWNER_STEP)
    return chapter > 0 && !open.has(chapter) ? 1 : 0
  })
  const beside = (k: number) =>
    [k - 1, k + 1, k - width, k + width].some((n) => locked[n])
  for (let k = 0; k < locked.length; k++) {
    // Un pixel de plus vers l'eau : sinon un liseré de couleur dépasse.
    const sea = data[k * 4 + 3] === 0
    data[k * 4 + 3] = locked[k] || (sea && beside(k)) ? 255 : 0
  }
}

/**
 * Le masque des terres verrouillées, tiré de l'image qui dit à quel chapitre
 * appartient chaque pixel : arbres et monuments compris, rien ne dépasse.
 * `undefined` tant qu'il n'est pas prêt.
 */
export function useLockedMask(owners: string, open: Set<number>) {
  const [mask, setMask] = useState<string>()
  const key = [...open].sort((a, b) => a - b).join()
  useEffect(() => {
    let live = true
    let url: string | undefined
    const image = new Image()
    image.onload = () => {
      const { width, height } = image
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const pen = canvas.getContext('2d', { willReadFrequently: true })
      if (!(live && pen)) {
        return
      }
      pen.drawImage(image, 0, 0)
      const picture = pen.getImageData(0, 0, width, height)
      maskLocked(picture, new Set(key.split(',').map(Number)))
      pen.putImageData(picture, 0, 0)
      canvas.toBlob((blob) => {
        if (live && blob) {
          url = URL.createObjectURL(blob)
          setMask(url)
        }
      })
    }
    image.src = owners
    return () => {
      live = false
      if (url) {
        URL.revokeObjectURL(url)
      }
    }
  }, [owners, key])
  return mask
}
