import gsap from 'gsap'

import { FORM_DURATION, STAR_COUNT } from './Constellation'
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

// Chorégraphie de la capsule : arrivée propre à chaque type → trois sauts
// impatients → charge en lévitation → aspiration → déverrouillage → ouverture
// → les cartes sortent et foncent vers la caméra. Tout passe par `anim`, lu
// image par image dans la scène.

// Les arrivées sont écrites à leur rythme naturel, puis jouées un peu plus vite
const INTRO_PACE = 1.15

type Timeline = gsap.core.Timeline

// Contact au sol : tassement élastique, onde, secousse et bruit.
function land(anim: CapsuleAnim, power: number, reduced: boolean) {
  anim.landings++
  anim.landPower = power
  capsuleAudio.clack()
  gsap.fromTo(
    anim,
    { landRing: 0 },
    { landRing: 1, duration: 0.65, ease: 'power2.out', overwrite: 'auto' },
  )
  gsap.fromTo(
    anim,
    { squash: 0.55 + power * 0.45 },
    {
      squash: 0,
      duration: 0.5,
      ease: 'elastic.out(1.1, 0.4)',
      overwrite: 'auto',
    },
  )
  if (!reduced && power > 0.4) {
    gsap.fromTo(
      anim,
      { camShake: power * 0.8 },
      { camShake: 0, duration: 0.35, ease: 'power2.out', overwrite: 'auto' },
    )
  }
}

// Classique : elle tombe de la machine en tournant et rebondit deux fois.
function arriveClassic(tl: Timeline, anim: CapsuleAnim, reduced: boolean) {
  tl.set(anim, { pop: 1, y: 4.4, spin: -Math.PI * 3, tilt: 0.5, squash: -0.6 })
  tl.to(anim, { y: REST_Y, duration: 0.38, ease: 'power2.in' })
  tl.to(anim, { spin: 0, tilt: 0, duration: 0.9, ease: 'power2.out' }, '<')
  tl.call(() => land(anim, 0.9, reduced))
  tl.to(anim, { y: REST_Y + 0.75, duration: 0.2, ease: 'power2.out' })
  tl.to(anim, { y: REST_Y, duration: 0.18, ease: 'power2.in' })
  tl.call(() => land(anim, 0.45, reduced))
  tl.to({}, { duration: 0.18 })
}

// Feu : une braise qui plonge et s'écrase dans une gerbe d'étincelles.
function arriveFire(tl: Timeline, anim: CapsuleAnim, reduced: boolean) {
  tl.call(() => capsuleAudio.kindArrival('fire'))
  tl.set(anim, {
    pop: 1,
    y: 5,
    spin: -Math.PI * 4,
    squash: -1,
    charge: 0.35,
    orbit: 0.6,
  })
  tl.to(anim, { y: REST_Y, spin: 0, duration: 0.42, ease: 'power3.in' })
  tl.call(() => land(anim, 1.2, reduced))
  tl.to(anim, { charge: 0, orbit: 0.35, duration: 0.45 })
}

// Eau : elle jaillit du sol comme d'une source, flotte un instant, retombe.
function arriveWater(tl: Timeline, anim: CapsuleAnim, reduced: boolean) {
  tl.set(anim, { pop: 0, y: REST_Y - 0.9, orbit: 0 })
  tl.call(() => {
    capsuleAudio.kindArrival('water')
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
  tl.call(() => land(anim, 0.6, reduced))
  tl.to(anim, { orbit: 0.35, duration: 0.2 })
}

// Nature : elle pousse en vrille au milieu d'un tourbillon de feuilles.
function arriveNature(tl: Timeline, anim: CapsuleAnim, reduced: boolean) {
  tl.call(() => capsuleAudio.kindArrival('nature'))
  tl.set(anim, { pop: 0, y: REST_Y - 0.2, spin: -Math.PI * 3, orbit: 0 })
  tl.to(anim, { orbit: 1, duration: 0.35, ease: 'power2.out' })
  tl.to(anim, { pop: 1, duration: 0.75, ease: 'elastic.out(1, 0.55)' }, '<0.15')
  tl.to(anim, { spin: 0, y: REST_Y, duration: 0.7, ease: 'power3.out' }, '<')
  tl.call(() => land(anim, 0.35, reduced))
  tl.to(anim, { orbit: 0.45, duration: 0.2 }, '<')
}

// Terre : un bloc qui tombe d'un coup, sans rebond, et fait trembler l'image.
function arriveEarth(tl: Timeline, anim: CapsuleAnim, reduced: boolean) {
  tl.set(anim, { pop: 1, y: 5.4, tilt: 0.12, orbit: 0 })
  tl.to(anim, { y: REST_Y, duration: 0.34, ease: 'power3.in' })
  tl.call(() => {
    capsuleAudio.kindArrival('earth')
    land(anim, 1.6, reduced)
    // Un poids pareil ne rebondit pas : il se tasse à peine
    gsap.fromTo(
      anim,
      { squash: 0.45 },
      { squash: 0, duration: 0.3, ease: 'power2.out', overwrite: 'auto' },
    )
  })
  tl.set(anim, { tilt: 0 })
  tl.to(anim, { orbit: 0.35, duration: 0.5 })
}

// Astrale : l'étoile filante tombe du ciel, la caméra tremble de plus en
// plus. À l'arrivée l'image se fige un instant (hitstop) sur l'étoile
// d'impact, puis flash blanc, onde de choc et gerbe. La capsule est déjà là,
// pleine taille, quand le flash retombe.
function arriveAstral(tl: Timeline, anim: CapsuleAnim) {
  tl.set(anim, { fall: 1, y: 0 })
  tl.call(() => capsuleAudio.meteor())
  tl.to(anim, { fall: 0, duration: 1.15, ease: 'power2.in' })
  tl.to(anim, { camShake: 0.5, duration: 1.15, ease: 'power3.in' }, '<')
  tl.set(anim, { hitstop: 1, camShake: 0 })
  tl.call(() => capsuleAudio.impact())
  tl.to({}, { duration: 0.07 })
  tl.set(anim, { hitstop: 0 })
  // La gerbe et l'onde partent dès la fin du gel, sous le flash qui monte.
  tl.call(() => {
    gsap.fromTo(
      anim,
      { impact: 0 },
      { impact: 1, duration: 0.9, ease: 'power3.out' },
    )
    gsap.fromTo(
      anim,
      { camShake: 2.4 },
      { camShake: 0, duration: 0.8, ease: 'power2.out' },
    )
  })
  addSkyReveal(tl, anim)
}

// Constellation : les étoiles s'allument une à une et se relient, la figure
// tient un instant puis se replie sur le point d'arrivée : flash, onde de
// lumière. Pas de gel ni d'onde de choc : le gros coup reste à l'astrale.
function arriveComet(tl: Timeline, anim: CapsuleAnim) {
  tl.set(anim, { fall: 1, y: 0 })
  tl.call(() => capsuleAudio.constellation(STAR_COUNT, FORM_DURATION))
  tl.to(anim, { fall: 0, duration: FORM_DURATION, ease: 'none' })
  tl.to(anim, { gather: 1, duration: 0.55, ease: 'power3.in' }, '+=0.2')
  tl.call(() => {
    capsuleAudio.constellationFlash()
    gsap.fromTo(
      anim,
      { ring: 0 },
      { ring: 1, duration: 0.9, ease: 'power3.out' },
    )
    gsap.fromTo(
      anim,
      { camShake: 0.8 },
      { camShake: 0, duration: 0.5, ease: 'power2.out' },
    )
  })
  addSkyReveal(tl, anim)
}

// Le flash cache l'apparition ; la capsule reste suspendue en tournant.
function addSkyReveal(tl: Timeline, anim: CapsuleAnim) {
  tl.to(anim, { flash: 1, duration: 0.05, ease: 'power1.out' })
  tl.set(anim, { pop: 1, spin: -Math.PI * 1.5 })
  tl.to(anim, { flash: 0, duration: 0.4, ease: 'power3.out' }, '+=0.05')
  tl.to(anim, { spin: 0, orbit: 0.4, duration: 0.8, ease: 'power3.out' }, '<')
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

// Trois sauts de plus en plus hauts : la capsule veut s'ouvrir, un peu plus
// de lumière fuit du joint à chaque retombée. Les capsules célestes, encore
// en l'air, descendent se poser au premier.
function addHops(tl: Timeline, anim: CapsuleAnim, reduced: boolean) {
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
      land(anim, 0.3 + i * 0.22, reduced)
      gsap
        .timeline()
        .to(anim, { leak: 0.4 + i * 0.3, duration: 0.05 })
        .to(anim, { leak: 0.06 + i * 0.07, duration: 0.3 })
    })
    tl.to({}, { duration: 0.07 })
  }
}

export type SequenceContext = {
  kind: CapsuleKind
  reduced: boolean
  tuning: () => CapsuleTuning
  tier: () => TeaseTier | null
  /** Vrai tant que la capsule doit attendre la réponse du serveur. */
  holding: () => boolean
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
    if (ctx.holding() && ctx.tier() === null) {
      hold = gsap.delayedCall(0.1, open)
      return
    }
    const tier = ctx.tier() ?? 0
    const cfg = tierConfig(tier)
    capsuleAudio.stopCharge()
    capsuleAudio.inhale()

    const tl = gsap.timeline()
    ending = tl
    tl.to(anim, { inhale: 1, duration: cfg.inhaleDuration, ease: 'power3.in' })

    // Déverrouillage : silence, le couvercle se décolle, la lumière déborde
    tl.call(() => capsuleAudio.latch())
    tl.to(anim, {
      crack: 1,
      leak: 1,
      duration: cfg.crackDuration,
      ease: 'power2.out',
    })
    tl.to(anim, { inhale: 0, duration: cfg.crackDuration * 0.7 }, '<')

    tl.addLabel('open')
    tl.call(() => {
      capsuleAudio.burst(tier)
      capsuleAudio.kindOpening(kind)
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
    tl.to(
      anim,
      { rise: 1, duration: 0.72, ease: 'back.out(1.3)' },
      'open+=0.06',
    )
    tl.to(anim, { rush: 1, duration: 0.34, ease: 'power3.in' }, 'open+=0.84')
    // Le flash plein écran prend 0,2 s à monter : il part pendant la ruée,
    // et la carte de la révélation prend la place de celle-ci dessous.
    tl.call(ctx.onBurst, undefined, 'open+=1.0')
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
  } else {
    ARRIVALS[kind](intro, anim, reduced)
  }
  addHops(intro, anim, reduced)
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
