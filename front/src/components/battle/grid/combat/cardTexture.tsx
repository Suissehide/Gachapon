// Ce qu'une unité montre sur le plateau, peint une fois dans une texture : son
// personnage détouré, ou à défaut sa carte.
import { useEffect, useState } from 'react'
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
import { cutoutSize, cutoutUrl } from './cutout.ts'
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

/** Hauteur maximale, en pixels, d'un personnage peint : au-delà, rien ne se voit. */
const CUT_MAX = 720
/** Épaisseur du contour, en pixels : le blanc, puis la couleur du camp. */
const CUT_WHITE = 9
const CUT_SIDE = 17
const CUT_MARGIN = CUT_SIDE + 3

/** Le personnage détouré, cerné de blanc puis de la couleur de son camp. */
function paintCutout(img: HTMLImageElement, sideColor: string) {
  const scale = Math.min(1, CUT_MAX / img.height)
  const [w, h] = [Math.round(img.width * scale), Math.round(img.height * scale)]
  const canvas = document.createElement('canvas')
  canvas.width = w + CUT_MARGIN * 2
  canvas.height = h + CUT_MARGIN * 2
  const ctx = canvas.getContext('2d')
  const flat = document.createElement('canvas')
  flat.width = w
  flat.height = h
  const ink = flat.getContext('2d')
  if (!(ctx && ink)) {
    return canvas
  }
  ink.drawImage(img, 0, 0, w, h)
  ink.globalCompositeOperation = 'source-in'
  for (const [color, reach] of [
    [sideColor, CUT_SIDE],
    ['#fff', CUT_WHITE],
  ] as const) {
    ink.fillStyle = color
    ink.fillRect(0, 0, w, h)
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2
      ctx.drawImage(
        flat,
        CUT_MARGIN + Math.cos(a) * reach,
        CUT_MARGIN + Math.sin(a) * reach,
      )
    }
  }
  ctx.drawImage(img, CUT_MARGIN, CUT_MARGIN, w, h)
  return canvas
}

const textureOf = (canvas: HTMLCanvasElement): CanvasTexture => {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export type UnitFace = {
  texture: CanvasTexture
  width: number
  height: number
  /** Vrai pour un personnage détouré, faux pour la carte entière. */
  cutout: boolean
}

/**
 * Ce qu'une unité montre sur le plateau : son personnage détouré, ou sa carte
 * entière tant que l'image détourée n'existe pas (carte envoyée depuis l'admin).
 * `null` le temps de charger.
 */
export function useUnitFace(
  imageUrl: string | null,
  rarity: string,
  sideColor: string,
): UnitFace | null {
  const [face, setFace] = useState<UnitFace | null>(null)
  useEffect(() => {
    let cancelled = false
    let shown: CanvasTexture | null = null
    const show = (
      canvas: HTMLCanvasElement,
      [width, height]: [number, number],
      cutout: boolean,
    ) => {
      shown = textureOf(canvas)
      setFace({ texture: shown, width, height, cutout })
    }
    const loader = new ImageLoader().setCrossOrigin('anonymous')

    const showCard = () => {
      const canvas = document.createElement('canvas')
      canvas.width = FACE_W
      canvas.height = FACE_H
      const ctx = canvas.getContext('2d')
      if (cancelled || !ctx) {
        return
      }
      let art: HTMLImageElement | null = null
      let frame: HTMLImageElement | null = null
      const paint = () => {
        drawCardFace(ctx, art, frame, isOpenFrame(rarity))
        if (shown) {
          shown.needsUpdate = true
        }
      }
      paint()
      show(canvas, [CARD_W, CARD_H], false)
      frameImage(rarity).then((img) => {
        if (!cancelled) {
          frame = img
          paint()
        }
      })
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
    }

    const cut = imageUrl && cutoutUrl(imageUrl)
    if (cut) {
      loader.load(
        cut,
        (img) => {
          if (!cancelled) {
            const canvas = paintCutout(img, sideColor)
            show(canvas, cutoutSize(img.width, img.height), true)
          }
        },
        undefined,
        showCard,
      )
    } else {
      showCard()
    }
    return () => {
      cancelled = true
      shown?.dispose()
    }
  }, [imageUrl, rarity, sideColor])
  return face
}
