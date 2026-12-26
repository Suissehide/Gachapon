import { useEffect, useMemo, useRef } from 'react'

import paper from '../../assets/images/world/paper.webp'
import { edgeInk, edgeSize, paintEdge } from './mapEdge.ts'

/** Une couleur du thème, en composantes. */
function tokenOf(el: Element, name: string): number[] {
  const hex = getComputedStyle(el).getPropertyValue(name).trim().slice(1)
  return [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
}

/**
 * Le tour de la carte du monde : du papier que la mer n'a pas encore gagné, le
 * cadre gradué d'une carte ancienne, une rose des vents dans un coin.
 */
export function MapFrame({ width, height }: { width: number; height: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const painted = useRef(false)
  useEffect(() => {
    let live = true
    let wait: ReturnType<typeof setTimeout> | undefined
    const sheet = new Image()
    const draw = () => {
      const el = canvas.current
      if (live && el) {
        painted.current = true
        paintEdge(el, sheet, [width, height], {
          sea: tokenOf(el, '--map-sea'),
          wash: tokenOf(el, '--map-wash'),
        })
      }
    }
    // Pendant qu'on redimensionne la fenêtre, le calque s'étire ; on repeint
    // quand elle s'arrête.
    sheet.onload = () => {
      wait = setTimeout(draw, painted.current ? 150 : 0)
    }
    sheet.src = paper
    return () => {
      live = false
      clearTimeout(wait)
    }
  }, [width, height])

  const ink = useMemo(() => edgeInk(width, height), [width, height])
  const { rose } = edgeSize(width, height)
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
      <svg
        aria-hidden="true"
        width={width}
        height={height}
        className="absolute inset-0 fill-none stroke-map-ink"
      >
        <path d={ink.frame} strokeWidth={1} opacity={0.7} />
        <path
          d={ink.scale}
          className="fill-map-ink stroke-none"
          opacity={0.7}
        />
        <path
          d={ink.waves}
          strokeWidth={1.2}
          strokeLinecap="round"
          opacity={0.6}
        />
        {rose > 0 && (
          <g
            transform={`translate(${20 + rose * 1.12} ${height - 20 - rose * 1.12}) scale(${rose / 100})`}
            opacity={0.85}
          >
            <CompassRose />
          </g>
        )}
      </svg>
    </div>
  )
}

/** Branches de la rose, de la plus fine à la plus grande : angles, longueur, taille. */
const POINTS = [
  {
    turns: [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5],
    to: 46,
    waist: 5,
  },
  { turns: [45, 135, 225, 315], to: 62, waist: 9 },
  { turns: [0, 90, 180, 270], to: 88, waist: 12 },
]

/** Une rose des vents à la plume, dans un cercle de rayon 100. */
function CompassRose() {
  return (
    <>
      {[70, 66, 40].map((r) => (
        <circle key={r} r={r} strokeWidth={r === 70 ? 2 : 1} />
      ))}
      {Array.from({ length: 72 }, (_, i) => i * 5).map((turn) => (
        <path
          key={turn}
          d={`M0 -66V${turn % 15 ? -63 : -59}`}
          strokeWidth={1}
          transform={`rotate(${turn})`}
        />
      ))}
      {POINTS.flatMap(({ turns, to, waist }) =>
        turns.map((turn) => (
          <g key={turn} transform={`rotate(${turn})`} strokeWidth={1.4}>
            <path
              d={`M0 ${-to}L${waist} ${-waist}L0 0Z`}
              className="fill-map-ink"
            />
            <path
              d={`M0 ${-to}L${-waist} ${-waist}L0 0Z`}
              className="fill-map-paper"
            />
          </g>
        )),
      )}
      <circle r={5} className="fill-map-paper" strokeWidth={1.6} />
      {/* La fleur du nord. */}
      <path
        d="M0 -112C7 -104 6 -98 0 -91C-6 -98 -7 -104 0 -112ZM-3 -94C-12 -92 -14 -100 -9 -104M3 -94C12 -92 14 -100 9 -104"
        className="fill-map-ink"
        strokeWidth={1.6}
      />
    </>
  )
}
