import type gsap from 'gsap'
import { type ComponentType, forwardRef, useMemo, useState } from 'react'

import { capsuleAudio } from '../../capsule/capsuleAudio'
import {
  type CapsuleKind,
  machineLightColor,
} from '../../capsule/capsuleConfig'
import { CLASSIC_SHELL_COLOR } from '../../capsule/capsuleMaterials'
import type { SoundName } from '../../capsule/sounds'
import {
  addChuteExit,
  DISPENSED_REST,
  type MachineHandle,
  type MachineProps,
  useMachineRun,
} from '../shared/machineRun'
import { BALL_COLORS, MachineRig, type Vec3 } from '../shared/parts'
import { type GlobeCapsule, GlobePhysics } from './GlobePhysics'
import { createMachineAnim, type MachineAnim, type Tank } from './machineAnim'

function randomCapsules({ y, r, count = 24 }: Tank): GlobeCapsule[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = Math.random() * Math.PI * 2
    const dist = Math.random() * r * 0.46
    return {
      id: `capsule-${i}`,
      pos: [
        Math.cos(angle) * dist,
        y - r * 0.42 + i * 0.022,
        Math.sin(angle) * dist,
      ],
      rot: [
        (Math.random() - 0.5) * 2,
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 2,
      ],
      color: BALL_COLORS[i % BALL_COLORS.length],
    }
  })
}

// Pièce qui vole dans la fente, puis molette à crans : la machine résiste,
// part en arrière à chaque cran et se cale de travers avant de céder.
function addCoinAndCrank(
  tl: gsap.core.Timeline,
  anim: MachineAnim,
  turnSound: SoundName,
) {
  tl.fromTo(
    anim,
    { coin: 0 },
    { coin: 1, duration: 0.55, ease: 'power1.inOut' },
  )
  tl.call(() => capsuleAudio.play('coin'), undefined, '-=0.14')
  tl.fromTo(anim, { flash: 1 }, { flash: 0, duration: 0.35 }, '-=0.08')

  // Anticipation : la molette recule avant de partir
  tl.to(
    anim,
    { knobRot: '-=0.35', duration: 0.16, ease: 'power2.out' },
    '-=0.2',
  )
  for (let i = 0; i < 3; i++) {
    const side = i % 2 === 0 ? 1 : -1
    tl.call(() => capsuleAudio.play(turnSound, i))
    tl.to(anim, {
      knobRot: `+=${(Math.PI * 2) / 3 + (i === 0 ? 0.35 : 0)}`,
      duration: 0.26,
      ease: 'back.out(2.2)',
    })
    tl.to(
      anim,
      { lean: side * (0.02 + i * 0.012), duration: 0.12, ease: 'power2.out' },
      '<',
    )
    tl.fromTo(
      anim,
      { squash: 0 },
      { squash: 0.5 + i * 0.2, duration: 0.08, yoyo: true, repeat: 1 },
      '<',
    )
    tl.to(anim, { party: (i + 1) / 3, duration: 0.2 }, '<')
  }
}

// Tourbillon dans le globe, puis la machine avale une capsule : la bosse
// descend du verre au corps.
function addSwirlAndGulp(
  tl: gsap.core.Timeline,
  anim: MachineAnim,
  voice: Voice,
  onSwallow: () => void,
) {
  tl.call(() => capsuleAudio.play(voice.swirl))
  tl.to(anim, { swirl: 1, duration: 0.22, ease: 'power2.in' })
  tl.to(anim, { lean: 0, squash: -0.6, duration: 0.3, ease: 'power2.out' }, '<')
  for (let i = 0; i < 5; i++) {
    tl.to(anim, {
      lean: (i % 2 === 0 ? 1 : -1) * 0.022,
      duration: 0.13,
      ease: 'sine.inOut',
    })
  }
  tl.to(anim, { lean: 0, swirl: 0, duration: 0.16 })

  tl.call(() => {
    onSwallow()
    capsuleAudio.play(voice.gulp)
  })
  tl.fromTo(
    anim,
    { gulp: -0.35 },
    { gulp: 1.35, duration: 0.55, ease: 'power1.in' },
  )
  tl.to(anim, { squash: 0.5, duration: 0.3, ease: 'power2.in' }, '<0.1')
}

export type BodyProps = {
  anim: MachineAnim
  lightColor: string
  kind: CapsuleKind
}

type Voice = Record<'turn' | 'swirl' | 'gulp', SoundName>

const VOICE: Voice = { turn: 'crank', swirl: 'rattle', gulp: 'gulp' }

type Design = {
  Body: ComponentType<BodyProps>
  tank: Tank
  /** Lampe intérieure ; sa couleur vaut pour les capsules classiques */
  lamp: { position: Vec3; color: string }
  /** Bruits propres : un cran de molette, le brassage, la déglutition */
  voice?: Partial<Voice>
}

/** Un gashapon : même mécanique et même chorégraphie pour tous, seuls
 *  l'habillage et la forme de la cuve changent. */
export function createGashapon({ Body, tank, lamp, voice }: Design) {
  const sounds = { ...VOICE, ...voice }
  const Machine = forwardRef<MachineHandle, MachineProps>(
    ({ capsuleKind = 'classic' }, ref) => {
      const anim = useMemo(createMachineAnim, [])
      const pose = useMemo(() => ({ ...DISPENSED_REST }), [])
      const capsules = useMemo(() => randomCapsules(tank), [])
      // Capsule avalée : elle quitte le globe et ressort par la trappe
      const [swallowed, setSwallowed] = useState<GlobeCapsule | null>(null)
      const lightColor = machineLightColor(capsuleKind, lamp.color)

      useMachineRun(ref, anim, pose, (tl) => {
        const matching = capsules.filter((c) => c.color === CLASSIC_SHELL_COLOR)
        const chosen = matching[Math.floor(Math.random() * matching.length)]
        setSwallowed(null)
        addCoinAndCrank(tl, anim, sounds.turn)
        addSwirlAndGulp(tl, anim, sounds, () => setSwallowed(chosen))
        addChuteExit(tl, anim, pose)
      })

      return (
        <MachineRig
          anim={anim}
          pose={pose}
          kind={capsuleKind}
          lamp={{ position: lamp.position, color: lightColor }}
        >
          <Body anim={anim} lightColor={lightColor} kind={capsuleKind} />
          <GlobePhysics
            capsules={capsules}
            swallowed={swallowed}
            kind={capsuleKind}
            anim={anim}
            tank={tank}
          />
        </MachineRig>
      )
    },
  )
  Machine.displayName = 'Gashapon'
  return Machine
}
