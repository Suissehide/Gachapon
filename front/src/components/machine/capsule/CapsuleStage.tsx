import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { EffectComposer } from '@react-three/postprocessing'
import gsap from 'gsap'
import { Leva, useControls } from 'leva'
import {
  BloomEffect,
  ChromaticAberrationEffect,
  ShockWaveEffect,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from 'postprocessing'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

import { useCanvasContextRecovery } from '../../../hooks/useCanvasContextRecovery.ts'
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion.ts'
import { StudioLights } from '../StudioLights'
import { CapsuleScene } from './CapsuleScene'
import {
  type CapsuleAnim,
  type CapsuleKind,
  type CapsuleTuning,
  createCapsuleAnim,
  type TeaseTier,
  tierConfig,
} from './capsuleConfig'

// Post-processing piloté par l'état d'animation : le bloom monte avec la
// charge (levier visuel n°1), l'aberration chromatique n'apparaît que sur les
// hauts paliers au pic de tension et au burst.
// Les effets sont instanciés à la main et montés via <primitive> : les
// wrappers de @react-three/postprocessing font un JSON.stringify de leurs
// props pour la mémoïsation, et sous React 19 `ref` est une prop normale —
// une ref d'effet (qui contient une scène three circulaire) y ferait planter
// tout re-render.
function PostFX({
  anim,
  teaseTier,
  tuning,
  reduced,
}: {
  anim: CapsuleAnim
  teaseTier: TeaseTier | null
  tuning: CapsuleTuning
  reduced: boolean
}) {
  const bloom = useMemo(
    () =>
      new BloomEffect({
        mipmapBlur: true,
        luminanceThreshold: 0.85,
        luminanceSmoothing: 0.3,
        intensity: 0.35,
      }),
    [],
  )
  const ca = useMemo(() => new ChromaticAberrationEffect(), [])
  const vignette = useMemo(
    () => new VignetteEffect({ eskil: false, offset: 0.25, darkness: 0.78 }),
    [],
  )
  // Le composer rend en linéaire brut : sans cette passe finale, les couleurs
  // vives de la charge saturent en aplats jaunes ou blancs.
  const toneMapping = useMemo(
    () => new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    [],
  )
  // Onde de choc de l'impact astral : distorsion radiale de l'image entière,
  // déclenchée une fois quand `impact` démarre.
  const camera = useThree((s) => s.camera)
  const shockwave = useMemo(
    () =>
      new ShockWaveEffect(camera, new THREE.Vector3(0, 0, 0.6), {
        speed: 1.4,
        maxRadius: 1.2,
        waveSize: 0.16,
        amplitude: 0.07,
      }),
    [camera],
  )
  const shockFired = useRef(false)

  useEffect(
    () => () => {
      bloom.dispose()
      ca.dispose()
      vignette.dispose()
      shockwave.dispose()
      toneMapping.dispose()
    },
    [bloom, ca, vignette, shockwave, toneMapping],
  )

  useFrame(() => {
    const cfg = tierConfig(teaseTier)
    const meteor = anim.fall > 0 ? (1 - anim.fall) ** 3 : 0
    bloom.intensity =
      (0.35 +
        anim.charge * cfg.bloom * 0.35 * (1 - anim.rise) +
        anim.sting * 0.4 +
        anim.leak * 0.4 +
        Math.sin(Math.min(1, anim.split) * Math.PI) * 0.6 +
        meteor * 0.6 +
        anim.hitstop * 1.4) *
      tuning.bloom
    const v = reduced
      ? 0
      : (cfg.rays > 0.5 ? anim.charge ** 2 * 0.0012 : 0) +
        Math.sin(Math.min(1, anim.split) * Math.PI) * 0.0022 +
        meteor * 0.0025 +
        anim.hitstop * 0.006 +
        (anim.impact > 0 ? (1 - anim.impact) ** 2 * 0.005 : 0)
    ca.offset.set(v, v * 0.6)
    if (anim.impact > 0 && !shockFired.current && !reduced) {
      shockFired.current = true
      shockwave.explode()
    }
  })

  return (
    <EffectComposer multisampling={4}>
      <primitive object={bloom} />
      <primitive object={shockwave} />
      <primitive object={ca} />
      <primitive object={toneMapping} />
      <primitive object={vignette} />
    </EffectComposer>
  )
}

type Props = {
  teaseTier: TeaseTier | null
  onBurst: () => void
  capsuleKind?: CapsuleKind
  /** Cartes du tirage, visibles dans la capsule et à sa sortie. */
  cardCount?: number
  /** Ralenti de toute la chorégraphie gsap (1 = vitesse normale), pour régler
   *  la séquence à l'œil : labo capsule et sélecteur de dev du tirage. */
  timeScale?: number
  /** La capsule reste en charge tant que le palier n'est pas connu (tirage
   *  en masse : la réponse arrive après la charge). */
  holdUntilTier?: boolean
}

export function CapsuleStage({
  teaseTier,
  onBurst,
  capsuleKind = 'classic',
  cardCount = 1,
  timeScale = 1,
  holdUntilTier = false,
}: Props) {
  const { canvasKey, canvasRef } = useCanvasContextRecovery()
  const reduced = usePrefersReducedMotion()
  const anim = useMemo(createCapsuleAnim, [])

  useEffect(() => {
    gsap.globalTimeline.timeScale(timeScale)
    return () => {
      gsap.globalTimeline.timeScale(1)
    }
  }, [timeScale])

  // Multiplicateurs de « feel », tunables en dev via le panneau leva
  const tuning = useControls('Capsule FX', {
    bloom: { value: 1, min: 0, max: 3, step: 0.05 },
    chargeSpeed: { value: 1, min: 0.3, max: 3, step: 0.05 },
    auraBoost: { value: 1, min: 0, max: 2.5, step: 0.05 },
    vibrateBoost: { value: 1, min: 0, max: 2.5, step: 0.05 },
    dolly: { value: 1, min: 0, max: 2, step: 0.05 },
  })

  return (
    <>
      <Leva hidden={!import.meta.env.DEV} collapsed />
      <Canvas
        key={canvasKey}
        ref={canvasRef}
        camera={{ position: [0, 0.3, 7], fov: 45 }}
        dpr={[1, 1.75]}
        gl={{
          antialias: false,
          alpha: true,
          powerPreference: 'high-performance',
        }}
        style={{ background: 'transparent' }}
      >
        <StudioLights intensity={0.7} />
        <ambientLight intensity={0.25} />
        <directionalLight position={[3, 6, 5]} intensity={1.5} />
        <pointLight position={[0, 2.5, -3]} intensity={0.5} color="#8ea2ff" />
        <CapsuleScene
          anim={anim}
          teaseTier={teaseTier}
          onBurst={onBurst}
          reduced={reduced}
          tuning={tuning}
          capsuleKind={capsuleKind}
          cardCount={cardCount}
          holdUntilTier={holdUntilTier}
        />
        <PostFX
          anim={anim}
          teaseTier={teaseTier}
          tuning={tuning}
          reduced={reduced}
        />
      </Canvas>
    </>
  )
}
