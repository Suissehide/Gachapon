import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

import { AmbientDust } from './AmbientDust'
import { CapsuleCards, cardBackReady } from './CapsuleCards'
import { CapsuleLight } from './CapsuleLight'
import { CapsuleShell } from './CapsuleShell'
import { ChargeSparks } from './ChargeSparks'
import { Constellation } from './Constellation'
import { capsuleAudio } from './capsuleAudio'
import {
  type CapsuleAnim,
  type CapsuleKind,
  type CapsuleTuning,
  GROUND_Y,
  type TeaseTier,
  tierConfig,
} from './capsuleConfig'
import { type CapsuleSequence, playCapsuleSequence } from './choreography'
import { Eclipse } from './Eclipse'
import { KindDebris } from './KindDebris'
import auraFrag from './shaders/aura.frag.glsl'
import auraVert from './shaders/aura.vert.glsl'
import groundFrag from './shaders/ground.frag.glsl'
import { useSceneWarmup } from './useSceneWarmup'

// Rayon de la capsule d'ouverture (les coques sont modélisées au rayon 1)
const SHELL_R = 0.89

// Tassement au contact : la capsule est en plastique dur, elle cède à peine.
const SQUASH_WIDTH = 0.035
const SQUASH_HEIGHT = 0.055

// Coup d'éclat unique quand la couleur du palier perce pendant la charge.
function fireStingOnce(
  anim: CapsuleAnim,
  tier: TeaseTier | null,
  rawReveal: number,
  firedRef: { current: boolean },
) {
  if (firedRef.current || tier === null || rawReveal <= 0.45) {
    return
  }
  firedRef.current = true
  gsap
    .timeline()
    .to(anim, { sting: 1, duration: 0.12, ease: 'power1.out' })
    .to(anim, { sting: 0, duration: 0.7, ease: 'power2.out' })
  if (tier >= 1) {
    capsuleAudio.sting(tier)
  }
}

// Pose de la capsule pour la frame : trajectoire de la chorégraphie, puis
// vibration de charge et aspiration. `vibrateAmp` arrive déjà multiplié par
// le boost de tuning et l'atténuation reduced-motion.
function poseCapsule(
  group: THREE.Group,
  anim: CapsuleAnim,
  vibrateAmp: number,
  t: number,
) {
  // La vibration s'arrête net au déverrouillage : silence avant l'ouverture
  const c = anim.charge * (1 - anim.crack)
  group.visible = anim.pop > 0.01
  group.rotation.set(0, anim.spin, anim.tilt)
  group.position.set(0, anim.y, 0)
  let scale = SHELL_R * anim.pop

  if (c > 0) {
    const amp = vibrateAmp * c * c
    const f = 18 + c * 34
    group.position.x += Math.sin(t * f) * amp
    group.position.y += Math.sin(t * f * 1.17 + 1.3) * amp
    group.rotation.z += Math.sin(t * f * 0.89 + 2.1) * amp * 0.9
    const pulse = 1 + Math.sin(t * (6 + c * 22)) * 0.015 * (1 + c * 2)
    scale *= (1 + c * 0.06) * pulse
  }

  scale = Math.max(0.0001, scale * (1 - anim.inhale * 0.16))
  const s = anim.squash
  group.scale.set(
    scale * (1 + s * SQUASH_WIDTH),
    scale * (1 - s * SQUASH_HEIGHT),
    scale * (1 + s * SQUASH_WIDTH),
  )
  // Le tassement garde la capsule posée au sol
  group.position.y -= Math.max(0, s) * SQUASH_HEIGHT * scale
}

type Props = {
  anim: CapsuleAnim
  teaseTier: TeaseTier | null
  onBurst: () => void
  reduced: boolean
  tuning: CapsuleTuning
  capsuleKind?: CapsuleKind
  cardCount?: number
  holdUntilTier?: boolean
  onWarm?: () => void
}

// Scène de la capsule. La chorégraphie (gsap) vit dans choreography.ts ; ici
// on lit `anim` à chaque image pour poser, éclairer et cadrer.
export function CapsuleScene({
  anim,
  teaseTier,
  onBurst,
  reduced,
  tuning,
  capsuleKind = 'classic',
  cardCount = 1,
  holdUntilTier = false,
  onWarm,
}: Props) {
  const camera = useThree((s) => s.camera)
  const groupRef = useRef<THREE.Group>(null)
  const lightRef = useRef<THREE.PointLight>(null)

  const colors = useMemo(() => {
    const neutral = tierConfig(null)
    return {
      // Couleurs vivantes, partagées avec tous les effets de la scène
      current: new THREE.Color(neutral.color),
      outer: new THREE.Color(neutral.colorOuter),
      neutral: new THREE.Color(neutral.color),
      neutralOuter: new THREE.Color(neutral.colorOuter),
      target: new THREE.Color(neutral.color),
      targetOuter: new THREE.Color(neutral.colorOuter),
      tmp: new THREE.Color(),
    }
  }, [])

  const auraUniforms = useMemo(
    () => ({
      uColor: { value: colors.current },
      uColorOuter: { value: colors.outer },
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uRays: { value: 0 },
      uHueCycle: { value: 0 },
      uContract: { value: 0 },
      uRing: { value: 0 },
    }),
    [colors],
  )
  const groundUniforms = useMemo(
    () => ({
      uColor: { value: colors.current },
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uLand: { value: 0 },
      uLandPower: { value: 0 },
    }),
    [colors],
  )

  // Valeurs réactives relues par la chorégraphie, lancée une seule fois
  const live = useRef({ teaseTier, tuning, holdUntilTier, onBurst, onWarm })
  live.current = { teaseTier, tuning, holdUntilTier, onBurst, onWarm }
  const setup = useRef({ kind: capsuleKind, reduced })
  const sequenceRef = useRef<CapsuleSequence | null>(null)
  const notifiedRef = useRef(false)
  const stingFiredRef = useRef(false)

  const ready = useSceneWarmup(cardBackReady)
  useEffect(() => {
    if (!ready) {
      return
    }
    if (live.current.onWarm) {
      live.current.onWarm()
      return
    }
    const sequence = playCapsuleSequence(anim, {
      ...setup.current,
      tuning: () => live.current.tuning,
      tier: () => live.current.teaseTier,
      holding: () => live.current.holdUntilTier,
      onBurst: () => {
        if (!notifiedRef.current) {
          notifiedRef.current = true
          live.current.onBurst()
        }
      },
    })
    sequenceRef.current = sequence
    return () => sequence.kill()
  }, [anim, ready])

  // La couleur ne se révèle qu'au build-up de charge (voir useFrame), jamais
  // à l'arrivée du réseau. Ici : mémoriser le palier + étirer la charge en vol.
  useEffect(() => {
    const cfg = tierConfig(teaseTier)
    colors.target.set(cfg.color)
    colors.targetOuter.set(cfg.colorOuter)
    if (teaseTier !== null) {
      sequenceRef.current?.stretchCharge(teaseTier)
    }
  }, [teaseTier, colors])

  const getSparkConfig = useMemo(
    () => () => tierConfig(live.current.teaseTier),
    [],
  )

  useFrame((state, delta) => {
    const group = groupRef.current
    if (!group) {
      return
    }
    const t = state.clock.elapsedTime
    const tier = live.current.teaseTier
    const cfg = tierConfig(tier)
    const c = anim.charge
    const split = anim.split
    const reducedAmp = reduced ? 0.3 : 1

    // Build-up de la révélation : la couleur du palier n'apparaît QUE pendant
    // la charge (30 % → 85 %), même si le résultat réseau est connu depuis le
    // début — l'anticipation monte au lieu d'être spoilée à la 1ère frame.
    const rawReveal =
      tier === null || anim.landings === 0
        ? 0
        : THREE.MathUtils.smoothstep(c, 0.3, 0.85)
    const k = 1 - Math.exp(-5 * delta)
    colors.tmp.copy(colors.neutral).lerp(colors.target, rawReveal)
    colors.current.lerp(colors.tmp, k)
    colors.tmp.copy(colors.neutralOuter).lerp(colors.targetOuter, rawReveal)
    colors.outer.lerp(colors.tmp, k)

    fireStingOnce(anim, tier, rawReveal, stingFiredRef)
    poseCapsule(
      group,
      anim,
      cfg.vibrateAmp * tuning.vibrateBoost * reducedAmp,
      t,
    )

    if (lightRef.current) {
      lightRef.current.color.copy(colors.current)
      lightRef.current.position.y = anim.y + 0.3
      lightRef.current.intensity =
        (c * 3 + anim.sting * 2) * (1 - anim.inhale * 0.7) +
        anim.leak * 3 +
        Math.sin(Math.min(1, split) * Math.PI) * 9
    }

    // L'aura naît avec la capsule : avant, son halo trahirait le point
    // d'arrivée.
    auraUniforms.uTime.value = t
    auraUniforms.uIntensity.value =
      ((0.14 + c * cfg.aura * 0.75 * tuning.auraBoost + anim.sting * 0.5) *
        (1 - anim.inhale * 0.6) +
        split * (0.35 + cfg.aura * 0.45)) *
      Math.min(1, anim.pop)
    auraUniforms.uRays.value =
      cfg.rays * (0.3 + 0.7 * c + split * 0.6) * rawReveal
    auraUniforms.uHueCycle.value = cfg.hueCycle && rawReveal > 0.5 ? 1 : 0
    auraUniforms.uContract.value = anim.inhale
    auraUniforms.uRing.value = rawReveal * (1 - split)

    groundUniforms.uTime.value = t
    groundUniforms.uIntensity.value =
      (0.16 * anim.pop + c * 0.5 + anim.leak * 0.35) * (1 - split) + split * 0.5
    groundUniforms.uLand.value = anim.landRing
    groundUniforms.uLandPower.value = Math.min(1.4, anim.landPower)

    // Caméra : dolly gsap + secousse
    const shake = anim.camShake * 0.12 * reducedAmp
    camera.position.z = anim.camZ + Math.sin(t * 61) * shake
    camera.position.x = Math.sin(t * 53) * shake
    camera.position.y = 0.3 * (1 - anim.rush) + Math.sin(t * 47) * shake
    camera.lookAt(0, 0, 0)

    // Le whir de charge suit la progression réelle
    capsuleAudio.setChargeLevel(c)
  })

  return (
    <>
      {/* Aura-tease plein cadre derrière la capsule */}
      <mesh position={[0, 0, -1.8]} renderOrder={-2}>
        <planeGeometry args={[9, 9]} />
        <shaderMaterial
          vertexShader={auraVert}
          fragmentShader={auraFrag}
          uniforms={auraUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Ondes au sol */}
      <mesh position={[0, GROUND_Y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9, 9]} />
        <shaderMaterial
          vertexShader={auraVert}
          fragmentShader={groundFrag}
          uniforms={groundUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Poussière ambiante discrète pour la profondeur */}
      <AmbientDust />

      <ChargeSparks
        anim={anim}
        color={colors.current}
        getConfig={getSparkConfig}
      />
      {!reduced && <KindDebris anim={anim} kind={capsuleKind} />}

      {capsuleKind === 'astral' && !reduced && <Eclipse anim={anim} />}
      {capsuleKind === 'comet' && !reduced && <Constellation anim={anim} />}

      <CapsuleLight anim={anim} color={colors.current} kind={capsuleKind} />

      {/* Lumière du palier, à l'intérieur de la capsule */}
      <pointLight
        ref={lightRef}
        position={[0, 0, 0.4]}
        intensity={0}
        distance={9}
      />

      <group ref={groupRef} visible={false}>
        <CapsuleShell
          anim={anim}
          kind={capsuleKind}
          color={colors.current}
          reduced={reduced}
        />
      </group>
      <CapsuleCards anim={anim} count={cardCount} color={colors.current} />
    </>
  )
}
