// Où poser la carte du monde à l'écran. L'image montre beaucoup de mer autour
// du continent : c'est le continent, nuages compris, qui doit tenir.

/** Taille de référence de l'image (scripts/world-map/render.mjs). */
const IMAGE = { width: 2400, height: 1400 }
/** Le continent dans l'image, en fractions. */
const LAND = { left: 0.05, right: 0.96, top: 0.15, bottom: 0.85 }
/** Bandes laissées au titre et à la barre d'équipe. */
const PAD = { top: 16, bottom: 100 }
/** En dessous, les noms des chapitres se chevauchent : la carte défile. */
const MIN_SCALE = 0.59
export const ZOOMS = [1, 1.4, 1.9] as const

export type MapLayout = {
  /** Surface à faire défiler. */
  width: number
  height: number
  /** L'image dans cette surface ; elle peut en déborder. */
  image: { left: number; top: number; width: number; height: number }
}

export function mapLayout(
  width: number,
  height: number,
  zoom: number,
): MapLayout {
  const wide = (LAND.right - LAND.left) * IMAGE.width
  const tall = (LAND.bottom - LAND.top) * IMAGE.height
  const room = height - PAD.top - PAD.bottom
  const scale = Math.max(Math.min(width / wide, room / tall), MIN_SCALE) * zoom
  const w = Math.max(width, wide * scale)
  const h = Math.max(height, tall * scale + PAD.top + PAD.bottom)
  const [iw, ih] = [IMAGE.width * scale, IMAGE.height * scale]
  return {
    width: w,
    height: h,
    image: {
      left: w / 2 - ((LAND.left + LAND.right) / 2) * iw,
      top: (PAD.top + h - PAD.bottom) / 2 - ((LAND.top + LAND.bottom) / 2) * ih,
      width: iw,
      height: ih,
    },
  }
}

/** Demi-tailles à l'écran d'un nom de chapitre et du médaillon, en pixels. */
const NAME = { x: 75, y: 13 }
const MARK = { half: 24, from: 36 }

/**
 * Où planter le médaillon d'un niveau : au-dessus, sauf s'il y couvrirait
 * davantage un nom de chapitre qu'en dessous.
 */
export function markSide(
  [x, y]: readonly [number, number],
  names: readonly (readonly [number, number])[],
  { width, height }: { width: number; height: number },
): 'above' | 'below' {
  const hidden = (dy: number) =>
    names.reduce((sum, [nx, ny]) => {
      const w = NAME.x + MARK.half - Math.abs(nx - x) * width
      const h = NAME.y + MARK.half - Math.abs(ny * height - (y * height + dy))
      return sum + Math.max(0, w) * Math.max(0, h)
    }, 0)
  return hidden(-MARK.from) > hidden(MARK.from) ? 'below' : 'above'
}
