import type { ReactNode } from 'react'

import type { RarityKey, RarityTone } from './config.ts'

// ── Cadre de la carte ──────────────────────────────────────────────────────────
// Un fil à la couleur de la rareté, interrompu en haut par le niveau et en bas
// par les losanges. Il s'enrichit avec la rareté : simple, double, équerres,
// volutes, orfèvre ajouré. Tout est dessiné dans un repère de 240 × 360, que le SVG
// parent met à l'échelle.

export const CARD_W = 240
export const CARD_H = 360
/** Encre des fondus et des cartouches posés sur l'illustration. */
export const CARD_INK = '#0f0b1a'

const CX = CARD_W / 2

export const RARITY_RANK: Record<RarityKey, number> = {
  COMMON: 1,
  UNCOMMON: 2,
  RARE: 3,
  EPIC: 4,
  LEGENDARY: 5,
}

export const rarityRank = (rarity: string): number =>
  RARITY_RANK[rarity as RarityKey] ?? 1

type FrameProps = {
  tone: RarityTone
  /** Demi-largeur de la coupure du haut ; 0 = le fil passe sans s'arrêter. */
  gapTop: number
  /** Demi-largeur de la coupure du bas. */
  gapBottom: number
  /** Assombrit l'illustration sous le cadre orfèvre ; inutile sans image. */
  shaded: boolean
}

export function Gem({
  x,
  y,
  size,
  fill,
}: {
  x: number
  y: number
  size: number
  fill: string
}) {
  const half = size * 0.8
  return (
    <path
      d={`M${x},${y - size} L${x + half},${y} L${x},${y + size} L${x - half},${y}Z`}
      fill={fill}
      stroke="none"
    />
  )
}

/** Répète un motif du bord gauche sur le bord droit. */
function MirrorX({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <g transform={`matrix(-1 0 0 1 ${CARD_W} 0)`}>{children}</g>
    </>
  )
}

/** Répète un motif du coin haut gauche dans les quatre coins. */
function FourCorners({ children }: { children: ReactNode }) {
  return (
    <MirrorX>
      {children}
      <g transform={`matrix(1 0 0 -1 0 ${CARD_H})`}>{children}</g>
    </MirrorX>
  )
}

/** Contour arrondi en retrait de `inset`, coupé en haut et en bas. */
function outline(
  inset: number,
  radius: number,
  gapTop: number,
  gapBottom: number,
): string {
  const right = CARD_W - inset
  const bottom = CARD_H - inset
  const i = inset
  const r = radius
  return (
    `M${CX - gapTop},${i} H${i + r} Q${i},${i} ${i},${i + r} V${bottom - r} ` +
    `Q${i},${bottom} ${i + r},${bottom} H${CX - gapBottom} ` +
    `M${CX + gapBottom},${bottom} H${right - r} Q${right},${bottom} ${right},${bottom - r} ` +
    `V${i + r} Q${right},${i} ${right - r},${i} H${CX + gapTop}`
  )
}

function SimpleFrame({ gapTop, gapBottom }: FrameProps) {
  return <path d={outline(12, 8, gapTop, gapBottom)} strokeWidth={1.3} />
}

function DoubleFrame({ gapTop, gapBottom }: FrameProps) {
  return (
    <>
      <path d={outline(10.5, 8, gapTop, gapBottom)} strokeWidth={1.4} />
      <path
        d={outline(14.5, 5, gapTop && gapTop + 3, gapBottom + 3)}
        strokeWidth={0.7}
        opacity={0.65}
      />
    </>
  )
}

function BracketFrame({ tone, gapTop, gapBottom }: FrameProps) {
  return (
    <>
      <MirrorX>
        <path
          d={`M${CX - gapTop},12 H60 M12,60 V300 M60,348 H${CX - gapBottom}`}
          strokeWidth={0.9}
          opacity={0.8}
        />
        <Gem x={12} y={180} size={3.6} fill={tone.light} />
      </MirrorX>
      <FourCorners>
        <path d="M12,52 V20 L20,12 H52" strokeWidth={2.2} />
        <path d="M17,46 V22.5 L22.5,17 H46" strokeWidth={0.8} opacity={0.8} />
        <Gem x={14.2} y={14.2} size={4.4} fill={tone.light} />
        <Gem x={12} y={56} size={2.6} fill={tone.light} />
        <Gem x={56} y={12} size={2.6} fill={tone.light} />
      </FourCorners>
    </>
  )
}

function ScrollFrame({ tone, gapTop, gapBottom }: FrameProps) {
  // Au-delà, la coupure ne laisse plus la place d'une petite boucle.
  const topCurl = gapTop > 0 && gapTop <= 44
  return (
    <>
      <FourCorners>
        <path d="M12,70 V38 C12,22 22,12 38,12 H66" strokeWidth={1.4} />
        <Gem x={16} y={16} size={3.4} fill={tone.light} />
        <path
          d="M12,70 C18.5,66 21.5,58 20,50 C14.5,54 11.5,61 12,70Z M70,12 C66,18.5 58,21.5 50,20 C54,14.5 61,11.5 70,12Z"
          fill={tone.light}
          stroke="none"
        />
      </FourCorners>
      <MirrorX>
        <path
          d={`M66,12 H${CX - gapTop} M12,70 V290 M66,348 H${CX - gapBottom}`}
          strokeWidth={1.3}
        />
        {/* Boucles du haut seulement : en bas elles toucheraient les stats. */}
        <path
          d="M12,46 C13,34 21,27 28,29 C34,31 33,39 27,38.5 C23.5,38 24,33.5 27,33.8 M46,12 C34,13 27,21 29,28 C31,34 39,33 38.5,27 C38,23.5 33.5,24 33.8,27"
          strokeWidth={1.2}
        />
        {topCurl && (
          <path
            d="M78,12 C73,12 71,17 75,18 C78,18.5 78.5,15 76,15"
            strokeWidth={1.1}
          />
        )}
        <path
          d="M12,164 C20,168 20,176 12,180 C20,184 20,192 12,196"
          strokeWidth={1.1}
        />
        <path d="M12,174 L15.5,180 L12,186Z" fill={tone.light} stroke="none" />
      </MirrorX>
    </>
  )
}

const JEWEL_CORNER =
  'M5,62 C8,52 14,46 14,40 C14,32 20,30 25,25 C30,20 32,14 40,14 C46,14 52,8 62,5'
const JEWEL_SIDE = 'M5,152 C9,162 15,168 15,180 C15,192 9,198 5,208'

function JewelFrame({ tone, gapTop, gapBottom, shaded }: FrameProps) {
  return (
    <>
      {shaded && (
        <path
          fillRule="evenodd"
          d="M0,0H240V360H0Z M20,14 H220 Q226,14 226,20 V340 Q226,346 220,346 H20 Q14,346 14,340 V20 Q14,14 20,14Z"
          fill={CARD_INK}
          fillOpacity={0.42}
          stroke="none"
        />
      )}
      {gapTop > 0 && (
        <path
          d="M66,3 H174 C162,8 160,31 120,32 C80,31 78,8 66,3Z"
          fill={CARD_INK}
          fillOpacity={0.8}
          stroke="none"
        />
      )}
      <MirrorX>
        <path d="M5,62 V152 M5,208 V298" strokeWidth={1.3} />
        <path d="M10,66 V148 M10,212 V294" strokeWidth={0.7} opacity={0.6} />
        <path
          d={`${JEWEL_SIDE}Z`}
          fill={CARD_INK}
          fillOpacity={0.55}
          stroke="none"
        />
        <path d={JEWEL_SIDE} strokeWidth={1.1} />
        <Gem x={9.2} y={180} size={4.6} fill="#fff" />
        <Gem x={9.2} y={180} size={2.8} fill={tone.dark} />
        {gapTop > 0 ? (
          <>
            {/* Cartouche du niveau */}
            <path
              d="M62,5 H72 C78,5 78,12 84,20 C92,30 104,31 120,31"
              strokeWidth={1.3}
            />
            <path
              d="M66,9.5 C74,9.5 74,17 81,24 C90,33.5 104,35 120,35"
              strokeWidth={0.7}
              opacity={0.7}
            />
            <path
              d="M70,5 L84,20 L78,8Z"
              fill={tone.light}
              fillOpacity={0.9}
              stroke="none"
            />
          </>
        ) : (
          <path d="M62,5 H120" strokeWidth={1.3} />
        )}
        <path
          d={`M62,355 H${112 - gapBottom} C${118 - gapBottom},355 ${116 - gapBottom},348 ${121 - gapBottom},348`}
          strokeWidth={1.3}
        />
        <circle
          cx={122 - gapBottom}
          cy={348}
          r={1.6}
          fill={tone.light}
          stroke="none"
        />
      </MirrorX>
      <FourCorners>
        <path
          d={`M5,5 L62,5 C52,8 46,14 40,14 C32,14 30,20 25,25 C20,30 14,32 14,40 C14,46 8,52 5,62Z`}
          fill={CARD_INK}
          fillOpacity={0.55}
          stroke="none"
        />
        <path d={JEWEL_CORNER} strokeWidth={1.2} />
        <path
          d="M9,44 C9,28 16,24 20,20 C24,16 28,9 44,9"
          strokeWidth={0.9}
          opacity={0.9}
        />
        <path
          d="M14,44 C22,42 28,36 27,30 M44,14 C42,22 36,28 30,27"
          strokeWidth={1.1}
        />
        <circle cx={28.6} cy={28.6} r={2} fill={tone.light} stroke="none" />
        <Gem x={13.4} y={13.4} size={5.4} fill="#fff" />
        <Gem x={13.4} y={13.4} size={3.4} fill={tone.dark} />
      </FourCorners>
    </>
  )
}

const FRAMES = [SimpleFrame, DoubleFrame, BracketFrame, ScrollFrame, JewelFrame]

/** À monter dans un `<svg viewBox="0 0 240 360">`. */
export function CardFrame({
  rarity,
  tone,
  gapTop,
  shaded = true,
}: {
  rarity: string
  tone: RarityTone
  gapTop: number
  shaded?: boolean
}) {
  const rank = rarityRank(rarity)
  const Frame = FRAMES[rank - 1]
  return (
    <g
      fill="none"
      stroke={tone.light}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Frame
        tone={tone}
        gapTop={gapTop}
        gapBottom={rank * 5.5 + 7}
        shaded={shaded}
      />
      <RarityGems rank={rank} y={348} size={4.6} fill={tone.light} />
    </g>
  )
}

export function RarityGems({
  rank,
  y,
  size,
  fill,
}: {
  rank: number
  y: number
  size: number
  fill: string
}) {
  const step = size * 2.4
  return Array.from({ length: rank }, (_, i) => i - (rank - 1) / 2).map(
    (offset) => (
      <Gem key={offset} x={CX + offset * step} y={y} size={size} fill={fill} />
    ),
  )
}
