// La tour en 3D. Le canevas garde la taille de la vue : c'est la caméra qui
// monte avec le défilement, et les étiquettes HTML bougent dans la même image.
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import {
  memo,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react'
import type { BufferGeometry } from 'three'

import type { TowerFloorStatus } from '../../api/tower.api.ts'
import { useCanvasContextRecovery } from '../../hooks/useCanvasContextRecovery.ts'
import { type BoardTheme, themeOf } from '../battle/grid/boardThemes.ts'
import { CAM_LOOK, CAM_POS, viewOf } from '../battle/grid/framing.ts'
import { Pace } from '../battle/grid/Pace.tsx'
import type { Tier } from '../battle/grid/quality.ts'
import { Tile, useTileMaterials } from '../battle/grid/scenery/BoardTiles.tsx'
import { Actors } from '../battle/grid/scenery/Life.tsx'
import { groundedMaterial } from '../battle/grid/scenery/materials.ts'
import { fuse, modelAt } from '../battle/grid/scenery/modeling.ts'
import { Scenery } from '../battle/grid/scenery/Scenery.tsx'
import { STILL } from '../battle/grid/scenery/StillShadows.tsx'
import { useGraphics } from '../battle/grid/useGraphics.ts'
import {
  cloudBank,
  flight,
  SPAN,
  SPIRE_FOOT,
  SPIRES,
} from './architecture/kit.ts'
import { architectureOf } from './architectures.ts'
import {
  type ClimbLayout,
  cameraLift,
  FACING,
  LEDGE,
  landings,
  roofOf,
  storeys,
  YARD,
  YARD_REACH,
} from './climbLayout.ts'

/** Reculée : le bas de la vue reste devant elle, du parvis au toit. */
const BACK = 40
/** Distance de la caméra au pied de la tour. */
const FOOT = 73
/** Le sol fond dans la brume derrière la tour, puis n'est plus dessiné. */
const VISTA = { fog: [FOOT + 5, FOOT + 15], sun: 4.5 } as const
const FAR = FOOT + 17

/** Teinte d'un palier selon son état ; verrouillé, celle du décor. */
const TILE_COLOR = { cleared: '#f7dfa3', current: '#fbb03b' } as const

const NO_HOLES: [number, number][] = []

function ClimbScene({
  theme: themeId,
  floors,
  layout,
  scroller,
  onMove,
  onReady,
}: {
  theme: string
  floors: readonly TowerFloorStatus[]
  layout: ClimbLayout
  scroller: RefObject<HTMLElement | null>
  /** Appelé avant chaque image : à la page de suivre la caméra. */
  onMove: () => void
  /** Appelé une fois la tour réellement dessinée. */
  onReady: () => void
}) {
  const { canvasKey, canvasRef } = useCanvasContextRecovery()
  const { tier, dpr, onSlow } = useGraphics()
  // En mode léger, la tour n'est redessinée que quand on défile.
  const still = tier === 'light'
  const theme = themeOf(themeId)
  // Du parvis, tout en bas du parcours, jusqu'au toit.
  const view = useCallback(
    (width: number, height: number) => {
      const foot = cameraLift(layout, layout.height - height, height)
      return {
        ...viewOf(width, height, layout.zoom, foot * layout.zoom),
        top: Number.POSITIVE_INFINITY,
      }
    },
    [layout],
  )
  return (
    <Canvas
      key={`${canvasKey}-${tier}`}
      ref={canvasRef}
      orthographic
      flat
      shadows
      resize={{ offsetSize: true }}
      dpr={dpr}
      frameloop={still ? 'demand' : 'always'}
      camera={{ position: [...CAM_POS], near: 0.1, far: FAR }}
      style={{ position: 'absolute', inset: 0 }}
    >
      {!still && <Pace onSlow={onSlow} />}
      <ClimbCamera layout={layout} scroller={scroller} onMove={onMove} />
      <Scenery
        board={{ id: `tower-${theme.id}`, obstacles: [] }}
        theme={theme}
        land={YARD}
        holes={NO_HOLES}
        reach={YARD_REACH}
        vista={VISTA}
        view={view}
        tier={tier}
      />
      <group rotation-y={FACING}>
        <Tower theme={theme} floors={floors} tier={tier} />
      </group>
      <Drawn onReady={onReady} />
    </Canvas>
  )
}

/** Un détail de la page ne doit pas repasser par la scène. */
export default memo(ClimbScene)

function ClimbCamera({
  layout,
  scroller,
  onMove,
}: {
  layout: ClimbLayout
  scroller: RefObject<HTMLElement | null>
  onMove: () => void
}) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)
  // `size` : r3f recadre la caméra quand le canevas change de taille.
  // biome-ignore lint/correctness/useExhaustiveDependencies: voir ci-dessus
  useLayoutEffect(() => {
    camera.zoom = layout.zoom
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, layout, size, invalidate])
  // Sans effet quand la scène tourne déjà en continu.
  useEffect(() => {
    const el = scroller.current
    const redraw = () => invalidate()
    el?.addEventListener('scroll', redraw, { passive: true })
    return () => el?.removeEventListener('scroll', redraw)
  }, [scroller, invalidate])
  useFrame(() => {
    onMove()
    camera.position.set(...CAM_POS)
    camera.lookAt(...CAM_LOOK)
    camera.translateY(
      cameraLift(layout, scroller.current?.scrollTop ?? 0, size.height),
    )
    camera.translateZ(BACK)
  })
  return null
}

type Piece = { geometry: BufferGeometry; at: [number, number, number] }

function Tower({
  theme,
  floors,
  tier,
}: {
  theme: BoardTheme
  floors: readonly TowerFloorStatus[]
  tier: Tier
}) {
  const count = floors.length
  const made = useMemo(() => {
    const design = architectureOf(theme.id)
    const tiers = storeys(count)
    const top = roofOf(count)
    const fine = tier === 'full'
    const build = (parts: () => BufferGeometry[]) =>
      modelAt(fine, () => fuse(parts()))
    const body: Piece[] = [
      { geometry: build(design.porch), at: [0, 0, 0] },
      ...Array.from(
        { length: tiers },
        (_, k): Piece => ({
          geometry: build(() => design.storey(k)),
          at: [0, k * SPAN, 0],
        }),
      ),
      { geometry: build(design.crown), at: [0, top, 0] },
      ...SPIRES.map(
        ([u, d, h], i): Piece => ({
          geometry: modelAt(false, () => fuse(design.spire(h, i + 1))),
          at: [u, SPIRE_FOOT, -d],
        }),
      ),
    ]
    return {
      body,
      flights: {
        left: build(() => [flight(design, -1)]),
        right: build(() => [flight(design, 1)]),
      },
      ledge: build(design.ledge),
      lit: build(() => design.lamp(true)),
      dark: build(() => design.lamp(false)),
      actors: modelAt(false, () => [
        ...design.life(top).filter((a) => tier !== 'light' || a.fixture),
        ...cloudBank(top, design.cloud),
      ]),
      stone: groundedMaterial('#ffffff', {
        grain: 0.13,
        scale: 0.4,
        painted: true,
      }),
    }
  }, [theme, count, tier])
  useEffect(
    () => () => {
      for (const { geometry } of made.body) {
        geometry.dispose()
      }
      made.flights.left.dispose()
      made.flights.right.dispose()
      made.ledge.dispose()
      made.lit.dispose()
      made.dark.dispose()
      made.stone.dispose()
      for (const actor of made.actors) {
        for (const part of actor.parts) {
          part.geometry.dispose()
        }
      }
    },
    [made],
  )
  const materialOf = useTileMaterials(theme)
  const steps = useMemo(() => landings(count), [count])
  return (
    <>
      {made.body.map(({ geometry, at }) => (
        <Still
          key={geometry.uuid}
          geometry={geometry}
          material={made.stone}
          position={at}
        />
      ))}
      {steps.map(({ angle, y }, i) => {
        const state = floors[i]
        const side = angle < 0 ? 'left' : 'right'
        return (
          <group key={y}>
            {i < count - 1 && (
              <Still
                geometry={made.flights[side]}
                material={made.stone}
                position={[0, y, 0]}
              />
            )}
            <group
              position={[Math.sin(angle) * LEDGE, y, Math.cos(angle) * LEDGE]}
              rotation-y={angle}
            >
              <Still geometry={made.ledge} material={made.stone} />
              <Still
                geometry={state === 'locked' ? made.dark : made.lit}
                material={made.stone}
                position={[angle < 0 ? -0.86 : 0.86, 0, 0.42]}
              />
              <Tile
                spot={ORIGIN}
                color={state === 'locked' ? theme.tile : TILE_COLOR[state]}
                tone={2}
                materialOf={materialOf}
              />
            </group>
          </group>
        )
      })}
      <FirstSteps
        design={theme.id}
        fine={tier === 'full'}
        material={made.stone}
      />
      <Actors actors={made.actors} />
    </>
  )
}

const ORIGIN: [number, number] = [0, 0]

/** Les marches qui mènent du parvis au premier palier. */
function FirstSteps({
  design,
  fine,
  material,
}: {
  design: string
  fine: boolean
  material: ReturnType<typeof groundedMaterial>
}) {
  const geometry = useMemo(() => {
    const { tread } = architectureOf(design)
    const n = 7
    return modelAt(fine, () =>
      fuse(
        Array.from({ length: n }, (_, i) => {
          const t = (i + 0.5) / n
          const [{ angle, y }] = landings(1)
          return tread(i).map((g) =>
            g
              .rotateY(Math.PI / 2)
              .scale(1.35, 1, 1)
              .translate(0, t * (y - 0.05), LEDGE + 0.95 + (1 - t) * 1.9)
              .rotateY(angle + (1 - t) * 0.12),
          )
        }).flat(),
      ),
    )
  }, [design, fine])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <Still geometry={geometry} material={material} />
}

function Still({
  geometry,
  material,
  position,
}: {
  geometry: BufferGeometry
  material: ReturnType<typeof groundedMaterial>
  position?: [number, number, number]
}) {
  return (
    <mesh
      geometry={geometry}
      material={material}
      position={position}
      dispose={null}
      userData={STILL}
      receiveShadow
      raycast={() => null}
    />
  )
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
