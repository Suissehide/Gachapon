import { Canvas, useFrame, useThree } from '@react-three/fiber'
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import type { CampaignStage } from '../../api/campaign.api.ts'
import { useCanvasContextRecovery } from '../../hooks/useCanvasContextRecovery.ts'
import { themeOf } from '../battle/grid/boardThemes.ts'
import { CAM_LOOK } from '../battle/grid/framing.ts'
import { Pace } from '../battle/grid/Pace.tsx'
import { SHARPNESS } from '../battle/grid/quality.ts'
import { Tile, useTileMaterials } from '../battle/grid/scenery/BoardTiles.tsx'
import { Scenery } from '../battle/grid/scenery/Scenery.tsx'
import { TRAIL_BACK, TRAIL_EYE, type TrailLayout } from './trailLayout.ts'

/** Teinte d'une case selon l'état du niveau ; verrouillée, celle du décor. */
const TILE_COLOR = {
  cleared: '#f7dfa3',
  current: '#fbb03b',
  wanderer: '#b9a2f8',
} as const

/** Le décor animé d'un chapitre, avec une case par niveau. */
function TrailScene({
  chapter,
  theme: themeId,
  stages,
  wandererStage,
  layout,
  onReady,
}: {
  chapter: number
  theme: string
  stages: CampaignStage[]
  wandererStage: string | null
  layout: TrailLayout
  /** Appelé une fois le décor réellement dessiné. */
  onReady: () => void
}) {
  const { canvasKey, canvasRef } = useCanvasContextRecovery()
  const [step, setStep] = useState(0)
  const onSlow = useCallback(
    () => setStep((s) => Math.min(s + 1, SHARPNESS.length - 1)),
    [],
  )
  const theme = themeOf(themeId)
  return (
    <Canvas
      key={canvasKey}
      ref={canvasRef}
      orthographic
      flat
      shadows
      // L’arrivée agrandit la page un instant : on mesure sans cet effet.
      resize={{ offsetSize: true }}
      dpr={[Math.min(1, SHARPNESS[step]), SHARPNESS[step]]}
      camera={{ position: [...TRAIL_EYE], near: 0.1, far: 120 + TRAIL_BACK }}
      style={{ position: 'absolute', inset: 0, background: theme.haze }}
    >
      <Pace onSlow={onSlow} />
      <TrailCamera layout={layout} />
      <Scenery
        key={`${chapter}-${layout.reach}`}
        board={{ id: `trail-${chapter}`, obstacles: [] }}
        theme={theme}
        land={layout.land}
        holes={NO_HOLES}
        reach={layout.reach}
      />
      <Steps
        theme={theme}
        stages={stages}
        wandererStage={wandererStage}
        layout={layout}
      />
      <Drawn key={`drawn-${chapter}`} onReady={onReady} />
    </Canvas>
  )
}

/** Le décompte de la page ne doit pas repasser par la scène. */
export default memo(TrailScene)

const NO_HOLES: [number, number][] = []

function TrailCamera({ layout: { zoom, lift } }: { layout: TrailLayout }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  // `size` : r3f recadre la caméra quand le canevas change de taille.
  // biome-ignore lint/correctness/useExhaustiveDependencies: voir ci-dessus
  useLayoutEffect(() => {
    camera.position.set(...TRAIL_EYE)
    camera.zoom = zoom
    camera.lookAt(...CAM_LOOK)
    camera.translateY(lift / zoom)
    camera.translateZ(TRAIL_BACK)
    camera.updateProjectionMatrix()
  }, [camera, zoom, lift, size])
  return null
}

function Steps({
  theme,
  stages,
  wandererStage,
  layout,
}: {
  theme: ReturnType<typeof themeOf>
  stages: CampaignStage[]
  wandererStage: string | null
  layout: TrailLayout
}) {
  const materialOf = useTileMaterials(theme)
  return layout.land.map((spot, i) => {
    const stage = stages[i]
    if (!stage) {
      return null
    }
    const state = stage.id === wandererStage ? 'wanderer' : stage.status
    return (
      <Tile
        key={stage.id}
        spot={spot}
        color={state === 'locked' ? theme.tile : TILE_COLOR[state]}
        tone={2}
        materialOf={materialOf}
      />
    )
  })
}

/** Laisse passer les premières images, qui compilent les matériaux. */
function Drawn({ onReady }: { onReady: () => void }) {
  const frames = useRef(0)
  const done = useRef(onReady)
  useEffect(() => {
    done.current = onReady
  }, [onReady])
  useFrame(() => {
    if (++frames.current === 3) {
      done.current()
    }
  })
  return null
}
