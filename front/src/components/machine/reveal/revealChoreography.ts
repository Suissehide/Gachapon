import gsap from 'gsap'

import { capsuleAudio } from '../capsule/capsuleAudio'
import type { EffectKey } from './rarityConfig'
import type { Box, RevealFx } from './revealFx'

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

/** Tourne la carte de `turns` demi-tours. Son dos reste visible des deux
 *  côtés jusqu'au dernier : un tour de plus ne dévoile rien. */
function flip(
  tl: Timeline,
  { card, onFace }: Cast,
  turns: number,
  vars: gsap.TweenVars,
  at?: gsap.Position,
) {
  const state = { deg: 0 }
  const end = turns * 180
  let faceShown = false
  tl.to(
    state,
    {
      ...vars,
      deg: end,
      onUpdate: () => {
        const angle = ((state.deg + 90) % 180) - 90
        card.flipper.style.transform = `perspective(1000px) rotateY(${angle}deg)`
        if (!faceShown && state.deg >= end - 90) {
          faceShown = true
          showFace(card)
          onFace()
        }
      },
      onComplete: () => {
        card.flipper.style.transform = ''
      },
    },
    at,
  )
}

function showFace(card: CardNodes) {
  card.back.style.visibility = 'hidden'
  card.front.style.opacity = '1'
  card.front.style.pointerEvents = 'auto'
}

const ACTS: Record<EffectKey, (tl: Timeline, cast: Cast) => void> = {
  // Un quart de tour sec, un peu de poussière
  COMMON: (tl, c) => {
    tl.call(() => c.audio()?.clack())
    flip(tl, c, 1, { duration: 0.34, ease: 'power2.out' })
    tl.call(() => c.fx.dust(c.box), undefined, 0.16)
  },

  // Elle saute, portée par une hélice verte
  UNCOMMON: (tl, c) => {
    tl.call(() => {
      c.fx.helix(c.box, 0.85)
      c.audio()?.sting(1)
    })
    tl.to(c.card.mover, { y: '-=22', duration: 0.26, ease: 'power2.out' })
    flip(tl, c, 1, { duration: 0.42, ease: 'power2.inOut' }, 0.14)
    tl.to(c.card.mover, { y: '+=22', duration: 0.24, ease: 'power2.in' }, 0.42)
    tl.call(() => {
      c.fx.outline(c.box, '#22c55e', c.box.w * 0.25, 4, 0.55)
      c.fx.sparks(c.box, ['#22c55e', '#86efac', '#ffffff'], {
        count: 26,
        speed: c.box.w * 3,
        duration: 0.8,
        gravity: 160,
      })
    })
  },

  // Double tour entre deux comètes
  RARE: (tl, c) => {
    tl.call(() => {
      c.fx.comets(c.box, 0.95)
      c.audio()?.sting(2)
    })
    tl.to(c.card.mover, { scale: '*=1.07', duration: 0.75, ease: 'sine.in' }, 0)
    flip(tl, c, 3, { duration: 0.95, ease: 'power2.inOut' }, 0.05)
    tl.to(
      c.card.mover,
      { scale: '/=1.07', duration: 0.18, ease: 'power3.in' },
      0.8,
    )
    tl.call(
      () => {
        c.fx.flare(c.box, '#93c5fd', c.box.h * 1.1, 0.5)
        c.fx.glow(c.box, '#3b82f6', c.box.h * 1.2, 0.8)
        c.fx.groundRing(c.box, '#60a5fa', c.box.w * 2, 6, 0.7)
        c.fx.sparks(c.box, ['#3b82f6', '#93c5fd', '#ffffff'], {
          count: 34,
          speed: c.box.w * 5,
          duration: 0.8,
        })
      },
      undefined,
      0.95,
    )
    tl.to({}, { duration: 0.15 })
  },

  // Elle se soulève en crépitant, l'éclair la frappe et la retourne
  EPIC: (tl, c) => {
    tl.call(() => {
      c.fx.crackle(c.box, 0.75)
      c.audio()?.inhale()
    })
    tl.to(c.card.mover, { y: '-=14', duration: 0.7, ease: 'sine.out' })
    tl.to(
      c.card.flipper,
      { x: 3, duration: 0.04, repeat: 17, yoyo: true, ease: 'none' },
      0,
    )
    tl.call(() => {
      c.fx.strike(c.box)
      c.shake(12)
      c.audio()?.impact()
      c.audio()?.sting(3)
    })
    tl.to(c.card.mover, { y: '+=14', duration: 0.12, ease: 'power4.in' })
    flip(tl, c, 1, { duration: 0.24, ease: 'power3.out' }, '<')
    tl.to({}, { duration: 0.6 })
  },

  // L'or de l'écran la rejoint, elle s'emballe, puis éclate en soleil
  LEGENDARY: (tl, c) => {
    tl.call(() => {
      c.fx.gather(c.box, 1.35)
      c.audio()?.eclipse(1.35)
    })
    tl.to(
      c.card.mover,
      { scale: '*=0.84', duration: 1.3, ease: 'power2.in' },
      0,
    )
    flip(tl, c, 9, { duration: 1.45, ease: 'power2.in' }, 0)
    tl.call(() => {
      c.fx.sunburst(c.box, 2.4)
      c.shake(20)
      c.audio()?.impact()
      c.audio()?.sting(5)
    })
    tl.to(c.card.mover, { scale: '/=0.84', duration: 0.6, ease: 'back.out(3)' })
    tl.to({}, { duration: 1 })
  },

  // Les étoiles font le tour du cadre, puis un reflet la traverse
  BRILLIANT: (tl, c) => {
    tl.call(() => {
      c.fx.garland(c.box, 0.8)
      c.audio()?.constellation(8, 0.75)
    })
    tl.to(c.card.mover, { rotation: 3, duration: 0.8, ease: 'sine.inOut' }, 0)
    flip(tl, c, 1, { duration: 0.5, ease: 'power2.inOut' }, 0.8)
    tl.to(
      c.card.mover,
      { rotation: 0, duration: 0.45, ease: 'back.out(2)' },
      0.95,
    )
    tl.call(
      () => {
        c.fx.glint(c.box)
        c.audio()?.sting(4)
      },
      undefined,
      1.15,
    )
    tl.to({}, { duration: 0.6 })
  },

  // Trois spectres se rejoignent, la carte ressort en arc-en-ciel
  HOLOGRAPHIC: (tl, c) => {
    tl.call(() => {
      c.fx.ghosts(c.box, 0.95)
      c.audio()?.inhale()
    })
    tl.to(c.card.flipper, { opacity: 0.35, duration: 0.25 }, 0)
    tl.to(
      c.card.flipper,
      { opacity: 1, duration: 0.25, ease: 'power3.in' },
      0.7,
    )
    tl.call(
      () => {
        c.fx.prism(c.box, 2)
        c.fx.flare(c.box, '#ffffff', c.box.h * 1.3, 0.5)
        c.shake(9)
        c.audio()?.constellationFlash()
        c.audio()?.sting(6)
      },
      undefined,
      0.95,
    )
    flip(tl, c, 3, { duration: 0.8, ease: 'power3.out' }, 0.95)
    tl.to({}, { duration: 0.6 })
  },
}

/** La pile que rend la capsule, au centre de l'écran, se distribue. */
function dealCards(cards: CardNodes[]): Timeline {
  const tl = gsap.timeline()
  cards.forEach((card, i) => {
    const depth = Math.min(i, 5)
    gsap.set(card.mover, {
      ...toCenter(card),
      scale: scaleOf(card, HANDOFF_WIDTH),
      rotation: i === 0 ? 0 : (i % 2 ? 1 : -1) * depth * 1.4,
      zIndex: 60 - i,
    })
    tl.to(
      card.mover,
      {
        x: 0,
        y: 0,
        scale: 1,
        rotation: 0,
        duration: cards.length > 1 ? 0.5 : 0.01,
        ease: 'power3.out',
      },
      0.45 + (i / cards.length) * 0.45,
    )
    tl.set(card.mover, { zIndex: 'auto' })
  })
  return tl
}

/** Retourne une carte avec l'effet de sa rareté. Elle reste ensuite devant les
 *  derniers feux de l'effet : à l'appelant de la rabaisser. */
function playCard(
  key: EffectKey,
  cast: Omit<Cast, 'box'>,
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
  ACTS[key](act, { ...cast, box })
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
