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

const SILVER = ['#ffffff', '#dbe4f0', '#94a3b8']
const GREEN = ['#22c55e', '#4ade80', '#a3e635', '#bbf7d0']
const ICE = ['#7dd3fc', '#38bdf8', '#bae6fd', '#60a5fa']
const VIOLET = ['#8b5cf6', '#c4b5fd', '#d946ef', '#60a5fa']
// Nuages de la nébuleuse : couleur et portée, en largeurs de carte
const NEBULA: [string, number][] = [
  ['#6d28d9', 2.6],
  ['#c026d3', 1.9],
  ['#2563eb', 3.2],
]
const GOLD = ['#f59e0b', '#fcd34d', '#d97706', '#fff3c4']
const DIAMOND = ['#fff7e0', '#fde68a', '#fbbf24', '#ffffff', '#bfdbfe']

// Chaque rareté a sa mise en scène : son geste de carte et sa matière, que les
// autres n'emploient pas. Poussière, vent, glace, trou noir, rubans d'or,
// météore, prisme.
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
        fx.smoke(box, '#cbd5e1', {
          count: 14,
          reach: box.w * 0.6,
          duration: 0.8,
          size: box.w * 0.7,
        })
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

  // Vent : une bourrasque de feuilles s'enroule autour d'elle et la retourne
  // au passage, comme une page
  UNCOMMON: (tl, c) => {
    const { fx, box, card } = c
    tl.call(() => {
      fx.gust(box, GREEN, 1.1)
      c.audio()?.sting(1)
    })
    tl.to(
      card.mover,
      {
        x: `-=${box.w * 0.16}`,
        rotation: -9,
        duration: 0.3,
        ease: 'sine.inOut',
      },
      0,
    )
    const open = flip(tl, c, {
      at: 0.12,
      turns: 1,
      windup: 0.3,
      hold: 0,
      settle: 0.5,
    })
    tl.to(
      card.mover,
      {
        x: `+=${box.w * 0.3}`,
        y: `-=${box.h * 0.08}`,
        rotation: 11,
        duration: 0.32,
        ease: 'sine.inOut',
      },
      0.3,
    )
    tl.to(
      card.mover,
      {
        x: `-=${box.w * 0.14}`,
        y: `+=${box.h * 0.08}`,
        rotation: 0,
        duration: 0.42,
        ease: 'back.out(1.6)',
      },
      0.62,
    )
    tl.call(
      () => {
        fx.glow(box, '#22c55e', box.h * 1.2, 1.1, 0.7)
      },
      undefined,
      open,
    )
  },

  // Glace : le givre la prend, elle grelotte sous les cristaux, puis la gangue
  // éclate d'un coup sur la face, sans qu'elle ait tourné
  RARE: (tl, c) => {
    const { fx, box, card } = c
    const open = 0.52
    tl.call(() => {
      fx.frost(box, ICE, open, 2.1)
      fx.swell(box, '#38bdf8', open, 0.7)
      c.audio()?.inhale()
    })
    tl.to(
      card.flipper,
      { x: 2, duration: 0.03, repeat: 11, yoyo: true, ease: 'none' },
      open - 0.33,
    )
    tl.call(
      () => {
        turnUp(c)
        fx.exposure(box, '#e0f2fe', 0.7, 1, () => 1)
        fx.glow(box, '#38bdf8', box.h * 1.5, 1.1)
        // L'air glacé retombe autour d'elle
        fx.smoke(box, '#bae6fd', {
          count: 24,
          reach: box.w * 1.2,
          duration: 1.6,
          size: box.w * 1.1,
        })
        fx.burst(box, ['#ffffff', '#e0f2fe', '#bae6fd'], {
          count: 170,
          speed: box.w * 5,
          duration: 2.2,
          drag: 4.5,
          gravity: 60,
          size: 5,
          glitter: true,
        })
        c.shake(6)
        c.audio()?.clack()
        c.audio()?.sting(2)
      },
      undefined,
      open,
    )
    punch(tl, c, open, 1.13)
    tl.to({}, { duration: 0.3 }, open + 0.6)
  },

  // Trou noir : elle tombe dedans en tournoyant, l'écran se tait, puis une
  // étoile explose et la recrache dans sa nébuleuse
  EPIC: (tl, c) => {
    const { fx, box, card } = c
    const open = 0.64
    tl.call(() => {
      fx.hole(box, VIOLET, 0.58)
      fx.prime(NEBULA.map(([color]) => color))
      c.audio()?.inhale()
    })
    tl.to(
      card.mover,
      { scale: '*=0.02', rotation: 400, duration: 0.5, ease: 'power3.in' },
      0.06,
    )
    tl.set(card.mover, { rotation: 0 }, open)
    tl.call(
      () => {
        turnUp(c)
        fx.flare(box, '#a78bfa', 0.9)
        fx.shock(box, '#e9d5ff', box.w * 5, 0.9)
        fx.glow(box, '#7c3aed', box.h * 2.2, 1.8)
        // La nébuleuse : trois nuages de lumière qui se mêlent
        for (const [color, reach] of NEBULA) {
          fx.smoke(box, color, {
            count: 8,
            reach: box.w * reach,
            duration: 2.9,
            size: box.w * 2.3,
            glow: true,
          })
        }
        fx.burst(box, VIOLET, {
          count: 380,
          speed: box.w * 12,
          duration: 2.6,
          drag: 3.6,
          glitter: true,
        })
        c.shake(14)
        c.audio()?.impact()
        c.audio()?.sting(3)
      },
      undefined,
      open,
    )
    tl.to(
      card.mover,
      { scale: '/=0.02', duration: 0.95, ease: 'elastic.out(1, 0.55)' },
      open,
    )
    tl.to({}, { duration: 0.35 }, open + 0.8)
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

  // Météore : elle file hors de l'écran, un silence, puis elle retombe en feu
  // et s'écrase. Colonne de lumière, fontaine de pièces, soleil levant.
  LEGENDARY: (tl, c) => {
    const { fx, box, card } = c
    const screen = Math.hypot(window.innerWidth, window.innerHeight)
    const height = window.innerHeight / 2 + box.h * 1.3
    const fall = 0.42
    const open = 0.94
    tl.call(() => {
      fx.swell(box, '#f59e0b', 0.4, 0.9)
      c.audio()?.eclipse(0.8)
    })
    // Elle se tasse, puis part comme une fusée
    tl.to(
      card.mover,
      { y: `+=${box.h * 0.08}`, duration: 0.14, ease: 'power2.out' },
      0,
    )
    tl.to(
      card.mover,
      {
        y: `-=${height + box.h * 0.08}`,
        duration: 0.26,
        ease: 'power3.in',
      },
      0.14,
    )
    tl.call(() => fx.meteor(box, height, fall), undefined, open - fall)
    tl.to(
      card.mover,
      { y: `+=${height}`, duration: fall, ease: 'power1.in' },
      open - fall,
    )
    tl.call(
      () => {
        turnUp(c)
        fx.exposure(box, '#fff3c4', 0.9, 1, () => 1)
        fx.impact(box, 2)
        fx.glow(box, '#f97316', box.h * 2.4, 2.4)
        fx.beams(box, GOLD, {
          count: 40,
          reach: screen * 0.6,
          duration: 3.2,
          power: 0.6,
        })
        fx.smoke(
          { ...box, y: box.y + box.h * 0.5, h: box.h * 0.12 },
          '#fdba74',
          {
            count: 30,
            reach: box.w * 3,
            duration: 1.6,
            size: box.w * 1.3,
          },
        )
        fx.shatter(box, 'coin', ['#f59e0b', '#fbbf24', '#fde047'], {
          count: 80,
          speed: box.w * 6.5,
          duration: 3,
          gravity: 1500,
          size: box.w * 0.2,
          lift: 1.5,
        })
        fx.burst(box, GOLD, {
          count: 320,
          speed: box.w * 11,
          duration: 2.4,
          gravity: 220,
          size: 7,
        })
        fx.rain(GOLD, 170, 4.4)
        c.shake(30)
        c.audio()?.impact()
        c.audio()?.sting(5)
      },
      undefined,
      open,
    )
    // Le choc l'écrase au sol, elle se redresse d'un ressort
    tl.fromTo(
      card.flipper,
      { scaleX: 1.16, scaleY: 0.8, transformOrigin: '50% 100%' },
      {
        scaleX: 1,
        scaleY: 1,
        duration: 0.8,
        ease: 'elastic.out(1.1, 0.4)',
        immediateRender: false,
      },
      open,
    )
    tl.call(
      () => fx.sweep(box, ['#fcd34d', '#fffbeb', '#fcd34d'], 0.95, 0.8),
      undefined,
      open + 0.7,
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
