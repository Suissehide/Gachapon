import gsap from 'gsap'

import { capsuleAudio } from '../capsule/capsuleAudio'
import type { EffectKey } from './rarityConfig'
import { type Box, type RevealFx, SPECTRUM } from './revealFx'

export const EFFECT_RANK: Record<EffectKey, number> = {
  COMMON: 0,
  UNCOMMON: 1,
  RARE: 2,
  EPIC: 3,
  BRILLIANT: 3.5,
  LEGENDARY: 4,
  HOLOGRAPHIC: 4.5,
}

// À partir d'ici, une carte d'un lot vient au centre de l'écran pour son
// retournement, puis regagne sa place.
const SPOTLIGHT_RANK = EFFECT_RANK.EPIC

// Accélération au clic : chaque carte se voit encore tourner
const HURRY = 2.5

// Taille des cartes 3D quand la capsule rend la main à la grille
const HANDOFF_WIDTH = 256

export type CardNodes = {
  slot: HTMLElement
  mover: HTMLElement
  flipper: HTMLElement
  back: HTMLElement
  front: HTMLElement
  /** Pellicule irisée, sur les seules cartes holographiques */
  foil: HTMLElement | null
}

type Cast = {
  card: CardNodes
  fx: RevealFx
  /** Où joue l'effet, à l'écran */
  box: Box
  /** Rotation en cours, en degrés */
  spin: { deg: number }
  shake: (amplitude: number) => void
  /** Muet quand la révélation est accélérée : les accords se chevaucheraient */
  audio: () => typeof capsuleAudio | null
  /** La face vient d'apparaître */
  onFace: () => void
}

type Timeline = gsap.core.Timeline

const scaleOf = (card: CardNodes, width: number) =>
  width / card.slot.getBoundingClientRect().width

const toCenter = (card: CardNodes) => {
  const r = card.slot.getBoundingClientRect()
  return {
    x: window.innerWidth / 2 - (r.left + r.width / 2),
    y: window.innerHeight / 2 - (r.top + r.height / 2),
  }
}

type Turn = {
  at: number
  /** Demi-tours complets avant de s'arrêter par la tranche */
  turns: number
  windup: number
  /** Temps suspendu, la carte vue par la tranche */
  hold: number
  settle: number
}

/** Élan, temps suspendu par la tranche, puis ouverture nette sur la face.
 *  Le dos reste visible des deux côtés jusque-là : un tour de plus ne dévoile
 *  rien. Renvoie l'instant où la face s'ouvre. */
function flip(tl: Timeline, c: Cast, o: Turn): number {
  const { card, spin } = c
  const edge = (o.turns - 0.5) * 180
  const opening = o.at + o.windup + o.hold
  const apply = () => {
    const angle = ((spin.deg + 90) % 180) - 90
    card.flipper.style.transform = `perspective(1000px) rotateY(${angle}deg)`
  }
  tl.to(
    spin,
    { deg: edge, duration: o.windup, ease: 'power2.in', onUpdate: apply },
    o.at,
  )
  tl.call(() => turnUp(c), undefined, opening)
  tl.to(
    spin,
    {
      deg: edge + 90,
      duration: o.settle,
      ease: 'back.out(1.5)',
      onUpdate: apply,
      onComplete: () => {
        card.flipper.style.transform = ''
      },
    },
    opening,
  )
  return opening
}

function showFace(card: CardNodes) {
  card.back.style.visibility = 'hidden'
  card.front.style.opacity = '1'
  card.front.style.pointerEvents = 'auto'
}

/** La face remplace le dos, sans retournement */
function turnUp({ card, onFace }: Cast) {
  showFace(card)
  onFace()
}

// La carte encaisse la détente : elle gonfle d'un coup, puis se repose.
function punch(tl: Timeline, c: Cast, at: number, by: number) {
  tl.to(
    c.card.mover,
    { scale: `*=${by}`, duration: 0.09, ease: 'power2.out' },
    at,
  )
  tl.to(
    c.card.mover,
    { scale: `/=${by}`, duration: 0.5, ease: 'power3.out' },
    at + 0.09,
  )
}

// Largeur apparente de la carte pendant qu'elle s'ouvre
const facing = (c: Cast) => () =>
  Math.abs(Math.cos((c.spin.deg * Math.PI) / 180))

const SILVER = ['#ffffff', '#dbe4f0', '#a5b8d4', '#c7d2fe']
const GREEN = ['#22c55e', '#86efac', '#a3e635', '#2dd4bf']
const BLUE = ['#3b82f6', '#7dd3fc', '#22d3ee', '#e0f2fe']
const VIOLET = ['#8b5cf6', '#e879f9', '#c4b5fd', '#d946ef']
const GOLD = ['#f59e0b', '#fcd34d', '#fb923c', '#fff3c4']
const DIAMOND = ['#fff7e0', '#fde68a', '#fbbf24', '#ffffff', '#bfdbfe']

// Une même promesse, de plus en plus grande : des anneaux se resserrent sur la
// carte, elle s'ouvre, et tout explose autour d'elle. Le dessin des anneaux et
// celui de l'explosion signent la rareté.
const ACTS: Record<EffectKey, (tl: Timeline, cast: Cast) => void> = {
  // Un anneau net, une gerbe d'argent
  COMMON: (tl, c) => {
    const { fx, box } = c
    const open = flip(tl, c, {
      at: 0,
      turns: 1,
      windup: 0.17,
      hold: 0,
      settle: 0.36,
    })
    punch(tl, c, open, 1.05)
    tl.call(
      () => {
        c.audio()?.clack()
        fx.exposure(box, '#eef2ff', 0.4, 0.7, facing(c))
        fx.glow(box, '#b6c6e3', box.h * 1.3, 1.1)
        fx.wave(box, '#dbe4f0', {
          lean: 0.42,
          roll: -0.22,
          radius: box.w * 1.7,
          duration: 0.8,
        })
        fx.nova(box, SILVER, {
          count: 240,
          speed: box.w * 6,
          duration: 2,
          size: 6,
        })
      },
      undefined,
      open,
    )
    tl.to({}, { duration: 0.05 })
  },

  // Deux anneaux, une galaxie verte qui s'enroule
  UNCOMMON: (tl, c) => {
    const { fx, box } = c
    const open = 0.36
    tl.call(() => {
      fx.orbit(box, GREEN, {
        planes: [
          [0.34, -0.3],
          [0.34, 0.3],
        ],
        count: 130,
        radius: 1,
        open,
        duration: 1.3,
        out: 2,
      })
      fx.swell(box, '#22c55e', open, 0.8)
      c.audio()?.sting(1)
    })
    flip(tl, c, { at: 0, turns: 1, windup: 0.33, hold: 0.03, settle: 0.45 })
    punch(tl, c, open, 1.08)
    tl.call(
      () => {
        fx.exposure(box, '#dcfce7', 0.5, 0.8, facing(c))
        fx.glow(box, '#22c55e', box.h * 1.4, 1.3)
        fx.shock(box, '#4ade80', box.w * 1.9, 0.8, 0.9)
        for (const swirl of [1.9, 1.2]) {
          fx.nova(box, GREEN, {
            count: 150,
            speed: box.w * 7,
            duration: 2,
            arms: 6,
            swirl,
            trail: 0.07,
          })
        }
      },
      undefined,
      open,
    )
    tl.to({}, { duration: 0.15 }, open + 0.5)
  },

  // Deux anneaux croisés comme un atome, une étoile bleue à longues branches
  RARE: (tl, c) => {
    const { fx, box } = c
    const open = 0.51
    tl.call(() => {
      fx.orbit(box, BLUE, {
        planes: [
          [0.3, 0.85],
          [0.3, -0.85],
        ],
        count: 220,
        radius: 1.15,
        open,
        duration: 1.7,
        out: 2.3,
      })
      fx.swell(box, '#3b82f6', open, 1)
      c.audio()?.sting(2)
    })
    tl.to(c.card.mover, { scale: '*=0.93', duration: 0.46, ease: 'sine.in' }, 0)
    flip(tl, c, { at: 0, turns: 2, windup: 0.46, hold: 0.05, settle: 0.5 })
    tl.set(c.card.mover, { scale: '/=0.93' }, open)
    punch(tl, c, open, 1.12)
    tl.call(
      () => {
        fx.exposure(box, '#e0f2fe', 0.6, 0.9, facing(c))
        fx.glow(box, '#2563eb', box.h * 1.9, 1.6)
        fx.shock(box, '#7dd3fc', box.w * 2.6, 0.8)
        fx.glints(box, '#7dd3fc', 5, 1.3)
        fx.beams(box, BLUE, {
          count: 18,
          reach: box.h * 2,
          duration: 1.4,
          power: 0.45,
        })
        fx.nova(box, BLUE, {
          count: 230,
          speed: box.w * 13,
          duration: 2,
          arms: 8,
          trail: 0.1,
        })
        fx.nova(box, BLUE, {
          count: 240,
          speed: box.w * 8,
          duration: 2.8,
          size: 6,
        })
        c.shake(6)
        c.audio()?.impact()
      },
      undefined,
      open,
    )
    tl.call(() => fx.sweep(box, ['#e0f2fe'], 0.7, 0.7), undefined, open + 0.3)
    tl.to({}, { duration: 0.3 }, open + 0.65)
  },

  // Trois anneaux en gyroscope, deux détonations violettes
  EPIC: (tl, c) => {
    const { fx, box } = c
    const open = 0.63
    tl.call(() => {
      fx.orbit(box, VIOLET, {
        planes: [
          [0.24, 0],
          [0.3, 1.05],
          [0.3, -1.05],
        ],
        count: 380,
        radius: 1.2,
        open,
        duration: 2,
        out: 2.8,
        size: 7,
      })
      fx.swell(box, '#7c3aed', open, 1)
      c.audio()?.inhale()
    })
    tl.to(c.card.mover, { scale: '*=0.88', duration: 0.55, ease: 'sine.in' }, 0)
    flip(tl, c, { at: 0, turns: 3, windup: 0.55, hold: 0.08, settle: 0.6 })
    tl.set(c.card.mover, { scale: '/=0.88' }, open)
    punch(tl, c, open, 1.16)
    tl.call(
      () => {
        fx.exposure(box, '#f5e8ff', 0.7, 1, facing(c))
        fx.flare(box, '#a78bfa', 0.7)
        fx.glow(box, '#7c3aed', box.h * 2.6, 2)
        fx.shock(box, '#e9d5ff', box.w * 3.2, 0.8)
        fx.glints(box, '#e879f9', 8, 1.8)
        fx.beams(box, VIOLET, {
          count: 26,
          reach: box.h * 2.6,
          duration: 1.9,
          power: 0.5,
        })
        fx.nova(box, VIOLET, {
          count: 340,
          speed: box.w * 14,
          duration: 2.4,
          size: 7,
          trail: 0.08,
        })
        c.shake(12)
        c.audio()?.impact()
        c.audio()?.sting(3)
      },
      undefined,
      open,
    )
    // La seconde souffle ce que la première a laissé
    tl.call(
      () => {
        fx.glow(box, '#d946ef', box.h * 2, 1.3)
        for (const roll of [0.5, -0.5]) {
          fx.wave(box, '#f0abfc', {
            lean: 0.36,
            roll,
            radius: box.w * 3.6,
            duration: 1.1,
          })
        }
        fx.nova(box, ['#f0abfc', '#e879f9', '#ffffff'], {
          count: 260,
          speed: box.w * 9,
          duration: 3,
          swirl: 0.8,
          size: 6,
        })
        c.shake(7)
      },
      undefined,
      open + 0.26,
    )
    tl.call(() => fx.sweep(box, ['#f5d0fe'], 0.7), undefined, open + 0.5)
    tl.to({}, { duration: 0.35 }, open + 0.75)
  },

  // Rubans d'or : ils montent en spirale autour d'elle. Elle s'élève et tourne
  // avec eux, lentement, dans une poussière qui reste suspendue.
  BRILLIANT: (tl, c) => {
    const { fx, box, card } = c
    tl.call(() => {
      fx.ribbons(box, DIAMOND, 0.95, 3.4)
      fx.swell(box, '#fbbf24', 0.95, 0.8)
      c.audio()?.constellation(10, 0.75)
    })
    tl.to(
      card.mover,
      { y: `-=${box.h * 0.1}`, duration: 0.85, ease: 'sine.inOut' },
      0,
    )
    const open = flip(tl, c, {
      at: 0.1,
      turns: 2,
      windup: 0.78,
      hold: 0,
      settle: 0.9,
    })
    tl.to(
      card.mover,
      { y: `+=${box.h * 0.1}`, duration: 0.8, ease: 'sine.inOut' },
      open + 0.4,
    )
    tl.call(
      () => {
        // La carte est encore en l'air
        const lifted = { ...box, y: box.y - box.h * 0.1 }
        fx.exposure(lifted, '#fff7e0', 0.5, 0.9, facing(c))
        fx.glow(box, '#fcd34d', box.h * 1.7, 2.2)
        fx.glints(box, '#fde68a', 11, 1.9)
        fx.burst(box, DIAMOND, {
          count: 260,
          speed: box.w * 6,
          duration: 3.2,
          drag: 4.6,
          gravity: 26,
          size: 5,
          glitter: true,
        })
        c.audio()?.constellationFlash()
        c.audio()?.sting(4)
      },
      undefined,
      open,
    )
    tl.call(
      () => fx.sweep(box, ['#fff7e0', '#ffffff', '#fde68a'], 0.9, 0.85),
      undefined,
      open + 0.9,
    )
    tl.to({}, { duration: 0.35 }, open + 0.95)
  },

  // Tout l'or de l'écran la rejoint, elle s'emballe, le temps s'arrête, puis
  // des explosions en chaîne, sous une couronne qui continue de tourner
  LEGENDARY: (tl, c) => {
    const { fx, box } = c
    const screen = Math.hypot(window.innerWidth, window.innerHeight)
    const open = 0.91
    tl.call(() => {
      fx.orbit(box, GOLD, {
        planes: [
          [0.26, 0.12],
          [0.32, 1.15],
          [0.32, -0.95],
        ],
        count: 460,
        radius: 1.5,
        open,
        duration: 2,
        out: 3.4,
        size: 7,
      })
      fx.swell(box, '#f59e0b', open, 1)
      c.audio()?.eclipse(0.75)
    })
    tl.to(
      c.card.mover,
      { scale: '*=0.82', duration: 0.78, ease: 'power2.in' },
      0,
    )
    flip(tl, c, { at: 0, turns: 6, windup: 0.78, hold: 0.13, settle: 0.75 })
    tl.set(c.card.mover, { scale: '/=0.82' }, open)
    punch(tl, c, open, 1.2)
    tl.call(
      () => {
        fx.exposure(box, '#fff3c4', 0.9, 1, facing(c))
        fx.flare(box, '#fbbf24', 0.9)
        fx.glow(box, '#f59e0b', screen * 0.7, 3)
        fx.shock(box, '#fff3c4', box.w * 3.4, 0.8)
        fx.glints(box, '#fcd34d', 14, 2.8)
        fx.shock(box, '#f59e0b', box.w * 6, 1.5, 0.9)
        fx.beams(box, GOLD, {
          count: 44,
          reach: screen * 0.6,
          duration: 3.6,
          power: 0.65,
        })
        fx.nova(box, GOLD, {
          count: 420,
          speed: box.w * 17,
          duration: 3,
          size: 8,
          trail: 0.09,
        })
        // La couronne qui reste autour d'elle
        fx.orbit(box, GOLD, {
          planes: [
            [0.26, -0.16],
            [0.26, 0.16],
          ],
          count: 200,
          radius: 1.15,
          open: 0,
          duration: 3.8,
          out: 1.15,
          size: 6,
        })
        fx.rain(GOLD, 170, 4.4)
        c.shake(20)
        c.audio()?.impact()
        c.audio()?.sting(5)
      },
      undefined,
      open,
    )
    // Le bouquet : des éclats partent tout autour, l'un après l'autre
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + 0.6
      const pop = {
        x: box.x + Math.cos(a) * box.w * 1.25,
        y: box.y + Math.sin(a) * box.h * 0.72,
        w: 8,
        h: 8,
      }
      tl.call(
        () => {
          fx.glow(pop, '#fcd34d', box.w * 0.9, 0.7)
          fx.nova(pop, GOLD, {
            count: 75,
            speed: box.w * 6,
            duration: 1.5,
            size: 6,
            gravity: 40,
            trail: 0.08,
          })
        },
        undefined,
        open + 0.3 + i * 0.13,
      )
    }
    tl.call(
      () => fx.sweep(box, ['#fcd34d', '#fffbeb', '#fcd34d'], 0.95, 0.8),
      undefined,
      open + 0.6,
    )
    tl.to({}, { duration: 0.6 }, open + 1)
  },

  // Un trait de lumière blanche la traverse : elle devient prisme, le spectre
  // s'ouvre en éventail et fait le tour de l'écran. Elle s'incline ensuite d'un
  // côté puis de l'autre, comme on fait jouer une carte holo à la lumière.
  HOLOGRAPHIC: (tl, c) => {
    const { fx, box } = c
    const screen = Math.hypot(window.innerWidth, window.innerHeight)
    const open = flip(tl, c, {
      at: 0,
      turns: 3,
      windup: 0.78,
      hold: 0.12,
      settle: 0.6,
    })
    tl.call(
      () => {
        fx.prism(box, { open, duration: open + 1.9, reach: screen * 0.6 })
        c.audio()?.constellation(8, 0.7)
        c.audio()?.inhale()
      },
      undefined,
      0,
    )
    tl.to(c.card.mover, { scale: '*=0.92', duration: 0.76, ease: 'sine.in' }, 0)
    tl.set(c.card.mover, { scale: '/=0.92' }, open)
    punch(tl, c, open, 1.12)
    tl.call(
      () => {
        fx.exposure(box, '#ffffff', 0.6, 0.95, facing(c))
        fx.kaleido(box, screen * 0.5, 3.2)
        fx.shatter(box, 'foil', SPECTRUM, {
          count: 60,
          speed: box.w * 6.5,
          duration: 2.8,
          gravity: 260,
          size: box.w * 0.15,
        })
        fx.burst(box, SPECTRUM, {
          count: 220,
          speed: box.w * 8,
          duration: 2.2,
          drag: 3.4,
          gravity: 20,
          glitter: true,
        })
        c.shake(10)
        c.audio()?.constellationFlash()
        c.audio()?.sting(6)
      },
      undefined,
      open,
    )
    // La pellicule s'allume, et ses reflets glissent à contresens du geste
    const { foil, mover } = c.card
    const gleam = foil?.firstElementChild
    const tilt = { transformPerspective: 900, ease: 'sine.inOut' }
    const poses = [
      { rotationY: 24, rotationX: -7, duration: 0.45, shine: -10 },
      { rotationY: -20, rotationX: 6, duration: 0.62, shine: -56 },
      { rotationY: 0, rotationX: 0, duration: 0.45, shine: -33 },
    ]
    tl.addLabel('tilt', open + 0.3)
    if (foil && gleam) {
      tl.set(gleam, { xPercent: -33 }, 0)
      tl.to(foil, { opacity: 1, duration: 0.3 }, 'tilt')
    }
    let at = 0
    for (const { shine, ...pose } of poses) {
      tl.to(mover, { ...pose, ...tilt }, `tilt+=${at}`)
      if (gleam) {
        tl.to(
          gleam,
          {
            xPercent: shine,
            duration: pose.duration,
            ease: 'sine.inOut',
          },
          `tilt+=${at}`,
        )
      }
      at += pose.duration
    }
    if (foil) {
      tl.to(foil, { opacity: 0, duration: 0.5 }, `tilt+=${at - 0.3}`)
    }
  },
}

/** La pile que rend la capsule, au centre de l'écran, se distribue. Elle
 *  apparaît d'abord en fondu, exactement par-dessus les cartes 3D. */
function dealCards(cards: CardNodes[]): Timeline {
  const tl = gsap.timeline()
  cards.forEach((card, i) => {
    gsap.set(card.mover, {
      ...toCenter(card),
      scale: scaleOf(card, HANDOFF_WIDTH),
      opacity: 0,
      zIndex: 60 - i,
    })
    // Celles du dessous viennent ensuite : dix ombres d'un coup feraient un
    // cadre noir
    tl.to(
      card.mover,
      { opacity: 1, duration: 0.16, ease: 'sine.inOut' },
      i === 0 ? 0 : 0.1,
    )
    if (cards.length === 1) {
      return
    }
    const start = 0.16 + (i / cards.length) * 0.3
    tl.to(
      card.mover,
      { x: 0, y: 0, scale: 1, duration: 0.5, ease: 'power3.inOut' },
      start,
    )
    // Chaque carte s'incline en vol, vers le côté où elle part
    tl.to(
      card.mover,
      {
        rotation: i % 2 ? 7 : -7,
        duration: 0.25,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: 1,
      },
      start,
    )
    tl.set(card.mover, { zIndex: 'auto' })
  })
  return tl
}

/** Retourne une carte avec l'effet de sa rareté. Elle reste ensuite devant les
 *  derniers feux de l'effet : à l'appelant de la rabaisser. */
function playCard(
  key: EffectKey,
  cast: Omit<Cast, 'box' | 'spin'>,
  veil: HTMLElement,
  alone: boolean,
): Timeline {
  const { card } = cast
  const tl = gsap.timeline()
  const rect = card.slot.getBoundingClientRect()
  const spotlight = !alone && EFFECT_RANK[key] >= SPOTLIGHT_RANK
  const width = spotlight
    ? Math.min(280, window.innerWidth * 0.6, window.innerHeight * 0.4)
    : rect.width
  const box = {
    x: spotlight ? window.innerWidth / 2 : rect.left + rect.width / 2,
    y: spotlight ? window.innerHeight / 2 : rect.top + rect.height / 2,
    w: width,
    h: (width * rect.height) / rect.width,
  }
  tl.set(card.mover, { zIndex: 30 })
  if (spotlight) {
    tl.to(veil, { opacity: 1, duration: 0.3 })
    tl.to(
      card.mover,
      {
        ...toCenter(card),
        scale: scaleOf(card, width),
        duration: 0.42,
        ease: 'power3.inOut',
      },
      '<',
    )
  }
  const act = gsap.timeline()
  ACTS[key](act, { ...cast, box, spin: { deg: 0 } })
  tl.add(act)
  if (spotlight) {
    tl.to(veil, { opacity: 0, duration: 0.4 })
    tl.to(
      card.mover,
      { x: 0, y: 0, scale: 1, duration: 0.45, ease: 'power3.inOut' },
      '<',
    )
  }
  return tl
}

function shakeElement(el: HTMLElement, amplitude: number) {
  const state = { p: 0 }
  gsap.to(state, {
    p: 1,
    duration: 0.55,
    ease: 'none',
    onUpdate: () => {
      const a = amplitude * (1 - state.p) ** 2
      const x = Math.sin(state.p * 46) * a
      const y = Math.cos(state.p * 37) * a * 0.6
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`
    },
    onComplete: () => {
      el.style.transform = ''
    },
  })
}

type RevealShow = {
  cards: CardNodes[]
  effects: EffectKey[]
  /** Cartes encore face cachée ; relue à chaque tour, on peut la réordonner */
  queue: { current: number[] }
  fx: RevealFx
  stage: HTMLElement
  veil: HTMLElement
  onFace: (index: number) => void
  onDone: () => void
}

/** Distribue la pile puis retourne les cartes une à une. */
export function playReveal(show: RevealShow): {
  hurry: () => void
  cancel: () => void
} {
  const { cards, effects, queue, fx, stage, veil, onFace, onDone } = show
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let running: gsap.core.Animation
  let speed = 1
  let onStage: CardNodes | null = null

  const turn = (idx: number) => {
    const card = cards[idx]
    if (reduced) {
      showFace(card)
      onFace(idx)
      running = gsap.delayedCall(0.25, next)
      return
    }
    running = playCard(
      effects[idx],
      {
        card,
        fx,
        shake: (amplitude) => shakeElement(stage, amplitude),
        audio: () => (speed === 1 ? capsuleAudio : null),
        onFace: () => {
          if (speed > 1) {
            capsuleAudio.clack()
          }
          onFace(idx)
        },
      },
      veil,
      cards.length === 1,
    )
      .eventCallback('onComplete', next)
      .timeScale(speed)
  }

  const next = () => {
    const idx = queue.current.shift()
    if (idx === undefined) {
      onDone()
      return
    }
    if (onStage) {
      onStage.mover.style.zIndex = ''
    }
    onStage = cards[idx]
    // Grand lot sur petit écran : la carte vient d'abord sous les yeux
    const rect = onStage.slot.getBoundingClientRect()
    if (rect.top >= 0 && rect.bottom <= window.innerHeight) {
      turn(idx)
      return
    }
    onStage.slot.scrollIntoView({
      block: 'center',
      behavior: reduced ? 'auto' : 'smooth',
    })
    running = gsap.delayedCall(reduced ? 0 : 0.45, () => turn(idx))
  }

  running = reduced
    ? gsap.delayedCall(0.4, next)
    : dealCards(cards).eventCallback('onComplete', next)
  return {
    hurry: () => {
      speed = HURRY
      running.timeScale(speed)
      fx.hurry(speed)
    },
    cancel: () => {
      running.kill()
    },
  }
}
