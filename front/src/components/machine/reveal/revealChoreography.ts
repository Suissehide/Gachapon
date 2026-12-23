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

// La carte s'élève ou redescend de `by`. Renvoie le cadre qui la suit : la
// lumière posée sur la face monte avec elle.
function hover(
  tl: Timeline,
  c: Cast,
  by: number,
  up: { at: number; duration: number },
  down: { at: number; duration: number },
): Box {
  const face = { ...c.box }
  for (const [sign, { at, duration }] of [
    ['-=', up],
    ['+=', down],
  ] as const) {
    const move = { y: `${sign}${by}`, duration, ease: 'sine.inOut' }
    tl.to(c.card.mover, move, at)
    tl.to(face, move, at)
  }
  return face
}

// Largeur apparente de la carte pendant qu'elle s'ouvre
const facing = (c: Cast) => () =>
  Math.abs(Math.cos((c.spin.deg * Math.PI) / 180))

const STONE = ['#e2e8f0', '#cbd5e1', '#94a3b8']
const PARTY = ['#22c55e', '#86efac', '#a3e635', '#facc15', '#f0fdf4', '#14b8a6']
const STORM = ['#60a5fa', '#bae6fd', '#e0f2fe']
const ARCANE = ['#a855f7', '#e879f9', '#c4b5fd']
const GOLD = ['#f59e0b', '#fcd34d', '#fff3c4']
const FIRE = ['#ea580c', '#fbbf24', '#fde68a']
const DIAMOND = ['#fff7e0', '#fde68a', '#fbbf24', '#ffffff', '#bfdbfe']

// Chaque rareté a sa matière, son geste et son endroit de l'écran : le sol, le
// papier, la foudre, les runes, le ciel. Aucune ne reprend l'idée d'une autre.
const ACTS: Record<EffectKey, (tl: Timeline, cast: Cast) => void> = {
  // Onde de choc : la carte saute, se retourne en l'air et s'écrase au sol
  COMMON: (tl, c) => {
    const { fx, box } = c
    const { mover } = c.card
    const lift = box.h * 0.17
    const land = 0.38
    flip(tl, c, { at: 0, turns: 1, windup: 0.18, hold: 0, settle: 0.2 })
    tl.to(
      mover,
      { y: `-=${lift}`, scale: '*=1.12', duration: 0.24, ease: 'power2.out' },
      0,
    )
    tl.to(
      mover,
      { y: `+=${lift}`, scale: '/=1.12', duration: 0.12, ease: 'power3.in' },
      land - 0.12,
    )
    tl.call(
      () => {
        fx.slam(box, STONE, 1.5)
        fx.ripple(box, '#f1f5f9', box.w * 1.9, 0.75)
        fx.ripple(box, '#94a3b8', box.w * 1.3, 1.1, 0.8)
        c.shake(7)
        c.audio()?.clack()
      },
      undefined,
      land,
    )
    tl.to({}, { duration: 0.22 }, land)
  },

  // Confettis : deux canons la saluent, elle fait une pirouette au milieu
  UNCOMMON: (tl, c) => {
    const { fx, box } = c
    const { mover } = c.card
    const lift = box.h * 0.14
    const cannon = (side: number) =>
      fx.popper(
        box,
        { x: box.x + side * box.w * 1.05, y: box.y + box.h * 0.62 },
        PARTY,
        {
          count: 95,
          streamers: 7,
          aim: -Math.PI / 2 - side * 0.32,
          cone: 0.5,
          power: 4.4,
          duration: 3,
        },
      )
    tl.call(() => cannon(-1), undefined, 0)
    tl.call(() => cannon(1), undefined, 0.1)
    const open = flip(tl, c, {
      at: 0,
      turns: 3,
      windup: 0.36,
      hold: 0,
      settle: 0.4,
    })
    tl.to(mover, { y: `-=${lift}`, duration: 0.36, ease: 'power2.out' }, 0)
    tl.to(mover, { rotation: -9, duration: 0.36, ease: 'power1.out' }, 0)
    tl.to(mover, { y: `+=${lift}`, duration: 0.5, ease: 'bounce.out' }, open)
    tl.to(mover, { rotation: 0, duration: 0.7, ease: 'elastic.out' }, open)
    tl.call(
      () => {
        // Le bouquet part de derrière la carte
        fx.popper(box, { x: box.x, y: box.y }, PARTY, {
          count: 110,
          streamers: 8,
          aim: -Math.PI / 2,
          cone: 1.5,
          power: 4.2,
          duration: 3.2,
        })
        c.audio()?.sting(1)
      },
      undefined,
      open,
    )
    tl.to({}, { duration: 0.1 }, open + 0.6)
  },

  // Éclairs : la foudre la cherche deux fois, la troisième la retourne
  RARE: (tl, c) => {
    const { fx, box } = c
    const { mover } = c.card
    const top = box.y - box.h / 2
    const jolt = (at: number, by: number) =>
      tl.to(
        mover,
        { x: `+=${by}`, duration: 0.035, yoyo: true, repeat: 3, ease: 'none' },
        at,
      )
    const strike = (side: number, width: number, duration: number) => {
      const to = { x: box.x + side * box.w * 0.46, y: top + box.h * 0.02 }
      fx.bolt({ x: to.x + side * box.w * 0.9, y: -20 }, to, '#3b82f6', {
        width,
        duration,
      })
      fx.sparks(to, STORM, {
        count: 34,
        aim: -Math.PI / 2 + side * 0.5,
        cone: 0.9,
        speed: box.h * 1.7,
        gravity: box.h * 4.5,
        duration: 0.9,
        size: 4,
      })
    }
    tl.call(() => {
      strike(-1, 3.2, 0.34)
      c.audio()?.clack()
    })
    jolt(0.04, 7)
    tl.call(() => strike(1, 3.6, 0.36), undefined, 0.2)
    jolt(0.24, -9)
    const open = flip(tl, c, {
      at: 0.42,
      turns: 1,
      windup: 0.09,
      hold: 0,
      settle: 0.26,
    })
    punch(tl, c, open, 1.14)
    tl.call(
      () => {
        const to = { x: box.x, y: top }
        // Du ciel, et des deux bords de l'écran
        for (const [from, hit, width] of [
          [{ x: box.x + box.w * 0.4, y: -20 }, to, 7.5],
          [
            { x: -20, y: box.y - box.h * 0.6 },
            { x: box.x - box.w / 2, y: box.y - box.h * 0.12 },
            5,
          ],
          [
            { x: window.innerWidth + 20, y: box.y + box.h * 0.1 },
            { x: box.x + box.w / 2, y: box.y + box.h * 0.2 },
            5,
          ],
        ] as const) {
          fx.bolt(from, hit, '#3b82f6', { width, duration: 0.7 })
        }
        fx.flash(box, '#1d4ed8', 0.6, 0.5)
        fx.exposure(box, '#e0f2fe', 0.45, 0.95, facing(c))
        fx.sparks(to, STORM, {
          count: 170,
          aim: -Math.PI / 2,
          cone: 1.5,
          speed: box.h * 2.6,
          gravity: box.h * 4.2,
          duration: 1.5,
          size: 5,
          spread: box.w,
        })
        c.shake(13)
        c.audio()?.impact()
        c.audio()?.sting(2)
      },
      undefined,
      open,
    )
    // La carte reste chargée, une fois à plat
    tl.call(() => fx.crackle(box, '#60a5fa', 1.5), undefined, open + 0.2)
    tl.to({}, { duration: 0.3 }, open + 0.65)
  },

  // Runes : un cercle magique se trace, s'aligne, puis libère ses signes
  EPIC: (tl, c) => {
    const { fx, box } = c
    const open = 0.92
    const face = hover(
      tl,
      c,
      box.h * 0.05,
      { at: 0, duration: 0.8 },
      { at: open + 0.3, duration: 0.5 },
    )
    const radius = Math.min(box.h * 0.8, window.innerWidth * 0.52)
    tl.call(
      () => {
        fx.sigil(box, ARCANE, { open, duration: 3, radius })
        c.audio()?.inhale()
      },
      undefined,
      0,
    )
    flip(tl, c, { at: 0.36, turns: 2, windup: 0.48, hold: 0.08, settle: 0.8 })
    tl.call(
      () => {
        fx.exposure(face, '#f0abfc', 0.8, 0.95, facing(c))
        fx.drift(box, ARCANE, 34, 2.8)
        c.shake(9)
        c.audio()?.impact()
        c.audio()?.sting(3)
      },
      undefined,
      open,
    )
    tl.to({}, { duration: 0.1 }, open + 0.8)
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

  // Le ciel s'ouvre : un pilier de lumière la soulève, explose, et laisse
  // derrière elle un soleil d'or
  LEGENDARY: (tl, c) => {
    const { fx, box } = c
    const open = 1.12
    const face = hover(
      tl,
      c,
      box.h * 0.07,
      { at: 0.24, duration: 0.8 },
      { at: open + 0.55, duration: 0.7 },
    )
    tl.call(
      () => {
        fx.pillar(box, GOLD, {
          open,
          duration: open + 1,
          width: box.w * 1.7,
          motes: 130,
        })
        c.audio()?.eclipse(0.9)
      },
      undefined,
      0,
    )
    flip(tl, c, { at: 0.2, turns: 4, windup: 0.8, hold: 0.12, settle: 0.8 })
    punch(tl, c, open, 1.2)
    tl.call(
      () => {
        fx.flash(box, '#f59e0b', 1, 0.95)
        fx.exposure(face, '#fff3c4', 0.9, 1, facing(c))
        fx.halo(box, box.h * 0.68, 4.2)
        // La gerbe monte plus haut que l'écran et retombe en pluie d'or
        fx.sparks({ x: box.x, y: box.y + box.h * 0.5 }, GOLD, {
          count: 330,
          aim: -Math.PI / 2,
          cone: 1.05,
          speed: box.h * 4.2,
          gravity: box.h * 3.1,
          duration: 2.6,
          size: 7,
          spread: box.w * 1.4,
        })
        fx.rain(GOLD, 150, 4.6)
        c.shake(20)
        c.audio()?.impact()
        c.audio()?.sting(5)
      },
      undefined,
      open,
    )
    // D'autres piliers tombent, de plus en plus loin
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? 1 : -1
      const x = box.x + side * box.w * (1.75 + Math.floor(i / 2) * 1.2)
      tl.call(
        () => {
          const far = { ...box, x }
          fx.pillar(far, GOLD, {
            open: 0.3,
            duration: 1.5,
            width: box.w * 0.55,
            motes: 26,
          })
        },
        undefined,
        open + 0.28 + i * 0.13,
      )
    }
    tl.call(
      () => fx.sweep(face, ['#fcd34d', '#fffbeb', '#fcd34d'], 0.95, 0.8),
      undefined,
      open + 0.45,
    )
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

const LEAF = ['#16a34a', '#4ade80', '#d9f99d']
const FROST = ['#7dd3fc', '#bae6fd', '#38bdf8']
const VOID = ['#7e22ce', '#d946ef', '#4c1d95']

// Série B : une autre idée pour chacune des cinq raretés
const ACTS_B: Partial<typeof ACTS> = {
  // La carte claque, et sa silhouette se propage autour d'elle
  COMMON: (tl, c) => {
    const { fx, box } = c
    const open = flip(tl, c, {
      at: 0,
      turns: 1,
      windup: 0.17,
      hold: 0,
      settle: 0.3,
    })
    punch(tl, c, open, 1.1)
    tl.call(
      () => {
        fx.echo(box, STONE, 1.05)
        c.audio()?.clack()
      },
      undefined,
      open,
    )
    tl.to({}, { duration: 0.1 }, open + 0.33)
  },

  // Une fleur s'épanouit derrière elle
  UNCOMMON: (tl, c) => {
    const { fx, box } = c
    tl.call(() => {
      fx.bloom(box, LEAF, 3)
      c.audio()?.sting(1)
    })
    tl.to(
      c.card.mover,
      { scale: '*=0.9', duration: 0.34, ease: 'sine.inOut' },
      0,
    )
    const open = flip(tl, c, {
      at: 0,
      turns: 1,
      windup: 0.36,
      hold: 0,
      settle: 0.55,
    })
    tl.to(
      c.card.mover,
      { scale: '/=0.9', duration: 0.6, ease: 'back.out(1.6)' },
      open,
    )
    tl.to({}, { duration: 0.1 }, open + 0.6)
  },

  // Prise dans la glace, elle la brise en se retournant
  RARE: (tl, c) => {
    const { fx, box } = c
    const open = 0.51
    tl.call(() => {
      fx.freeze(box, FROST, { open, duration: 2.4 })
      c.audio()?.inhale()
    })
    // Elle force sur la gangue
    tl.to(
      c.card.mover,
      { rotation: 2, duration: 0.03, yoyo: true, repeat: 5, ease: 'none' },
      0.26,
    )
    flip(tl, c, { at: 0.41, turns: 1, windup: 0.1, hold: 0, settle: 0.45 })
    punch(tl, c, open, 1.13)
    tl.call(
      () => {
        fx.exposure(box, '#e0f2fe', 0.5, 0.9, facing(c))
        fx.flash(box, '#0ea5e9', 0.6, 0.35)
        c.shake(10)
        c.audio()?.impact()
        c.audio()?.sting(2)
      },
      undefined,
      open,
    )
    tl.to({}, { duration: 0.3 }, open + 0.65)
  },

  // Tout s'effondre dans la carte, noir, puis la fumée jaillit
  EPIC: (tl, c) => {
    const { fx, box } = c
    const open = 0.92
    tl.call(() => {
      fx.abyss(box, VOID, { open, duration: 3.7 })
      c.audio()?.inhale()
    })
    tl.to(
      c.card.mover,
      { scale: '*=0.62', duration: 0.78, ease: 'power3.in' },
      0,
    )
    flip(tl, c, { at: 0, turns: 5, windup: 0.78, hold: 0.14, settle: 0.65 })
    tl.set(c.card.mover, { scale: '/=0.62' }, open)
    punch(tl, c, open, 1.22)
    tl.call(
      () => {
        fx.exposure(box, '#f5d0fe', 0.7, 1, facing(c))
        fx.flash(box, '#a21caf', 0.8, 0.7)
        c.shake(16)
        c.audio()?.impact()
        c.audio()?.sting(3)
      },
      undefined,
      open,
    )
    tl.to({}, { duration: 0.1 }, open + 0.8)
  },

  // Elle prend feu, et des ailes de phénix s'ouvrent dans son dos
  LEGENDARY: (tl, c) => {
    const { fx, box } = c
    const open = 1.12
    const face = hover(
      tl,
      c,
      box.h * 0.06,
      { at: 0, duration: 0.9 },
      { at: open + 0.55, duration: 0.7 },
    )
    tl.call(
      () => {
        fx.swell(box, '#ea580c', open, 1)
        fx.sparks({ x: box.x, y: box.y + box.h * 0.5 }, FIRE, {
          count: 110,
          aim: -Math.PI / 2,
          cone: 0.35,
          speed: box.h * 1.1,
          gravity: -box.h * 0.9,
          duration: 1.3,
          size: 6,
          spread: box.w * 1.1,
        })
        c.audio()?.eclipse(0.9)
      },
      undefined,
      0,
    )
    flip(tl, c, { at: 0.1, turns: 4, windup: 0.9, hold: 0.12, settle: 0.8 })
    punch(tl, c, open, 1.2)
    tl.call(
      () => {
        fx.exposure(face, '#ffedd5', 0.9, 1, facing(c))
        fx.flash(box, '#ea580c', 1.1, 0.95)
        fx.wings(box, 4.4)
        c.shake(20)
        c.audio()?.impact()
        c.audio()?.sting(5)
      },
      undefined,
      open,
    )
    tl.call(
      () => fx.sweep(face, ['#fb923c', '#fff7ed', '#fb923c'], 0.95, 0.7),
      undefined,
      open + 0.45,
    )
  },
}

/** Série de révélations jouée : A partout, B seulement à l'essai */
export type RevealTake = 'A' | 'B'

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
  take: RevealTake,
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
  const play = (take === 'B' && ACTS_B[key]) || ACTS[key]
  play(act, { ...cast, box, spin: { deg: 0 } })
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
  take?: RevealTake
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
      show.take ?? 'A',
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
