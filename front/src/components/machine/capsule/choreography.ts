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

// Chorégraphie de la capsule : arrivée propre à chaque type → un saut
// impatient → charge en lévitation → aspiration → déverrouillage → ouverture
// → les cartes sortent et foncent vers la caméra. Tout passe par `anim`, lu
// image par image dans la scène.

// Les arrivées sont écrites à leur rythme naturel, puis jouées un peu plus vite
const INTRO_PACE = 1.15

type Timeline = gsap.core.Timeline

// Contact au sol : tassement à peine marqué, onde, secousse et bruit.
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
      duration: 0.32,
      ease: 'power2.out',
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
  tl.call(() => {
    land(anim, 0.45, reduced)
    leakLight(anim)
  })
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
  tl.to(anim, { charge: 0, orbit: 0.35, duration: 0.3 })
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
}

// Nature : elle pousse en vrille au milieu d'un tourbillon de feuilles.
function arriveNature(tl: Timeline, anim: CapsuleAnim, reduced: boolean) {
  tl.call(() => capsuleAudio.kindArrival('nature'))
  tl.set(anim, { pop: 0, y: REST_Y - 0.2, spin: -Math.PI * 3, orbit: 0 })
  tl.to(anim, { orbit: 1, duration: 0.35, ease: 'power2.out' })
  tl.to(anim, { pop: 1, duration: 0.75, ease: 'elastic.out(1, 0.55)' }, '<0.15')
  tl.to(anim, { spin: 0, y: REST_Y, duration: 0.7, ease: 'power3.out' }, '<')
  tl.call(() => land(anim, 0.35, reduced))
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
  tl.to(anim, { orbit: 0.35, duration: 0.3 })
}

// Durée des arrivées célestes, avant INTRO_PACE
const ECLIPSE_DURATION = 2
const WEAVE_DURATION = 2.2

// Astrale : une éclipse. La capsule naît dans le disque noir de la lune au
// moment où la couronne s'embrase.
function arriveAstral(tl: Timeline, anim: CapsuleAnim) {
  tl.call(() => capsuleAudio.eclipse(ECLIPSE_DURATION / INTRO_PACE))
  tl.to(anim, { sky: 1, duration: ECLIPSE_DURATION, ease: 'sine.inOut' })
  tl.call(() => capsuleAudio.totality())
  addSkyBirth(tl, anim)
}

// Constellation : les étoiles tissent un globe, la capsule apparaît dedans.
function arriveComet(tl: Timeline, anim: CapsuleAnim) {
  tl.call(() => capsuleAudio.constellation(12, WEAVE_DURATION / INTRO_PACE))
  tl.to(anim, { sky: 1, duration: WEAVE_DURATION, ease: 'none' })
  tl.call(() => capsuleAudio.constellationFlash())
  addSkyBirth(tl, anim)
}

// La capsule grandit au centre de l'événement et y reste suspendue.
function addSkyBirth(tl: Timeline, anim: CapsuleAnim) {
  tl.set(anim, { y: 0, spin: -Math.PI * 1.5, skyFlash: 1 })
  tl.to(anim, { skyFlash: 0, duration: 1.1, ease: 'power2.out' })
  tl.to(anim, { pop: 1, duration: 0.55, ease: 'back.out(1.3)' }, '<')
  tl.to(anim, { spin: 0, orbit: 0.4, duration: 1, ease: 'power3.out' }, '<')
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

// Un peu de lumière fuit du joint à la retombée.
function leakLight(anim: CapsuleAnim) {
  gsap
    .timeline()
    .to(anim, { leak: 0.8, duration: 0.05 })
    .to(anim, { leak: 0.15, duration: 0.3 })
}

// Ce que le saut mord sur la fin de chaque arrivée. La capsule classique n'en
// fait pas : son rebond en tient lieu.
const HOP_OVERLAP: Record<Exclude<CapsuleKind, 'classic'>, number> = {
  fire: 0.3,
  water: 0,
  nature: 0.1,
  earth: 0.25,
  astral: 0.7,
  comet: 0.7,
}

// Un saut : la capsule veut s'ouvrir. Les célestes, encore en l'air,
// descendent s'y poser.
function addHop(
  tl: Timeline,
  anim: CapsuleAnim,
  overlap: number,
  reduced: boolean,
) {
  tl.to(
    anim,
    {
      y: '+=0.4',
      tilt: 0.24,
      squash: -0.45,
      duration: 0.15,
      ease: 'power2.out',
    },
    `-=${overlap}`,
  )
  tl.to(anim, { y: REST_Y, tilt: 0, duration: 0.15, ease: 'power2.in' })
  tl.call(() => {
    land(anim, 0.6, reduced)
    leakLight(anim)
  })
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
    tl.to(anim, { rush: 1, duration: 0.6, ease: 'power2.inOut' }, 'open+=0.6')
    // La carte de la révélation se pose par-dessus celle-ci, une fois arrêtée
    tl.call(ctx.onBurst, undefined, 'open+=1')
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
  if (kind !== 'classic') {
    addHop(intro, anim, reduced ? 0 : HOP_OVERLAP[kind], reduced)
  }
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
