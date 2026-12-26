import { Canvas, useFrame } from '@react-three/fiber'
import { EffectComposer } from '@react-three/postprocessing'
import gsap from 'gsap'
import {
  BloomEffect,
  ChromaticAberrationEffect,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from 'postprocessing'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'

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

// Panneau de réglage du « feel » (leva), en dev seulement : il ne part pas
// dans la page de tirage des joueurs.
const TuningPanel = import.meta.env.DEV
  ? lazy(() => import('./CapsuleTuningPanel'))
  : null

const DEFAULT_TUNING: CapsuleTuning = {
  bloom: 1,
  chargeSpeed: 1,
  auraBoost: 1,
  vibrateBoost: 1,
  dolly: 1,
}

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
  useEffect(
    () => () => {
      bloom.dispose()
      ca.dispose()
      vignette.dispose()
      toneMapping.dispose()
    },
    [bloom, ca, vignette, toneMapping],
  )

  useFrame(() => {
    const cfg = tierConfig(teaseTier)
    bloom.intensity =
      (0.35 +
        anim.charge * cfg.bloom * 0.35 * (1 - anim.rise) +
        anim.sting * 0.4 +
        anim.leak * 0.4 +
        Math.sin(Math.min(1, anim.split) * Math.PI) * 0.6 +
        anim.skyFlash * 0.7) *
      tuning.bloom
    const v = reduced
      ? 0
      : (cfg.rays > 0.5 ? anim.charge ** 2 * 0.0012 : 0) +
        Math.sin(Math.min(1, anim.split) * Math.PI) * 0.0022 +
        anim.skyFlash ** 2 * 0.003
    ca.offset.set(v, v * 0.6)
  })

  return (
    <EffectComposer multisampling={4}>
      <primitive object={bloom} />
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
  /** Cartes du tirage, visibles dans la capsule et à sa sortie. 0 : la grille
   *  a pris le relais. */
  cardCount?: number
  /** Ralenti de toute la chorégraphie gsap (1 = vitesse normale), pour régler
   *  la séquence à l'œil : labo capsule et sélecteur de dev du tirage. */
  timeScale?: number
  /** Prépare la scène sans rien jouer, puis prévient (CapsulePrewarm). */
  onWarm?: () => void
}

export function CapsuleStage({
  teaseTier,
  onBurst,
  capsuleKind = 'classic',
  cardCount = 1,
  timeScale = 1,
  onWarm,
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

  const [tuning, setTuning] = useState(DEFAULT_TUNING)

  return (
    <>
      {TuningPanel && (
        <Suspense fallback={null}>
          <TuningPanel onChange={setTuning} />
        </Suspense>
      )}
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
          onWarm={onWarm}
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
