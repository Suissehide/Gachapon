import gsap from 'gsap'

import { capsuleAudio } from './capsuleAudio'
import {
  type CapsuleAnim,
  type CapsuleKind,
  type CapsuleTuning,
  createCapsuleAnim,
  REST_Y,
  type TeaseTier,
  tierConfig,
} from './capsuleConfig'
import type { SoundName } from './sounds'

// Chorégraphie de la capsule : arrivée propre à chaque type → trois sauts
// impatients → charge en lévitation → aspiration → déverrouillage → ouverture
// → les cartes sortent et foncent vers la caméra. Tout passe par `anim`, lu
// image par image dans la scène.

// Les arrivées sont écrites à leur rythme naturel, puis jouées un peu plus vite
const INTRO_PACE = 1.15

type Timeline = gsap.core.Timeline

// Contact au sol : tassement à peine marqué, onde, secousse et bruit.
// `hop` : rang du saut, son bruit monte avec lui.
// `intoHop` : le tassement ne se relâche pas ici, le premier saut le reprend
// tel quel comme élan.
function land(
  anim: CapsuleAnim,
  power: number,
  reduced: boolean,
  intoHop = false,
  hop?: number,
) {
  anim.landings++
  anim.landPower = power
  if (hop === undefined) {
    capsuleAudio.play('land', power)
  } else {
    capsuleAudio.play('hop', hop)
  }
  gsap.fromTo(
    anim,
    { landRing: 0 },
    { landRing: 1, duration: 0.65, ease: 'power2.out', overwrite: 'auto' },
  )
  const squash = 0.55 + power * 0.45
  if (intoHop) {
    gsap.set(anim, { squash, overwrite: 'auto' })
  } else {
    gsap.fromTo(
      anim,
      { squash },
      { squash: 0, duration: 0.32, ease: 'power2.out', overwrite: 'auto' },
    )
  }
  if (!reduced && power > 0.4) {
    gsap.fromTo(
      anim,
      { camShake: power * 0.8 },
      { camShake: 0, duration: 0.35, ease: 'power2.out', overwrite: 'auto' },
    )
  }
}

// Chaque arrivée pose l'étiquette HOPS à l'instant où les sauts prennent la
// suite : sa dernière retombée sert d'élan au premier, et ce qui traîne encore
// (lueur, débris en orbite) finit de jouer par-dessus.
const HOPS = 'hops'

// Classique : elle tombe de la machine en tournant et rebondit deux fois.
function arriveClassic(tl: Timeline, anim: CapsuleAnim, reduced: boolean) {
  tl.set(anim, { pop: 1, y: 4.4, spin: -Math.PI * 3, tilt: 0.5, squash: -0.6 })
  tl.call(() => capsuleAudio.play('fall'))
  tl.to(anim, { y: REST_Y, duration: 0.38, ease: 'power2.in' })
  tl.to(anim, { spin: 0, tilt: 0, duration: 0.9, ease: 'power2.out' }, '<')
  tl.call(() => land(anim, 0.9, reduced))
  tl.to(anim, { y: REST_Y + 0.75, duration: 0.2, ease: 'power2.out' })
  tl.to(anim, { y: REST_Y, duration: 0.18, ease: 'power2.in' })
  tl.call(() => land(anim, 0.45, reduced, true))
  tl.addLabel(HOPS)
}

// Feu : une braise qui plonge et s'écrase dans une gerbe d'étincelles.
function arriveFire(tl: Timeline, anim: CapsuleAnim, reduced: boolean) {
  tl.call(() => capsuleAudio.play('fire'))
  tl.set(anim, {
    pop: 1,
    y: 5,
    spin: -Math.PI * 4,
    squash: -1,
    charge: 0.35,
    orbit: 0.6,
  })
  tl.to(anim, { y: REST_Y, spin: 0, duration: 0.42, ease: 'power3.in' })
  tl.call(() => land(anim, 1.2, reduced, true))
  tl.addLabel(HOPS)
  tl.to(anim, { charge: 0, orbit: 0.35, duration: 0.45 })
}

// Eau : elle jaillit du sol comme d'une source, flotte un instant, retombe.
function arriveWater(tl: Timeline, anim: CapsuleAnim, reduced: boolean) {
  tl.set(anim, { pop: 0, y: REST_Y - 0.9, orbit: 0 })
  tl.call(() => {
    capsuleAudio.play('water')
    land(anim, 0.9, reduced)
  })
  tl.to(anim, { pop: 1, duration: 0.3, ease: 'back.out(1.6)' })
  tl.to(
    anim,
    { y: 0.45, spin: Math.PI * 2, duration: 0.48, ease: 'power3.out' },
    '<',
  )
  tl.set(anim, { spin: 0 })
  tl.to(anim, { tilt: 0.18, duration: 0.14, yoyo: true, repeat: 1 }, '-=0.12')
  tl.to(anim, { y: REST_Y, duration: 0.24, ease: 'power2.in' }, '<0.04')
  tl.call(() => land(anim, 0.6, reduced, true))
  tl.addLabel(HOPS)
  tl.to(anim, { orbit: 0.35, duration: 0.2 })
}

// Nature : elle pousse en vrille au milieu d'un tourbillon de feuilles.
function arriveNature(tl: Timeline, anim: CapsuleAnim, reduced: boolean) {
  tl.call(() => capsuleAudio.play('nature'))
  tl.set(anim, { pop: 0, y: REST_Y - 0.2, spin: -Math.PI * 3, orbit: 0 })
  tl.to(anim, { orbit: 1, duration: 0.35, ease: 'power2.out' })
  tl.to(anim, { pop: 1, duration: 0.75, ease: 'elastic.out(1, 0.55)' }, '<0.15')
  tl.to(anim, { spin: 0, y: REST_Y, duration: 0.55, ease: 'power3.out' }, '<')
  tl.addLabel(HOPS, '>-0.08')
  tl.call(() => land(anim, 0.35, reduced, true), undefined, HOPS)
  tl.to(anim, { orbit: 0.45, duration: 0.2 }, HOPS)
}

// Terre : un bloc qui tombe d'un coup, sans rebond, et fait trembler l'image.
function arriveEarth(tl: Timeline, anim: CapsuleAnim, reduced: boolean) {
  tl.set(anim, { pop: 1, y: 5.4, tilt: 0.12, orbit: 0 })
  tl.to(anim, { y: REST_Y, tilt: 0, duration: 0.34, ease: 'power3.in' })
  tl.call(() => {
    capsuleAudio.play('earth')
    land(anim, 1.6, reduced, true)
    // Un poids pareil ne s'écrase pas : il se tasse à peine
    anim.squash = 0.25
  })
  tl.addLabel(HOPS)
  tl.to(anim, { orbit: 0.35, duration: 0.5 })
}

// Durée des arrivées célestes, avant INTRO_PACE
const ECLIPSE_DURATION = 2
const WEAVE_DURATION = 2.2

// Astrale : une éclipse. La capsule naît dans le disque noir de la lune au
// moment où la couronne s'embrase.
function arriveAstral(tl: Timeline, anim: CapsuleAnim) {
  tl.call(() => capsuleAudio.play('eclipse', ECLIPSE_DURATION / INTRO_PACE))
  tl.to(anim, { sky: 1, duration: ECLIPSE_DURATION, ease: 'sine.inOut' })
  tl.call(() => capsuleAudio.play('totality'))
  addSkyBirth(tl, anim)
}

// Constellation : les étoiles tissent un globe, la capsule apparaît dedans.
function arriveComet(tl: Timeline, anim: CapsuleAnim) {
  tl.call(() => capsuleAudio.play('constellation', WEAVE_DURATION / INTRO_PACE))
  tl.to(anim, { sky: 1, duration: WEAVE_DURATION, ease: 'none' })
  tl.call(() => capsuleAudio.play('constellationFlash'))
  addSkyBirth(tl, anim)
}

// La capsule grandit au centre de l'événement et y reste suspendue.
function addSkyBirth(tl: Timeline, anim: CapsuleAnim) {
  tl.set(anim, { y: 0, spin: -Math.PI * 1.5, skyFlash: 1 })
  tl.to(anim, { skyFlash: 0, duration: 1.1, ease: 'power2.out' })
  tl.to(anim, { pop: 1, duration: 0.55, ease: 'back.out(1.3)' }, '<')
  tl.to(anim, { spin: 0, orbit: 0.4, duration: 1, ease: 'power3.out' }, '<')
  tl.addLabel(HOPS, '<0.55')
}

const ARRIVALS: Record<
  CapsuleKind,
  (tl: Timeline, anim: CapsuleAnim, reduced: boolean) => void
> = {
  classic: arriveClassic,
  fire: arriveFire,
  water: arriveWater,
  nature: arriveNature,
  earth: arriveEarth,
  astral: arriveAstral,
  comet: arriveComet,
}

// La matière de la capsule s'entend sous l'ouverture commune
const OPENING_SOUND: Partial<Record<CapsuleKind, SoundName>> = {
  fire: 'fire',
  water: 'water',
  nature: 'nature',
  earth: 'earth',
  astral: 'constellationFlash',
  comet: 'constellationFlash',
}

// Trois sauts de plus en plus hauts : la capsule veut s'ouvrir, un peu plus
// de lumière fuit du joint à chaque retombée. Les capsules célestes, encore
// en l'air, descendent se poser au premier.
function hops(anim: CapsuleAnim, reduced: boolean) {
  const tl = gsap.timeline()
  for (let i = 0; i < 3; i++) {
    const side = i % 2 === 0 ? 1 : -1
    const height = 0.22 + i * 0.2
    tl.to(anim, {
      squash: 0.45,
      duration: 0.08,
      ease: 'power2.out',
      overwrite: 'auto',
    })
    tl.to(anim, {
      y: `+=${height}`,
      tilt: side * (0.2 + i * 0.09),
      squash: -0.45,
      duration: 0.13 + i * 0.015,
      ease: 'power2.out',
    })
    tl.to(anim, {
      y: REST_Y,
      tilt: 0,
      duration: 0.13 + i * 0.015,
      ease: 'power2.in',
    })
    tl.call(() => {
      land(anim, 0.3 + i * 0.22, reduced, false, i)
      gsap
        .timeline()
        .to(anim, { leak: 0.4 + i * 0.3, duration: 0.05 })
        .to(anim, { leak: 0.06 + i * 0.07, duration: 0.3 })
    })
    tl.to({}, { duration: 0.07 })
  }
  return tl
}

export type SequenceContext = {
  kind: CapsuleKind
  reduced: boolean
  tuning: () => CapsuleTuning
  tier: () => TeaseTier | null
  onBurst: () => void
}

export type CapsuleSequence = {
  /** Le palier vient de tomber : rallonge une charge déjà lancée. */
  stretchCharge: (tier: TeaseTier) => void
  kill: () => void
}

export function playCapsuleSequence(
  anim: CapsuleAnim,
  ctx: SequenceContext,
): CapsuleSequence {
  const { kind, reduced } = ctx
  const pace = reduced ? 1.4 : 1
  let charge: gsap.core.Tween | null = null
  let hold: gsap.core.Tween | null = null
  let ending: Timeline | null = null

  const chargeTime = (tier: TeaseTier | null) =>
    (tierConfig(tier).chargeDuration * (reduced ? 0.6 : 1)) /
    ctx.tuning().chargeSpeed

  const open = () => {
    // Palier encore inconnu : la capsule reste chargée et vibre jusqu'à la
    // réponse.
    if (ctx.tier() === null) {
      hold = gsap.delayedCall(0.1, open)
      return
    }
    const tier = ctx.tier() ?? 0
    const cfg = tierConfig(tier)
    capsuleAudio.stopCharge()
    capsuleAudio.play('inhale')

    const tl = gsap.timeline()
    ending = tl
    tl.to(anim, { inhale: 1, duration: cfg.inhaleDuration, ease: 'power3.in' })

    // Déverrouillage : silence, le couvercle se décolle, la lumière déborde
    tl.call(() => capsuleAudio.play('latch'))
    tl.to(anim, {
      crack: 1,
      leak: 1,
      duration: cfg.crackDuration,
      ease: 'power2.out',
    })
    tl.to(anim, { inhale: 0, duration: cfg.crackDuration * 0.7 }, '<')

    tl.addLabel('open')
    tl.call(() => {
      capsuleAudio.play('burst', tier)
      const own = OPENING_SOUND[kind]
      if (own) {
        capsuleAudio.play(own, 1.3)
      }
    })
    tl.to(anim, { split: 1, duration: 1.05, ease: 'power2.out' }, 'open')
    tl.to(anim, { leak: 0, duration: 0.5 }, 'open')
    if (!reduced) {
      tl.fromTo(
        anim,
        { camShake: 1 },
        { camShake: 0, duration: 0.6, ease: 'power2.out' },
        'open',
      )
      tl.to(anim, { camZ: '+=1.1', duration: 0.3, ease: 'power2.out' }, 'open')
    }
    tl.to(anim, { rise: 1, duration: 0.5, ease: 'back.out(1.3)' }, 'open+=0.06')
    tl.to(anim, { fan: 1, duration: 0.3, ease: 'power2.out' }, 'open+=0.24')
    tl.to(anim, { rush: 1, duration: 0.42, ease: 'power2.inOut' }, 'open+=0.36')
    // La carte de la révélation se pose par-dessus celle-ci, une fois arrêtée
    tl.call(ctx.onBurst, undefined, 'open+=0.52')
    tl.timeScale(pace)
  }

  const startCharge = () => {
    capsuleAudio.startCharge()
    const duration = chargeTime(ctx.tier())
    charge = gsap.fromTo(
      anim,
      { charge: 0 },
      { charge: 1, duration, ease: 'power2.in', onComplete: open },
    )
    gsap.to(anim, {
      y: 0,
      orbit: 1,
      camZ: 7 - 1.4 * ctx.tuning().dolly,
      duration,
      ease: 'sine.inOut',
    })
  }

  const intro = gsap.timeline()
  intro.set(anim, createCapsuleAnim())
  // Laisse le fond noir s'installer : l'arrivée ne se joue pas sous le fondu
  intro.to({}, { duration: 0.25 })
  if (reduced) {
    // Ni chute ni secousse : la capsule apparaît posée.
    intro.to(anim, { pop: 1, duration: 0.4, ease: 'power2.out' })
    intro.addLabel(HOPS)
  } else {
    ARRIVALS[kind](intro, anim, reduced)
  }
  intro.add(hops(anim, reduced), HOPS)
  intro.call(startCharge)
  intro.timeScale(pace * INTRO_PACE)

  return {
    stretchCharge(tier) {
      const wanted = chargeTime(tier)
      if (charge?.isActive() && wanted > charge.duration()) {
        charge.duration(wanted)
      }
    },
    kill() {
      intro.kill()
      ending?.kill()
      hold?.kill()
      gsap.killTweensOf(anim)
      capsuleAudio.stopAll()
    },
  }
}
