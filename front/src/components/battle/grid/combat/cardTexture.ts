// La face d'une carte de combat, peinte une fois dans une texture.
import { useEffect, useMemo } from 'react'
import { CanvasTexture, ImageLoader, SRGBColorSpace } from 'three'

import placeholderImg from '../../../../assets/data/not-found.png'
import { CARD_H, CARD_W } from './figure.tsx'

const FACE_W = 384
const FACE_H = Math.round((FACE_W * CARD_H) / CARD_W)

function roundRect(
  ctx: CanvasRenderingContext2D,
  inset: number,
  radius: number,
): void {
  ctx.beginPath()
  ctx.roundRect(inset, inset, FACE_W - inset * 2, FACE_H - inset * 2, radius)
}

/**
 * Face de la carte, dessinée comme dans la collection : l'illustration
 * « cover, calée en haut », puis un filet blanc et ses coins.
 */
function drawCardFace(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
): void {
  ctx.clearRect(0, 0, FACE_W, FACE_H)
  ctx.save()
  roundRect(ctx, 0, 17)
  ctx.clip()
  ctx.fillStyle = '#1b1726'
  ctx.fillRect(0, 0, FACE_W, FACE_H)
  if (img) {
    const scale = Math.max(FACE_W / img.width, FACE_H / img.height)
    const w = img.width * scale
    const h = img.height * scale
    ctx.drawImage(img, (FACE_W - w) / 2, (FACE_H - h) * 0.2, w, h)
  }
  ctx.restore()

  // Double filet blanc et coins.
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  roundRect(ctx, 14, 8)
  ctx.stroke()
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(255,255,255,0.2)'
  roundRect(ctx, 22, 6)
  ctx.stroke()
  ctx.lineWidth = 5
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  const a = 14
  const l = 26
  for (const [x, y, dx, dy] of [
    [a, a, 1, 1],
    [FACE_W - a, a, -1, 1],
    [a, FACE_H - a, 1, -1],
    [FACE_W - a, FACE_H - a, -1, -1],
  ]) {
    ctx.beginPath()
    ctx.moveTo(x, y + dy * l)
    ctx.lineTo(x, y)
    ctx.lineTo(x + dx * l, y)
    ctx.stroke()
  }
}

export function useCardTexture(imageUrl: string | null): CanvasTexture {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = FACE_W
    canvas.height = FACE_H
    const tex = new CanvasTexture(canvas)
    tex.colorSpace = SRGBColorSpace
    tex.anisotropy = 4
    return tex
  }, [])
  useEffect(() => () => texture.dispose(), [texture])

  useEffect(() => {
    const ctx = (texture.image as HTMLCanvasElement).getContext('2d')
    if (!ctx) {
      return
    }
    const paint = (img: HTMLImageElement | null) => {
      drawCardFace(ctx, img)
      texture.needsUpdate = true
    }
    paint(null)
    const loader = new ImageLoader().setCrossOrigin('anonymous')
    const sources = [
      imageUrl?.replace(/\.png$/i, '-640.webp'),
      imageUrl,
      placeholderImg,
    ].filter((s): s is string => !!s)
    let cancelled = false
    const tryLoad = (i: number) => {
      const src = sources[i]
      if (!src) {
        return
      }
      loader.load(
        src,
        (img) => {
          if (!cancelled) {
            paint(img)
          }
        },
        undefined,
        () => tryLoad(i + 1),
      )
    }
    tryLoad(0)
    return () => {
      cancelled = true
    }
  }, [imageUrl, texture])
  return texture
}
