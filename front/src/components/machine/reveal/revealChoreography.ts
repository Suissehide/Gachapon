import gsap from 'gsap'

import { capsuleAudio } from '../capsule/capsuleAudio'
import type { EffectKey } from './rarityConfig'
import { type Box, type RevealFx, SPECTRUM, warmImages } from './revealFx'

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

// Dans un lot, seule la meilleure carte a droit au spectacle entier, en dernier.
// Les autres jouent la même explosion sur place, en plus vif (`pace`), et la
// suivante part `next` secondes après, pendant que la lumière retombe encore.
const COMPACT: Record<EffectKey, { pace: number; next: number }> = {
  COMMON: { pace: 1, next: 0.18 },
  UNCOMMON: { pace: 1, next: 0.26 },
  RARE: { pace: 1.4, next: 0.5 },
  EPIC: { pace: 1.6, next: 0.65 },
  BRILLIANT: { pace: 1.6, next: 0.8 },
  LEGENDARY: { pace: 1.5, next: 1.05 },
  HOLOGRAPHIC: { pace: 1.6, next: 0.9 },
}

// Taille des cartes 3D quand la capsule rend la main à la grille
const HANDOFF_WIDTH = 256

export type CardNodes = {
  slot: HTMLElement
  mover: HTMLElement
  flipper: HTMLElement
  back: HTMLElement
  front: HTMLElement
  /** Voile de lumière, posé sur la carte : il tourne et grandit avec elle */
  heat: HTMLElement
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
  /** Plus de 1 : version courte, dans un lot */
  pace: number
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

// La face sort chauffée à blanc, puis retrouve ses couleurs
function sear(
  tl: Timeline,
  c: Cast,
  at: number,
  color: string,
  duration: number,
  power: number,
) {
  tl.set(c.card.heat, { backgroundColor: color, opacity: power }, at)
  tl.to(c.card.heat, { opacity: 0, duration, ease: 'power1.out' }, at)
}

const SILVER = ['#cbd5e1', '#f8fafc', '#94a3b8']
const GREEN = ['#16a34a', '#86efac', '#a3e635']
const PARTY = ['#22c55e', '#86efac', '#a3e635', '#facc15', '#f0fdf4', '#14b8a6']
const BLUE = ['#2563eb', '#7dd3fc', '#e0f2fe']
const VIOLET = ['#9333ea', '#e879f9', '#c4b5fd']
const GOLD = ['#f97316', '#fcd34d', '#fbbf24', '#fff3c4']
const DIAMOND = ['#fff7e0', '#fde68a', '#fbbf24', '#ffffff', '#bfdbfe']

export const warmReveal = () => warmImages([SILVER, GREEN, BLUE, VIOLET, GOLD])

type Fuse = {
  /** Instant de la détonation */
  open: number
  colors: readonly string[]
  /** De 0,3 à 1 : lumière qui fuit, tremblement, recul */
  power: number
  settle: number
  /** Silence entre la charge et la détonation */
  still?: number
  /** Elle gonfle avant de se tasser d'un coup */
  swell?: boolean
}

/** La carte se charge : elle se tasse, tremble de plus en plus fort et laisse
 *  fuir la lumière. Elle s'ouvre avec la détonation, qui la projette vers
 *  l'œil. Renvoie le cadre de la carte pendant la charge. */
function ignite(tl: Timeline, c: Cast, o: Fuse): Box {
  const { card, fx, box } = c
  const still = o.still ?? 0
  const windup = 0.09
  const build = o.open - still - windup
  // Le cadre de la carte, qui se tasse avec elle
  const live = { ...box }
  tl.call(
    () => {
      fx.charge(live, o.colors, build, o.power)
      c.audio()?.play('charge', build / c.pace, o.power)
    },
    undefined,
    0,
  )
  const state = { p: 0 }
  tl.to(
    state,
    {
      p: 1,
      duration: build,
      ease: 'power1.in',
      onUpdate: () => {
        const a = state.p * box.w * 0.035 * o.power
        const x = (Math.random() - 0.5) * 2 * a
        const y = (Math.random() - 0.5) * 2 * a
        const turn = (Math.random() - 0.5) * state.p * 5 * o.power
        card.flipper.style.transform = `translate(${x}px, ${y}px) rotate(${turn}deg)`
      },
      onComplete: () => {
        card.flipper.style.transform = ''
      },
    },
    0,
  )
  const squeeze = 1 - 0.2 * o.power
  const swell = o.swell ? 1.1 : 1
  const crunch = o.swell ? build * 0.14 : build
  if (o.swell) {
    const vars = { duration: build - crunch, ease: 'sine.in' }
    tl.to(card.mover, { scale: `*=${swell}`, ...vars }, 0)
    tl.to(live, { w: box.w * swell, h: box.h * swell, ...vars }, 0)
  }
  const vars = { duration: crunch, ease: 'power2.in' }
  tl.to(card.mover, { scale: `*=${squeeze / swell}`, ...vars }, build - crunch)
  tl.to(
    live,
    { w: box.w * squeeze, h: box.h * squeeze, ...vars },
    build - crunch,
  )
  flip(tl, c, {
    at: o.open - windup,
    turns: 1,
    windup,
    hold: 0,
    settle: o.settle,
  })
  tl.set(card.mover, { scale: `/=${squeeze}` }, o.open)
  punch(tl, c, o.open, 1.08 + 0.2 * o.power)
  return live
}

// Tout part du centre de la carte : elle se charge, puis explose. L'explosion
// grandit avec la rareté, et chacune projette sa propre matière.
const ACTS: Record<EffectKey, (tl: Timeline, cast: Cast) => void> = {
  // Une onde de choc, sèche
  COMMON: (tl, c) => {
    const { fx, box } = c
    const open = 0.19
    ignite(tl, c, { open, colors: SILVER, power: 0.3, settle: 0.34 })
    sear(tl, c, open, '#ffffff', 0.35, 0.8)
    tl.call(
      () => {
        fx.blast(box, SILVER, 0.22, 1.1)
        fx.shock(box, '#e2e8f0', box.h * 1.25, 0.6)
        c.shake(8)
        c.audio()?.play('common')
      },
      undefined,
      open,
    )
    tl.to({}, { duration: 0.05 }, open + 0.36)
  },

  // Deux ondes, et une bombe de confettis
  UNCOMMON: (tl, c) => {
    const { fx, box } = c
    const open = 0.36
    ignite(tl, c, { open, colors: GREEN, power: 0.45, settle: 0.45 })
    sear(tl, c, open, '#dcfce7', 0.45, 0.9)
    tl.call(
      () => {
        fx.blast(box, GREEN, 0.38, 1.5)
        fx.shock(box, '#4ade80', box.h * 1.7, 0.75)
        fx.popper(box, box, PARTY, {
          count: 210,
          streamers: 14,
          aim: -Math.PI / 2,
          cone: Math.PI * 1.3,
          power: 6,
          duration: 3,
        })
        c.shake(12)
        c.audio()?.play('uncommon')
      },
      undefined,
      open,
    )
    tl.call(
      () => fx.shock(box, '#bbf7d0', box.h * 1.2, 0.8, 0.7),
      undefined,
      open + 0.13,
    )
    tl.to({}, { duration: 0.1 }, open + 0.6)
  },

  // Elle se décharge : éclairs dans toutes les directions, anneau de plasma
  RARE: (tl, c) => {
    const { fx, box } = c
    const open = 0.5
    const live = ignite(tl, c, { open, colors: BLUE, power: 0.65, settle: 0.5 })
    tl.call(
      () => {
        fx.crackle(live, '#60a5fa', open - 0.1)
        c.audio()?.play('static', (open - 0.14) / c.pace)
      },
      undefined,
      0.05,
    )
    const arcs = (count: number, reach: number, duration: number) =>
      fx.discharge(box, '#3b82f6', {
        count,
        reach: box.h * reach,
        width: box.w * 0.015,
        duration,
      })
    sear(tl, c, open, '#e0f2fe', 0.5, 0.95)
    tl.call(
      () => {
        fx.blast(box, BLUE, 0.52, 1.7)
        fx.shock(box, '#93c5fd', box.h * 2.2, 0.8)
        arcs(12, 2.1, 0.7)
        c.shake(18)
        c.audio()?.play('rare')
      },
      undefined,
      open,
    )
    // Une réplique, puis des arcs sur ses bords
    tl.call(
      () => {
        arcs(8, 1.4, 0.55)
        fx.crackle(box, '#60a5fa', 1.4)
        c.shake(8)
        c.audio()?.play('discharge')
      },
      undefined,
      open + 0.34,
    )
    tl.to({}, { duration: 0.3 }, open + 0.65)
  },

  // Un sceau s'éveille sur son dos, puis l'explosion le projette tout autour
  EPIC: (tl, c) => {
    const { fx, box } = c
    const open = 0.8
    const radius = Math.min(box.h * 0.98, window.innerWidth * 0.62)
    ignite(tl, c, { open, colors: VIOLET, power: 0.82, settle: 0.6 })
    tl.call(
      () => {
        fx.sigil(box, VIOLET, { open, duration: open + 2.6, radius })
        c.audio()?.play('sigil', (open - 0.09) / c.pace)
      },
      undefined,
      0,
    )
    sear(tl, c, open, '#f5d0fe', 0.6, 1)
    tl.call(
      () => {
        fx.flash(box, '#7e22ce', 0.7, 0.8)
        fx.blast(box, VIOLET, 0.74, 2.3)
        fx.shock(box, '#e9d5ff', box.h * 2.6, 0.8)
        fx.drift(box, VIOLET, 26, 2.8)
        c.shake(24)
        c.audio()?.play('epic')
      },
      undefined,
      open,
    )
    tl.call(
      () => {
        fx.shock(box, '#d946ef', box.h * 2, 1.1, 0.8)
        c.shake(9)
      },
      undefined,
      open + 0.2,
    )
    tl.to({}, { duration: 0.1 }, open + 0.85)
  },

  // Rubans d'or : ils montent en spirale autour d'elle. Elle s'élève et tourne
  // avec eux, lentement, dans une poussière qui reste suspendue.
  BRILLIANT: (tl, c) => {
    const { fx, box, card } = c
    tl.call(() => {
      fx.ribbons(box, DIAMOND, 0.95, 3.4)
      fx.swell(box, '#fbbf24', 0.95, 0.8)
      c.audio()?.play('ribbons', 0.8 / c.pace)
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
    sear(tl, c, open, '#fff7e0', 0.5, 0.9)
    tl.call(
      () => {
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
        c.audio()?.play('brilliant')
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

  // Supernova : un soleil s'allume sur son dos, tout s'éteint un instant, puis l'explosion
  // emplit l'écran, relancée deux fois, sous un halo de rayons d'or
  LEGENDARY: (tl, c) => {
    const { fx, box } = c
    const open = 1.1
    const still = 0.13
    const screen = Math.hypot(window.innerWidth, window.innerHeight)
    const live = ignite(tl, c, {
      open,
      still,
      swell: true,
      colors: GOLD,
      power: 1,
      settle: 0.75,
    })
    tl.call(
      () => {
        fx.sunrise(live, GOLD, open - still - 0.09)
        c.audio()?.play('sunrise', (open - still - 0.09) / c.pace)
      },
      undefined,
      0,
    )
    sear(tl, c, open, '#fff3c4', 0.85, 1)
    tl.call(
      () => {
        fx.flash(box, '#f59e0b', 1.1, 1)
        fx.blast(box, GOLD, 1, 3)
        fx.halo(box, box.h * 0.68, 4.2)
        fx.shock(box, '#fff3c4', screen * 0.62, 0.95)
        fx.belt(box, '#fbbf24', {
          radius: screen * 0.7,
          duration: 1.5,
          lean: 0.2,
          roll: -0.16,
        })
        fx.belt(box, '#f97316', {
          radius: screen * 0.42,
          duration: 1.4,
          lean: 0.3,
          roll: 0.5,
        })
        fx.rain(GOLD, 170, 4.6)
        c.shake(34)
        c.audio()?.play('legendary')
      },
      undefined,
      open,
    )
    for (const [i, late] of [0.3, 0.62].entries()) {
      tl.call(
        () => {
          fx.shock(box, '#f59e0b', box.h * (2.4 - i * 0.5), 1.1, 0.9)
          fx.spray(box, GOLD, {
            count: 170,
            speed: box.h * 8,
            size: 7,
            duration: 2.4,
          })
          c.shake(14 - i * 5)
          c.audio()?.play('aftershock', i)
        },
        undefined,
        open + late,
      )
    }
    tl.call(
      () => fx.sweep(box, ['#fcd34d', '#fffbeb', '#fcd34d'], 0.95, 0.8),
      undefined,
      open + 0.55,
    )
    tl.to({}, { duration: 0.3 }, open + 1)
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
        c.audio()?.play('beam', open / c.pace)
      },
      undefined,
      0,
    )
    tl.to(c.card.mover, { scale: '*=0.92', duration: 0.76, ease: 'sine.in' }, 0)
    tl.set(c.card.mover, { scale: '/=0.92' }, open)
    punch(tl, c, open, 1.12)
    sear(tl, c, open, '#ffffff', 0.6, 0.95)
    tl.call(
      () => {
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
        c.audio()?.play('holographic')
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
  if (cards.length > 1) {
    tl.call(() => capsuleAudio.play('deal', cards.length), undefined, 0)
  }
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
  cast: Omit<Cast, 'box' | 'spin' | 'pace'>,
  veil: HTMLElement,
  o: { alone: boolean; full: boolean; onNext: () => void },
): Timeline {
  const { card } = cast
  const tl = gsap.timeline()
  const rect = card.slot.getBoundingClientRect()
  const spotlight = !o.alone && o.full && EFFECT_RANK[key] >= SPOTLIGHT_RANK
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
    tl.to(veil, { opacity: 1, duration: 0.3, overwrite: 'auto' })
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
  const { pace, next } = o.full ? { pace: 1, next: undefined } : COMPACT[key]
  const act = gsap.timeline().timeScale(pace)
  ACTS[key](act, {
    ...cast,
    fx: cast.fx.paced(pace),
    pace,
    box,
    spin: { deg: 0 },
    // Une petite carte secoue moins l'écran
    shake: (amplitude) => cast.shake(amplitude * Math.min(1, width / 256)),
  })
  tl.add(act)
  tl.call(o.onNext, undefined, next)
  if (spotlight) {
    tl.to(veil, { opacity: 0, duration: 0.4, overwrite: 'auto' }, '<')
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

/** Distribue la pile puis retourne les cartes l'une après l'autre. */
export function playReveal(show: RevealShow): {
  hurry: () => void
  cancel: () => void
} {
  const { cards, effects, queue, fx, stage, veil, onFace, onDone } = show
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // La dernière de la file, donc la plus rare
  const best = queue.current[queue.current.length - 1]
  // Plusieurs cartes d'un lot se terminent pendant que la suivante commence
  const running = new Set<gsap.core.Animation>()
  let speed = 1
  const onStage = new Set<CardNodes>()

  const run = (animation: gsap.core.Animation, then?: () => void) => {
    running.add(animation)
    animation.timeScale(speed).eventCallback('onComplete', () => {
      running.delete(animation)
      then?.()
      if (running.size === 0) {
        onDone()
      }
    })
  }
  const wait = (seconds: number, then: () => void) =>
    run(gsap.to({}, { duration: seconds }), then)

  const turn = (idx: number) => {
    const card = cards[idx]
    if (reduced) {
      showFace(card)
      onFace(idx)
      wait(0.25, next)
      return
    }
    run(
      playCard(
        effects[idx],
        {
          card,
          fx,
          shake: (amplitude) => shakeElement(stage, amplitude),
          audio: () => (speed === 1 ? capsuleAudio : null),
          onFace: () => {
            if (speed > 1) {
              capsuleAudio.hush()
              capsuleAudio.play('flip')
            }
            onFace(idx)
          },
        },
        veil,
        { alone: cards.length === 1, full: idx === best, onNext: next },
      ),
    )
  }

  const next = () => {
    const idx = queue.current.shift()
    if (idx === undefined) {
      return
    }
    const card = cards[idx]
    if (idx === best) {
      for (const { mover } of onStage) {
        mover.style.zIndex = ''
      }
    }
    onStage.add(card)
    // Grand lot sur petit écran : la carte vient d'abord sous les yeux
    const rect = card.slot.getBoundingClientRect()
    if (rect.top >= 0 && rect.bottom <= window.innerHeight) {
      turn(idx)
      return
    }
    // La précédente a le temps d'être lue avant que l'écran ne bouge
    wait(reduced || running.size === 0 ? 0.01 : 0.4, () => {
      card.slot.scrollIntoView({
        block: 'center',
        behavior: reduced ? 'auto' : 'smooth',
      })
      wait(reduced ? 0.01 : 0.45, () => turn(idx))
    })
  }

  if (reduced) {
    wait(0.4, next)
  } else {
    run(dealCards(cards), next)
  }
  return {
    hurry: () => {
      speed = HURRY
      for (const animation of running) {
        animation.timeScale(speed)
      }
      fx.hurry(speed)
    },
    cancel: () => {
      for (const animation of running) {
        animation.kill()
      }
      running.clear()
    },
  }
}
