import { useThree } from '@react-three/fiber'
import gsap from 'gsap'
import {
  type ForwardedRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react'
import * as THREE from 'three'

import { usePrefersReducedMotion } from '../../../../hooks/usePrefersReducedMotion.ts'
import { capsuleAudio } from '../../capsule/capsuleAudio'
import {
  type CapsuleKind,
  MINI_CAPSULE_RADIUS,
} from '../../capsule/capsuleConfig'

// Contrat commun à toutes les machines : un habillage et une chorégraphie
// propres, puis la même fin, la capsule qui bondit vers la caméra.

export type MachineHandle = {
  startAnimation: () => Promise<void>
}
export type MachineProps = { capsuleKind?: CapsuleKind }

/** Valeurs mutées par gsap et lues image par image. Chaque machine y ajoute
 *  les siennes. */
export type RigAnim = {
  // Tassement de toute la machine (0..1, négatif = étirement)
  squash: number
  // Bascule latérale et petit saut
  lean: number
  hop: number
  // Lumières : 0 = veille, 1 = en fête
  party: number
  // Éclat bref
  flash: number
  // Trappe de la façade (0 = fermée, 1 = ouverte)
  door: number
}

export const RIG_REST: RigAnim = {
  squash: 0,
  lean: 0,
  hop: 0,
  party: 0,
  flash: 0,
  door: 0,
}

// Pose de la capsule distribuée, sans physique : elle doit finir exactement
// devant la caméra.
export type DispensedPose = {
  visible: boolean
  x: number
  y: number
  z: number
  roll: number
  yaw: number
  scale: number
  // 0 = devant la machine, 1 = au point d'arrivée devant la caméra
  leap: number
}

export const DISPENSED_REST: DispensedPose = {
  visible: false,
  x: 0,
  y: -0.5,
  z: 0.3,
  roll: 0,
  yaw: 0,
  scale: 1,
  leap: 0,
}

// Base des machines : elles se tassent et sautent depuis là
export const FLOOR_Y = -0.85
// Point visé par la caméra de MachineStage
export const CAMERA_TARGET = new THREE.Vector3(0, 0.24, 0)

// Capsule posée au fond du bac de la trappe (voir Chute)
const TRAY_Y = -0.643 + MINI_CAPSULE_RADIUS
const TRAY_Z = 0.61

type Timeline = gsap.core.Timeline
type Orbit = {
  enabled: boolean
  getAzimuthalAngle: () => number
  setAzimuthalAngle: (angle: number) => void
}

/** Branche `startAnimation` sur une chorégraphie : remise à zéro, retour de
 *  face, puis `play` remplit la timeline. */
export function useMachineRun(
  ref: ForwardedRef<MachineHandle>,
  anim: RigAnim,
  pose: DispensedPose,
  play: (tl: Timeline) => void,
) {
  const controls = useThree((s) => s.controls) as unknown as Orbit | null
  const reduced = usePrefersReducedMotion()
  const rest = useRef({ ...anim })
  const live = useRef({ controls, reduced, play })
  live.current = { controls, reduced, play }
  const running = useRef<Timeline | null>(null)

  useEffect(
    () => () => {
      running.current?.kill()
    },
    [],
  )

  useImperativeHandle(
    ref,
    () => ({
      async startAnimation() {
        if (running.current?.isActive()) {
          return
        }
        const { controls: orbit } = live.current
        Object.assign(anim, rest.current)
        Object.assign(pose, DISPENSED_REST)
        const tl = gsap.timeline()
        running.current = tl
        // Le joueur a pu tourner la machine : on revient de face, sinon la
        // sortie serait hors champ.
        if (orbit) {
          orbit.enabled = false
          const view = { azimuth: orbit.getAzimuthalAngle() }
          tl.to(view, {
            azimuth: 0,
            duration: Math.min(0.5, Math.abs(view.azimuth)),
            ease: 'power2.inOut',
            onUpdate: () => orbit.setAzimuthalAngle(view.azimuth),
          })
        }
        live.current.play(tl)
        tl.timeScale(live.current.reduced ? 1.6 : 1.15)
        await tl.then()
        if (orbit) {
          orbit.enabled = true
        }
      },
    }),
    [anim, pose],
  )

  return reduced
}

/** Fait suivre à la capsule une courbe passant par `points`. */
export function addPath(
  tl: Timeline,
  pose: DispensedPose,
  points: [number, number, number][],
  vars: { duration: number; ease?: string },
  at?: gsap.Position,
) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(...p)),
  )
  const v = new THREE.Vector3()
  const along = { t: 0 }
  tl.to(
    along,
    {
      t: 1,
      ...vars,
      onUpdate: () => {
        curve.getPoint(along.t, v)
        pose.x = v.x
        pose.y = v.y
        pose.z = v.z
      },
    },
    at,
  )
}

/** La capsule posée devant la machine s'élance vers la caméra. */
export function addLeap(
  tl: Timeline,
  anim: RigAnim,
  pose: DispensedPose,
  at: gsap.Position,
) {
  tl.addLabel('leap', at)
  tl.call(() => capsuleAudio.play('leap'), undefined, 'leap')
  tl.to(
    pose,
    { scale: 0.86, duration: 0.14, yoyo: true, repeat: 1, ease: 'power2.out' },
    'leap-=0.24',
  )
  tl.fromTo(anim, { flash: 0 }, { flash: 1, duration: 0.12 }, 'leap')
  tl.to(pose, { leap: 1, duration: 0.62, ease: 'power2.inOut' }, 'leap')
  tl.to(
    pose,
    {
      roll: Math.PI * 4,
      yaw: Math.PI * 2,
      duration: 0.62,
      ease: 'power1.inOut',
    },
    'leap',
  )
  tl.to(anim, { flash: 0, party: 0, duration: 0.5 }, 'leap+=0.12')
}

/** La trappe s'ouvre d'un coup, la machine se détend, la capsule rebondit
 *  dans le bac puis s'élance. */
export function addChuteExit(tl: Timeline, anim: RigAnim, pose: DispensedPose) {
  tl.call(() => capsuleAudio.play('dispense'))
  tl.set(pose, { ...DISPENSED_REST, visible: true })
  tl.to(anim, { door: 1, duration: 0.14, ease: 'power3.out' })
  tl.to(anim, { squash: -1, hop: 1, duration: 0.14, ease: 'power2.out' }, '<')
  tl.to(anim, { hop: 0, duration: 0.14, ease: 'power2.in' })
  tl.to(anim, { squash: 0, duration: 0.5, ease: 'elastic.out(1.2, 0.35)' })
  tl.to(anim, { door: 0, duration: 0.45, ease: 'bounce.out' }, '<0.1')

  tl.addLabel('out', '<-0.38')
  tl.to(pose, { z: TRAY_Z, duration: 0.42, ease: 'power2.out' }, 'out')
  tl.to(pose, { roll: Math.PI * 1.9, duration: 0.7, ease: 'power2.out' }, 'out')
  tl.to(pose, { y: TRAY_Y + 0.09, duration: 0.12, ease: 'power2.out' }, 'out')
  tl.to(pose, { y: TRAY_Y, duration: 0.5, ease: 'bounce.out' }, 'out+=0.12')
  addLeap(tl, anim, pose, 'out+=0.95')
}
