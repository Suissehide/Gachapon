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
  const { card, spin, onFace } = c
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
  tl.call(
    () => {
      showFace(card)
      onFace()
    },
    undefined,
    opening,
  )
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

const SILVER = ['#ffffff', '#dbe4f0', '#94a3b8']
const GREEN = ['#22c55e', '#86efac', '#10b981', '#ecfccb']
const BLUE = ['#3b82f6', '#7dd3fc', '#2563eb', '#e0f2fe']
const VIOLET = ['#8b5cf6', '#c4b5fd', '#6d28d9', '#f5d0fe']
const GOLD = ['#f59e0b', '#fcd34d', '#d97706', '#fff3c4']
const DIAMOND = ['#fff7e0', '#fde68a', '#fbbf24', '#ffffff', '#bfdbfe']

// Chaque effet suit la même phrase : la lumière se rassemble, la carte se fige
// par la tranche, puis tout se libère. L'ampleur monte avec la rareté.
const ACTS: Record<EffectKey, (tl: Timeline, cast: Cast) => void> = {
  // Un retournement net dans un souffle de poussière d'argent
  COMMON: (tl, c) => {
    const { fx, box } = c
    const open = flip(tl, c, {
      at: 0,
      turns: 1,
      windup: 0.17,
      hold: 0,
      settle: 0.34,
    })
    tl.call(
      () => {
        c.audio()?.clack()
        fx.exposure(box, '#dbe4f0', 0.4, 0.45, facing(c))
        fx.shock(box, '#94a3b8', box.w * 0.85, 0.55, 0.4)
        fx.burst(box, SILVER, {
          count: 45,
          speed: box.w * 2.4,
          duration: 1,
          size: 4,
          gravity: 60,
        })
      },
      undefined,
      open,
    )
    tl.to({}, { duration: 0.05 })
  },

  // Des lucioles montent en spirale autour d'elle, puis s'égaillent
  UNCOMMON: (tl, c) => {
    const { fx, box } = c
    tl.call(() => {
      fx.vortex(box, GREEN, { count: 90, duration: 0.8, turns: 0.9, rise: 0.7 })
      fx.swell(box, '#22c55e', 0.55, 0.5)
      c.audio()?.sting(1)
    })
    tl.to(c.card.mover, { y: '-=16', duration: 0.5, ease: 'sine.out' }, 0)
    const open = flip(tl, c, {
      at: 0.18,
      turns: 1,
      windup: 0.34,
      hold: 0.03,
      settle: 0.42,
    })
    tl.to(c.card.mover, { y: '+=16', duration: 0.36, ease: 'sine.inOut' }, open)
    tl.call(
      () => {
        fx.exposure(box, '#86efac', 0.5, 0.6, facing(c))
        fx.glow(box, '#22c55e', box.h, 0.9, 0.7)
        fx.shock(box, '#22c55e', box.w * 1.3, 0.75, 0.55)
        fx.burst(box, GREEN, {
          count: 110,
          speed: box.w * 3.4,
          duration: 1.5,
          gravity: -30,
        })
        fx.embers(box, GREEN, 22, 1.7)
      },
      undefined,
      open,
    )
    tl.to({}, { duration: 0.1 })
  },

  // La lumière bleue file vers elle, un tour et demi, onde de choc froide
  RARE: (tl, c) => {
    const { fx, box } = c
    tl.call(() => {
      fx.gather(box, BLUE, {
        count: 130,
        duration: 0.74,
        reach: box.w * 3,
        spin: 1.8,
      })
      fx.contour(box, '#60a5fa', 0.55, 0.7)
      fx.swell(box, '#3b82f6', 0.78, 0.8)
      c.audio()?.sting(2)
    })
    tl.to(c.card.mover, { scale: '*=0.94', duration: 0.7, ease: 'sine.in' }, 0)
    const open = flip(tl, c, {
      at: 0.05,
      turns: 2,
      windup: 0.68,
      hold: 0.06,
      settle: 0.5,
    })
    tl.set(c.card.mover, { scale: '/=0.94' }, open)
    punch(tl, c, open, 1.06)
    tl.call(() => fx.slit(box, '#7dd3fc', 0.24), undefined, open - 0.13)
    tl.call(
      () => {
        fx.exposure(box, '#bae6fd', 0.55, 0.75, facing(c))
        fx.glow(box, '#3b82f6', box.h * 1.3, 1.1, 0.9)
        fx.shock(box, '#60a5fa', box.w * 2, 0.8, 0.8)
        fx.beams(box, BLUE, {
          count: 12,
          reach: box.h * 1.7,
          duration: 1.1,
          power: 0.4,
        })
        fx.burst(box, BLUE, {
          count: 190,
          speed: box.w * 6,
          duration: 1.5,
          drag: 3.6,
          gravity: 40,
        })
        fx.embers(box, BLUE, 26, 1.8)
      },
      undefined,
      open,
    )
    tl.call(() => fx.sweep(box, ['#e0f2fe'], 0.7, 0.6), undefined, open + 0.3)
    tl.to({}, { duration: 0.2 }, open + 0.65)
  },

  // Elle se charge en crépitant, l'éclair la frappe et l'ouvre
  EPIC: (tl, c) => {
    const { fx, box } = c
    tl.call(() => {
      fx.gather(box, VIOLET, {
        count: 170,
        duration: 0.86,
        reach: box.w * 3.4,
        spin: 0.7,
      })
      fx.crackle(box, 0.9, true)
      fx.swell(box, '#7c3aed', 0.92, 1)
      c.audio()?.inhale()
    })
    tl.to(c.card.mover, { y: '-=14', duration: 0.8, ease: 'sine.out' }, 0)
    tl.to(
      c.card.flipper,
      { x: 2.5, duration: 0.04, repeat: 17, yoyo: true, ease: 'none' },
      0.1,
    )
    const open = flip(tl, c, {
      at: 0.5,
      turns: 1,
      windup: 0.32,
      hold: 0.1,
      settle: 0.5,
    })
    tl.to(c.card.mover, { y: '+=14', duration: 0.12, ease: 'power4.in' }, open)
    punch(tl, c, open, 1.1)
    tl.call(() => fx.slit(box, '#a78bfa', 0.26), undefined, open - 0.14)
    tl.call(
      () => {
        fx.strike(box)
        fx.exposure(box, '#ddd6fe', 0.6, 0.85, facing(c))
        fx.glow(box, '#7c3aed', box.h * 1.7, 1.4)
        fx.shock(box, '#c4b5fd', box.w * 2.4, 0.7)
        fx.shock(box, '#7c3aed', box.w * 3.6, 1.2, 0.7)
        fx.burst(box, VIOLET, {
          count: 260,
          speed: box.w * 7.5,
          duration: 1.8,
          gravity: 130,
        })
        fx.crackle(box, 1.2, false)
        fx.embers(box, VIOLET, 40, 2.2)
        c.shake(10)
        c.audio()?.impact()
        c.audio()?.sting(3)
      },
      undefined,
      open,
    )
    tl.call(() => fx.sweep(box, ['#f5d0fe'], 0.7), undefined, open + 0.3)
    tl.to({}, { duration: 0.35 }, open + 0.65)
  },

  // Un tourbillon de poussière de diamant l'enveloppe, se resserre sur son
  // contour, puis éclate en un nuage scintillant qui met du temps à retomber
  BRILLIANT: (tl, c) => {
    const { fx, box } = c
    tl.call(() => {
      fx.vortex(box, DIAMOND, {
        count: 380,
        duration: 1.35,
        turns: 1.7,
        size: 9,
      })
      fx.swell(box, '#fbbf24', 1.3, 0.75)
      c.audio()?.constellation(10, 1.1)
    })
    tl.call(() => fx.contour(box, '#fde68a', 0.75, 1), undefined, 0.5)
    tl.to(c.card.mover, { y: '-=12', duration: 1.2, ease: 'sine.inOut' }, 0)
    tl.to(c.card.mover, { rotation: -3, duration: 1.2, ease: 'sine.inOut' }, 0)
    const open = flip(tl, c, {
      at: 0.75,
      turns: 1,
      windup: 0.48,
      hold: 0.12,
      settle: 0.6,
    })
    tl.to(c.card.mover, { rotation: 0, duration: 0.12 }, open - 0.12)
    tl.to(c.card.mover, { y: '+=12', duration: 0.7, ease: 'sine.inOut' }, open)
    punch(tl, c, open, 1.09)
    tl.call(() => fx.slit(box, '#fde68a', 0.3), undefined, open - 0.17)
    tl.call(
      () => {
        fx.exposure(box, '#fff7e0', 0.75, 0.95, facing(c))
        fx.glow(box, '#fcd34d', box.h * 1.6, 1.6, 0.9)
        fx.shock(box, '#fff3c4', box.w * 2.5, 1, 0.8)
        fx.beams(box, DIAMOND, {
          count: 26,
          reach: box.h * 1.9,
          duration: 1.7,
          power: 0.42,
        })
        fx.burst(box, DIAMOND, {
          count: 340,
          speed: box.w * 7,
          duration: 2.8,
          drag: 3.8,
          gravity: 34,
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
      open + 0.4,
    )
    tl.to({}, { duration: 0.35 }, open + 0.95)
  },

  // Tout l'or de l'écran la rejoint, elle s'emballe, le temps s'arrête, puis
  // un soleil se lève derrière elle sous une pluie de poussière d'or
  LEGENDARY: (tl, c) => {
    const { fx, box } = c
    const screen = Math.hypot(window.innerWidth, window.innerHeight)
    tl.call(() => {
      fx.gather(box, GOLD, {
        count: 340,
        duration: 1.5,
        reach: screen * 0.5,
        spin: 1.5,
      })
      fx.swell(box, '#f59e0b', 1.55, 1)
      c.audio()?.eclipse(1.35)
    })
    tl.call(() => fx.contour(box, '#fcd34d', 0.8, 1.4), undefined, 0.6)
    tl.to(
      c.card.mover,
      { scale: '*=0.84', duration: 1.4, ease: 'power2.in' },
      0,
    )
    const open = flip(tl, c, {
      at: 0,
      turns: 8,
      windup: 1.42,
      hold: 0.18,
      settle: 0.7,
    })
    tl.set(c.card.mover, { scale: '/=0.84' }, open)
    punch(tl, c, open, 1.14)
    tl.call(() => fx.slit(box, '#fcd34d', 0.36), undefined, open - 0.22)
    tl.call(
      () => {
        fx.exposure(box, '#fff3c4', 0.8, 1, facing(c))
        fx.glow(box, '#f59e0b', box.h * 2.4, 2.2)
        fx.shock(box, '#fff3c4', box.w * 3, 0.8)
        fx.shock(box, '#f59e0b', box.w * 5, 1.5, 0.8)
        fx.beams(box, GOLD, {
          count: 44,
          reach: screen * 0.55,
          duration: 2.8,
          power: 0.6,
        })
        fx.burst(box, GOLD, {
          count: 420,
          speed: box.w * 10,
          duration: 2.6,
          gravity: 150,
          size: 7,
        })
        fx.rain(GOLD, 170, 4)
        fx.embers(box, GOLD, 60, 3)
        c.shake(18)
        c.audio()?.impact()
        c.audio()?.sting(5)
      },
      undefined,
      open,
    )
    tl.call(
      () => fx.sweep(box, ['#fcd34d', '#fffbeb', '#fcd34d'], 0.95, 0.8),
      undefined,
      open + 0.5,
    )
    tl.to({}, { duration: 0.6 }, open + 1)
  },

  // Trois spectres se rejoignent dans un tourbillon irisé, et la carte se
  // disperse en arc-en-ciel comme à travers un prisme
  HOLOGRAPHIC: (tl, c) => {
    const { fx, box } = c
    const screen = Math.hypot(window.innerWidth, window.innerHeight)
    tl.call(() => {
      fx.ghosts(box, 1.3)
      fx.vortex(box, SPECTRUM, { count: 240, duration: 1.35, turns: 1.5 })
      fx.swell(box, '#e0f2fe', 1.35, 0.6)
      c.audio()?.constellation(8, 1)
      c.audio()?.inhale()
    })
    tl.to(c.card.flipper, { opacity: 0.4, duration: 0.3 }, 0)
    tl.to(c.card.flipper, { opacity: 1, duration: 0.3 }, 0.9)
    const open = flip(tl, c, {
      at: 0.55,
      turns: 3,
      windup: 0.7,
      hold: 0.15,
      settle: 0.65,
    })
    punch(tl, c, open, 1.12)
    tl.call(() => fx.slit(box, '#a5f3fc', 0.32), undefined, open - 0.19)
    tl.call(
      () => {
        fx.exposure(box, '#ffffff', 0.75, 0.95, facing(c))
        fx.glow(box, '#a855f7', box.h * 1.9, 1.8, 0.8)
        fx.shock(box, '#22d3ee', box.w * 2.6, 0.9)
        fx.shock(box, '#ec4899', box.w * 3.6, 1.3, 0.8)
        fx.beams(box, SPECTRUM, {
          count: 48,
          reach: screen * 0.5,
          duration: 2.5,
          power: 0.65,
        })
        fx.burst(box, SPECTRUM, {
          count: 400,
          speed: box.w * 9,
          duration: 2.6,
          drag: 3.4,
          gravity: 20,
          glitter: true,
        })
        fx.embers(box, SPECTRUM, 55, 2.8)
        c.shake(10)
        c.audio()?.constellationFlash()
        c.audio()?.sting(6)
      },
      undefined,
      open,
    )
    tl.call(() => fx.sweep(box, SPECTRUM, 1, 0.6), undefined, open + 0.4)
    tl.to({}, { duration: 0.4 }, open + 1)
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
      { opacity: 1, duration: 0.28, ease: 'sine.inOut' },
      i === 0 ? 0 : 0.2,
    )
    if (cards.length === 1) {
      return
    }
    const start = 0.34 + (i / cards.length) * 0.4
    tl.to(
      card.mover,
      { x: 0, y: 0, scale: 1, duration: 0.6, ease: 'power3.inOut' },
      start,
    )
    // Chaque carte s'incline en vol, vers le côté où elle part
    tl.to(
      card.mover,
      {
        rotation: i % 2 ? 7 : -7,
        duration: 0.3,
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
