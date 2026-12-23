import {
  CanvasTexture,
  ExtrudeGeometry,
  ImageLoader,
  Shape,
  SRGBColorSpace,
} from 'three'

import cardBackImg from '../../../assets/data/card-back/star.png'
import placeholderImg from '../../../assets/data/not-found.png'
import type { CardRarity } from '../../../constants/card.constant.ts'
import { cardImage } from '../../shared/tcg-card/cardImage.ts'
import { getRarityTone } from '../../shared/tcg-card/config.ts'

const W = 320
const H = 480

/** Carte de hauteur 1 : épaisse d'un rien, coins ronds, UV sur toute la face. */
export function cardGeometry() {
  const w = W / H
  const r = 0.055
  const s = new Shape()
  const x = -w / 2
  const y = -0.5
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + 1 - r)
  s.quadraticCurveTo(x + w, y + 1, x + w - r, y + 1)
  s.lineTo(x + r, y + 1)
  s.quadraticCurveTo(x, y + 1, x, y + 1 - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  const g = new ExtrudeGeometry(s, {
    depth: 0.012,
    bevelEnabled: false,
    curveSegments: 6,
  })
  g.translate(0, 0, -0.006)
  const uv = g.attributes.uv
  const pos = g.attributes.position
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) + 0.5)
  }
  return g
}

function paint(
  sources: string[],
  frame: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  ctx.fillStyle = '#1b1726'
  ctx.fillRect(0, 0, W, H)
  frame(ctx)
  const loader = new ImageLoader().setCrossOrigin('anonymous')
  const tryLoad = (i: number) => {
    if (!sources[i]) {
      return
    }
    loader.load(
      sources[i],
      (img) => {
        const k = Math.max(W / img.width, H / img.height)
        const w = img.width * k
        const h = img.height * k
        ctx.drawImage(img, (W - w) / 2, (H - h) * 0.2, w, h)
        frame(ctx)
        tex.needsUpdate = true
      },
      undefined,
      () => tryLoad(i + 1),
    )
  }
  tryLoad(0)
  return tex
}

/** Illustration de la carte, bordée de la couleur de sa rareté. */
export function faceTexture(imageUrl: string | null, rarity: CardRarity) {
  const tone = getRarityTone(rarity)
  const { imgProps, sources } = cardImage(
    imageUrl,
    'compact',
    true,
    placeholderImg,
  )
  const urls = [imgProps.src, sources?.fallback, placeholderImg]
  return paint(
    urls.filter((u): u is string => !!u),
    (c) => {
      c.lineWidth = 22
      c.strokeStyle = tone.hex
      c.strokeRect(0, 0, W, H)
      c.lineWidth = 4
      c.strokeStyle = tone.light
      c.beginPath()
      c.roundRect(14, 14, W - 28, H - 28, 16)
      c.stroke()
    },
  )
}

/** Dos de carte, le même que celui de la révélation qui suit. À plusieurs, un
 *  bord sombre et un liseré les détachent les uns des autres. */
export const backTexture = (outlined: boolean) =>
  paint([cardBackImg], (c) => {
    if (!outlined) {
      return
    }
    c.lineWidth = 14
    c.strokeStyle = 'rgba(40, 22, 4, 0.55)'
    c.strokeRect(0, 0, W, H)
    c.lineWidth = 3
    c.strokeStyle = 'rgba(255, 240, 210, 0.65)'
    c.beginPath()
    c.roundRect(9, 9, W - 18, H - 18, 18)
    c.stroke()
  })
