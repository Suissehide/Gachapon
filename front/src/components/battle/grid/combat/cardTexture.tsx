// La face d'une carte de combat, peinte une fois dans une texture.
import { useEffect, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { CanvasTexture, ImageLoader, SRGBColorSpace } from 'three'

import placeholderImg from '../../../../assets/data/not-found.png'
import {
  CARD_INK,
  CardFrame,
  CARD_H as FRAME_H,
  CARD_W as FRAME_W,
  isOpenFrame,
  SMALL_BOLD,
} from '../../../shared/tcg-card/CardFrame.tsx'
import { getRarityTone } from '../../../shared/tcg-card/config.ts'
import { CARD_H, CARD_W } from './figure.tsx'

const FACE_W = 384
const FACE_H = Math.round((FACE_W * CARD_H) / CARD_W)

const frames = new Map<string, Promise<HTMLImageElement>>()

/** Le cadre de la collection (`CardFrame`), en image : une seule par rareté. */
function frameImage(rarity: string): Promise<HTMLImageElement> {
  const known = frames.get(rarity)
  if (known) {
    return known
  }
  const made = new Promise<SVGSVGElement>((resolve) => {
    createRoot(document.createElement('div')).render(
      <svg
        ref={(svg) => {
          if (svg) {
            resolve(svg)
          }
        }}
        xmlns="http://www.w3.org/2000/svg"
        width={FACE_W}
        height={FACE_H}
        viewBox={`0 0 ${FRAME_W} ${FRAME_H}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <CardFrame
          rarity={rarity}
          tone={getRarityTone(rarity)}
          gapTop={0}
          bold={SMALL_BOLD}
        />
      </svg>,
    )
  }).then((svg) =>
    new ImageLoader().loadAsync(
      `data:image/svg+xml,${encodeURIComponent(svg.outerHTML)}`,
    ),
  )
  frames.set(rarity, made)
  return made
}

/** L'illustration « cover, calée en haut », puis le cadre de sa rareté. */
function drawCardFace(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  frame: HTMLImageElement | null,
  open: boolean,
): void {
  ctx.clearRect(0, 0, FACE_W, FACE_H)
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(0, 0, FACE_W, FACE_H, 17)
  ctx.clip()
  ctx.fillStyle = CARD_INK
  ctx.fillRect(0, 0, FACE_W, FACE_H)
  if (img) {
    const scale = Math.max(FACE_W / img.width, FACE_H / img.height)
    const w = img.width * scale
    const h = img.height * scale
    ctx.drawImage(img, (FACE_W - w) / 2, (FACE_H - h) * 0.2, w, h)
  }
  // Mêmes fondus sombres en haut et en bas que sur la carte ; un cadre ajouré
  // n'en a pas.
  const fades = [
    [0, FACE_H * 0.18, 0.72],
    [FACE_H, FACE_H * 0.82, 0.9],
  ]
  for (const [edge, end, alpha] of open ? [] : fades) {
    const fade = ctx.createLinearGradient(0, edge, 0, end)
    fade.addColorStop(0, `rgba(15,11,26,${alpha})`)
    fade.addColorStop(1, 'rgba(15,11,26,0)')
    ctx.fillStyle = fade
    ctx.fillRect(0, Math.min(edge, end), FACE_W, FACE_H * 0.18)
  }
  if (frame) {
    ctx.drawImage(frame, 0, 0, FACE_W, FACE_H)
  }
  ctx.restore()
}

export function useCardTexture(
  imageUrl: string | null,
  rarity: string,
): CanvasTexture {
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
    let cancelled = false
    let art: HTMLImageElement | null = null
    let frame: HTMLImageElement | null = null
    const paint = () => {
      drawCardFace(ctx, art, frame, isOpenFrame(rarity))
      texture.needsUpdate = true
    }
    paint()
    frameImage(rarity).then((img) => {
      if (!cancelled) {
        frame = img
        paint()
      }
    })
    const loader = new ImageLoader().setCrossOrigin('anonymous')
    const sources = [
      imageUrl?.replace(/\.png$/i, '-640.webp'),
      imageUrl,
      placeholderImg,
    ].filter((s): s is string => !!s)
    const tryLoad = (i: number) => {
      const src = sources[i]
      if (!src) {
        return
      }
      loader.load(
        src,
        (img) => {
          if (!cancelled) {
            art = img
            paint()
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
  }, [imageUrl, rarity, texture])
  return texture
}
