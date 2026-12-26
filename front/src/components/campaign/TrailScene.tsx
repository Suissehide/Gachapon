import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { memo, useCallback, useEffect, useLayoutEffect, useRef } from 'react'

import type { CampaignStage } from '../../api/campaign.api.ts'
import { useCanvasContextRecovery } from '../../hooks/useCanvasContextRecovery.ts'
import { themeOf } from '../battle/grid/boardThemes.ts'
import { CAM_LOOK, viewOf } from '../battle/grid/framing.ts'
import { Pace } from '../battle/grid/Pace.tsx'
import { Tile, useTileMaterials } from '../battle/grid/scenery/BoardTiles.tsx'
import { Scenery } from '../battle/grid/scenery/Scenery.tsx'
import { useGraphics } from '../battle/grid/useGraphics.ts'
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
  const { tier, dpr, onSlow } = useGraphics()
  // En mode léger, le sentier est une image fixe : rien n'est redessiné.
  const still = tier === 'light'
  const theme = themeOf(themeId)
  const { zoom, lift } = layout
  const view = useCallback(
    (width: number, height: number) => viewOf(width, height, zoom, lift),
    [zoom, lift],
  )
  return (
    <Canvas
      key={`${canvasKey}-${tier}`}
      ref={canvasRef}
      orthographic
      flat
      shadows
      // L’arrivée agrandit la page un instant : on mesure sans cet effet.
      resize={{ offsetSize: true }}
      // Une seule image à dessiner : elle peut rester nette.
      dpr={still ? [1, 1.5] : dpr}
      frameloop={still ? 'demand' : 'always'}
      camera={{ position: [...TRAIL_EYE], near: 0.1, far: 120 + TRAIL_BACK }}
      style={{ position: 'absolute', inset: 0, background: theme.haze }}
    >
      {!still && <Pace onSlow={onSlow} />}
      <TrailCamera layout={layout} />
      <Scenery
        key={`${chapter}-${layout.reach}`}
        board={{ id: `trail-${chapter}`, obstacles: [] }}
        theme={theme}
        land={layout.land}
        holes={NO_HOLES}
        reach={layout.reach}
        view={view}
        tier={tier}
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
  const invalidate = useThree((s) => s.invalidate)
  // `size` : r3f recadre la caméra quand le canevas change de taille.
  // biome-ignore lint/correctness/useExhaustiveDependencies: voir ci-dessus
  useLayoutEffect(() => {
    camera.position.set(...TRAIL_EYE)
    camera.zoom = zoom
    camera.lookAt(...CAM_LOOK)
    camera.translateY(lift / zoom)
    camera.translateZ(TRAIL_BACK)
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, zoom, lift, size, invalidate])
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
  useFrame(({ invalidate }) => {
    if (++frames.current === 3) {
      done.current()
    } else if (frames.current < 3) {
      invalidate()
    }
  })
  return null
}
