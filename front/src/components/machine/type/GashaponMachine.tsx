import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import * as THREE from 'three'

import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion.ts'
import { capsuleAudio } from '../capsule/capsuleAudio'
import {
  type CapsuleKind,
  MINI_CAPSULE_RADIUS,
  machineLightColor,
} from '../capsule/capsuleConfig'
import { CLASSIC_SHELL_COLOR } from '../capsule/capsuleMaterials'
import { MiniCapsule } from '../capsule/MiniCapsule'
import { GashaponBody } from './gashapon/GashaponBody'
import { type GlobeCapsule, GlobePhysics } from './gashapon/GlobePhysics'
import {
  createMachineAnim,
  DISPENSED_REST,
  type DispensedPose,
  GLOBE_Y,
  type MachineAnim,
} from './gashapon/machineAnim'

export type GashaponMachineHandle = {
  startAnimation: () => Promise<void>
}

const BALL_COLORS = [
  CLASSIC_SHELL_COLOR,
  '#2a7de1',
  '#17a398',
  '#ff9f2e',
  '#8b46c9',
  '#6fbf2a',
  '#f0569a',
  '#22b8e0',
]

const CAPSULE_COUNT = 24
// Base des pieds : la machine se tasse et saute depuis là, pas du centre
const FLOOR_Y = -0.85
// Capsule posée au fond du bac de réception
const TRAY_Y = -0.643 + MINI_CAPSULE_RADIUS
const TRAY_Z = 0.61

function randomCapsules(): GlobeCapsule[] {
  return Array.from({ length: CAPSULE_COUNT }, (_, i) => {
    const angle = Math.random() * Math.PI * 2
    const dist = Math.random() * 0.24
    return {
      id: `capsule-${i}`,
      pos: [
        Math.cos(angle) * dist,
        GLOBE_Y - 0.22 + i * 0.022,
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
function addCoinAndCrank(tl: gsap.core.Timeline, anim: MachineAnim) {
  tl.fromTo(
    anim,
    { coin: 0 },
    { coin: 1, duration: 0.55, ease: 'power1.inOut' },
  )
  tl.call(() => capsuleAudio.coin(), undefined, '-=0.14')
  tl.fromTo(anim, { flash: 1 }, { flash: 0, duration: 0.35 }, '-=0.08')

  // Anticipation : la molette recule avant de partir
  tl.to(
    anim,
    { knobRot: '-=0.35', duration: 0.16, ease: 'power2.out' },
    '-=0.2',
  )
  for (let i = 0; i < 3; i++) {
    const side = i % 2 === 0 ? 1 : -1
    tl.call(() => capsuleAudio.crank())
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
  onSwallow: () => void,
) {
  tl.call(() => capsuleAudio.rattle())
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

  tl.call(onSwallow)
  tl.fromTo(
    anim,
    { gulp: -0.35 },
    { gulp: 1.35, duration: 0.55, ease: 'power1.in' },
  )
  tl.to(anim, { squash: 0.5, duration: 0.3, ease: 'power2.in' }, '<0.1')
}

// La trappe s'ouvre d'un coup, la machine se détend, la capsule rebondit
// dans le bac puis bondit vers la caméra.
function addDispense(
  tl: gsap.core.Timeline,
  anim: MachineAnim,
  pose: DispensedPose,
) {
  tl.call(() => capsuleAudio.dispense())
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

  tl.addLabel('leap', 'out+=0.95')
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

// Capsule sortie de la trappe. Le bond final vise un point entre la machine
// et la caméra : elle remplit le cadre au moment du fondu vers l'ouverture.
function DispensedCapsule({
  pose,
  kind,
  color,
}: {
  pose: DispensedPose
  kind: CapsuleKind
  color: string
}) {
  const ref = useRef<THREE.Group>(null)
  const from = useMemo(() => new THREE.Vector3(), [])
  const to = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ camera }) => {
    const capsule = ref.current
    if (!capsule) {
      return
    }
    capsule.visible = pose.visible
    if (!pose.visible) {
      return
    }
    from.set(pose.x, pose.y, pose.z)
    to.copy(camera.position).lerp(CAMERA_TARGET, 0.4)
    capsule.position.copy(from).lerp(to, pose.leap)
    capsule.position.y += Math.sin(pose.leap * Math.PI) * 0.18
    capsule.rotation.set(pose.roll, pose.yaw, 0)
    capsule.scale.setScalar(pose.scale * (1 + pose.leap * 0.7))
  })

  return (
    <group ref={ref} visible={false}>
      <MiniCapsule kind={kind} color={color} glow />
    </group>
  )
}

// Point visé par la caméra de MachineStage
export const CAMERA_TARGET = new THREE.Vector3(0, 0.24, 0)

type Orbit = {
  enabled: boolean
  getAzimuthalAngle: () => number
  setAzimuthalAngle: (angle: number) => void
}

export const GashaponMachine = forwardRef<
  GashaponMachineHandle,
  { capsuleKind?: CapsuleKind }
>(({ capsuleKind = 'classic' }, ref) => {
  const anim = useMemo(createMachineAnim, [])
  const pose = useMemo<DispensedPose>(() => ({ ...DISPENSED_REST }), [])
  const capsules = useMemo(randomCapsules, [])
  // Capsule avalée : elle quitte le globe et ressort par la trappe
  const [swallowed, setSwallowed] = useState<GlobeCapsule | null>(null)
  const [picked, setPicked] = useState(capsules[0])
  const controls = useThree((s) => s.controls) as unknown as Orbit | null

  const reduced = usePrefersReducedMotion()
  const reducedRef = useRef(reduced)
  reducedRef.current = reduced

  const rootRef = useRef<THREE.Group>(null)
  const lightRef = useRef<THREE.PointLight>(null)
  const tlRef = useRef<gsap.core.Timeline | null>(null)
  const lightColor = machineLightColor(capsuleKind, '#ffb648')

  useEffect(
    () => () => {
      tlRef.current?.kill()
    },
    [],
  )

  useFrame(({ clock }) => {
    const root = rootRef.current
    if (root) {
      const s = anim.squash
      root.scale.set(1 + s * 0.035, 1 - s * 0.055, 1 + s * 0.035)
      root.rotation.z = anim.lean
      root.position.y = FLOOR_Y + anim.hop * 0.05
    }
    if (lightRef.current) {
      const flicker = 0.85 + Math.sin(clock.elapsedTime * 24) * 0.15
      lightRef.current.intensity =
        0.5 + anim.swirl * 1.8 * flicker + anim.flash * 1.5
    }
  })

  useImperativeHandle(ref, () => ({
    async startAnimation() {
      if (tlRef.current?.isActive()) {
        return
      }
      // Une rouge : c'est la couleur de la classique dans la scène d'ouverture
      const matching = capsules.filter((c) => c.color === CLASSIC_SHELL_COLOR)
      const chosen = matching[Math.floor(Math.random() * matching.length)]
      setPicked(chosen)
      setSwallowed(null)
      Object.assign(anim, createMachineAnim())
      Object.assign(pose, DISPENSED_REST)

      const tl = gsap.timeline()
      tlRef.current = tl

      // Le joueur a pu tourner la machine : on revient de face, sinon la
      // trappe serait hors champ.
      if (controls) {
        controls.enabled = false
        const view = { azimuth: controls.getAzimuthalAngle() }
        tl.to(view, {
          azimuth: 0,
          duration: Math.min(0.5, Math.abs(view.azimuth)),
          ease: 'power2.inOut',
          onUpdate: () => controls.setAzimuthalAngle(view.azimuth),
        })
      }

      addCoinAndCrank(tl, anim)
      addSwirlAndGulp(tl, anim, () => setSwallowed(chosen))
      addDispense(tl, anim, pose)

      tl.timeScale(reducedRef.current ? 1.6 : 1.15)
      await tl.then()
      if (controls) {
        controls.enabled = true
      }
    },
  }))

  return (
    <>
      <group ref={rootRef} position={[0, FLOOR_Y, 0]}>
        <group position={[0, -FLOOR_Y, 0]}>
          <GashaponBody anim={anim} lightColor={lightColor} />
          <GlobePhysics
            capsules={capsules}
            swallowed={swallowed}
            kind={capsuleKind}
            anim={anim}
          />
          <pointLight
            ref={lightRef}
            position={[0, 0.85, 0.1]}
            color={lightColor}
            intensity={0.5}
            distance={1.8}
          />
        </group>
      </group>
      <DispensedCapsule pose={pose} kind={capsuleKind} color={picked.color} />
    </>
  )
})

GashaponMachine.displayName = 'GashaponMachine'
