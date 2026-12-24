// Le décor d'un plateau : relief, nappe, végétation et particules. Tout est
// bâti une fois par plateau, fondu en quelques appels de dessin.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import {
  BufferGeometry,
  Color,
  type DirectionalLight,
  Float32BufferAttribute,
  type InstancedMesh,
  type Material,
  NormalBlending,
  Object3D,
  ShaderMaterial,
} from 'three'

import type { GridBoard } from '../../../../api/combat.api.ts'
import type { BoardTheme } from '../boardThemes.ts'
import { framing } from '../framing.ts'
import type { Tier } from '../quality.ts'
import { Actors, Life, Mist } from './Life.tsx'
import { landmarkSpot, type Planting, plant } from './layout.ts'
import {
  groundedMaterial,
  LIGHT_BLENDING,
  liquidMaterial,
  sceneClouds,
  sceneTime,
} from './materials.ts'
import { seeded } from './noise.ts'
import { propsOf } from './props.ts'
import { STILL, StillShadows } from './StillShadows.tsx'
import {
  buildTerrain,
  groundOf,
  LIGHT_STEPS,
  LIQUID_TOP,
  SIMPLE_STEPS,
  type Spot,
} from './terrain.ts'

/** Profondeur du plateau vu de la caméra, là où la brume peut commencer. */
const HAZE_START = 74

type Vec3 = [number, number, number]
const SUN: Vec3 = [-9, 15, 1]

/** Part du retard que l'horloge du décor rattrape à chaque image. */
const CATCH_UP = 0.2

/** Mailles du terrain ; toutes si omis. */
const STEPS = { full: undefined, simple: SIMPLE_STEPS, light: LIGHT_STEPS }

const reducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function Scenery({
  board,
  theme,
  land,
  holes,
  reach,
  vista,
  tier,
}: {
  board: GridBoard
  theme: BoardTheme
  /** Les cases du terrain, obstacles compris. */
  land: Spot[]
  /** Les vides dessinés en creux. */
  holes: Spot[]
  /** Rayon du terrain. */
  reach: number
  /**
   * Pour une scène plus haute que large : où la brume avale le sol, et le recul
   * du soleil, qui doit rester au-dessus de tout. À garder stable.
   */
  vista?: { fog: readonly [number, number]; sun: number }
  tier: Tier
}) {
  const scene = useMemo(() => {
    const ground = groundOf(
      theme,
      land,
      holes,
      seeded(board.id)() * 50,
      landmarkSpot(land, reach),
      reach,
    )
    return {
      world: { board: board.id, theme, land, reach, ground },
      ...buildTerrain(theme, ground, land, reach, STEPS[tier]),
      plantings: plant(
        board,
        theme,
        propsOf(theme.id),
        ground,
        land,
        reach,
        tier,
      ),
      soilMaterial: groundedMaterial('#ffffff', {
        grain: theme.rock === undefined ? 0.2 : 0.06,
        painted: true,
        caustics: theme.caustics,
        ...(theme.rock !== undefined && {
          rock: { ...theme, level: LIQUID_TOP, glow: theme.rock },
        }),
      }),
      liquidMaterial: liquidMaterial(theme.liquid, theme.liquidColors),
      still: groundedMaterial('#ffffff', {
        grain: 0.13,
        scale: 0.4,
        painted: true,
      }),
      molten: groundedMaterial('#ffffff', {
        grain: 0.05,
        painted: true,
        molten: true,
      }),
      swaying: groundedMaterial('#ffffff', {
        grain: 0.13,
        scale: 0.4,
        painted: true,
        sway: 0.018,
      }),
      floating: groundedMaterial('#ffffff', {
        grain: 0.13,
        scale: 0.4,
        painted: true,
        afloat: true,
      }),
    }
  }, [board, theme, land, holes, reach, tier])
  useEffect(
    () => () => {
      scene.soil.dispose()
      scene.liquid.dispose()
      scene.soilMaterial.dispose()
      scene.liquidMaterial.dispose()
      scene.still.dispose()
      scene.molten.dispose()
      scene.swaying.dispose()
      scene.floating.dispose()
    },
    [scene],
  )

  useLayoutEffect(() => {
    sceneClouds.value = theme.clouds
  }, [theme])

  const sunlight = useRef<DirectionalLight>(null)
  const calm = useMemo(reducedMotion, [])
  // La durée mesurée d'une image tremble d'une milliseconde ou deux, assez pour
  // qu'un mouvement lent saccade : l'horloge rattrape son retard en douceur.
  const late = useRef(0)
  // Une scène redessinée à la demande est une image fixe.
  const frozen = useThree((s) => s.frameloop) === 'demand'
  useFrame((_, dt) => {
    if (!(calm || frozen)) {
      late.current += Math.min(dt, 0.1)
      const step = late.current * CATCH_UP
      sceneTime.value += step
      late.current -= step
    }
  })

  const { sun, sky } = theme
  return (
    <>
      <fog
        attach="fog"
        args={[
          theme.haze,
          ...(vista?.fog ??
            ([HAZE_START + reach, HAZE_START + reach + 30] as const)),
        ]}
      />
      <hemisphereLight args={[sky.above, sky.below, sky.power]} />
      <directionalLight
        ref={sunlight}
        position={SUN.map((v) => v * (vista?.sun ?? 1)) as Vec3}
        color={sun.color}
        intensity={sun.power}
        castShadow
        shadow-mapSize={tier === 'full' ? [2048, 2048] : [1024, 1024]}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-normalBias={0.04}
        shadow-radius={5}
      />
      <StillShadows
        light={sunlight}
        scenery={scene}
        movers={tier !== 'light'}
      />
      <mesh geometry={scene.soil} material={scene.soilMaterial} receiveShadow />
      <mesh geometry={scene.liquid} material={scene.liquidMaterial} />
      {scene.plantings.map((planting) => (
        <Grove
          key={`${planting.model.geometry.uuid}-${planting.far}`}
          planting={planting}
          reach={reach}
          material={
            propsOf(theme.id).afloat?.includes(planting.model)
              ? scene.floating
              : planting.model.molten
                ? scene.molten
                : planting.model.sways
                  ? scene.swaying
                  : scene.still
          }
        />
      ))}
      {scene.plantings.map(({ model, at: [[x, y, z, turn, size]] }) =>
        model.moving ? (
          <group
            key={`moving-${model.geometry.uuid}`}
            position={[x, y, z]}
            rotation-y={turn}
            scale={size}
          >
            <Actors actors={model.moving} />
          </group>
        ) : null,
      )}
      {tier !== 'light' && <Life world={scene.world} />}
      {theme.mist && <Mist mist={theme.mist} reach={reach} />}
      {!frozen && <Particles theme={theme} reach={reach} />}
    </>
  )
}

const dummy = new Object3D()

/** Toutes les copies d'un modèle, en un seul appel de dessin. */
function Grove({
  planting: { model, far, at },
  reach,
  material,
}: {
  planting: Planting
  reach: number
  material: Material
}) {
  const mesh = useRef<InstancedMesh>(null)
  const size = useThree((state) => state.size)
  useLayoutEffect(() => {
    const m = mesh.current
    if (!m) {
      return
    }
    // La caméra ne tourne pas : seul ce qui entre dans le cadre est dessiné.
    const shown = framing(size.width, size.height, reach)
    const seen = at.filter(([x, , z, , scale]) =>
      shown(x, z, model.height * scale),
    )
    m.count = seen.length
    seen.forEach(([x, y, z, turn, scale], i) => {
      dummy.position.set(x, y, z)
      dummy.rotation.set(0, turn, 0)
      dummy.scale.setScalar(scale)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  }, [at, model, reach, size])
  // L'herbe et les cailloux sont trop petits pour que leur ombre se voie.
  const small = model.height < 0.35
  return (
    <instancedMesh
      ref={mesh}
      // La géométrie est gardée d'un combat à l'autre : r3f ne la libère pas.
      dispose={null}
      args={[(far && model.far) || model.geometry, material, at.length]}
      userData={small ? undefined : STILL}
      receiveShadow
      frustumCulled={false}
      raycast={() => null}
    />
  )
}

/** Pollen, neige, braises : des points qui dérivent en boucle au-dessus du décor. */
function Particles({ theme, reach }: { theme: BoardTheme; reach: number }) {
  const { motes } = theme
  const points = useMemo(() => {
    const geometry = new BufferGeometry()
    const seeds = Float32Array.from({ length: motes.count * 3 }, Math.random)
    geometry.setAttribute('position', new Float32BufferAttribute(seeds, 3))
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      ...(motes.glow ? LIGHT_BLENDING : { blending: NormalBlending }),
      uniforms: {
        uColor: { value: new Color(motes.color) },
        uScale: { value: 1 },
        uRise: { value: motes.rise },
        uDrift: { value: motes.drift },
        uSpread: { value: reach * 2.6 },
      },
      vertexShader: `
        uniform float uTime, uScale, uRise, uDrift, uSpread;
        varying float vFade;
        void main() {
          float tall = 6.0;
          float y = fract(position.y + uTime * uRise / tall);
          vec3 at = vec3(
            fract(position.x + uTime * uDrift / uSpread) - 0.5, 0.0,
            position.z - 0.5) * uSpread;
          at.x += sin(uTime * 0.7 + position.z * 40.0) * 0.4;
          at.y = y * tall - 0.4;
          vFade = smoothstep(0.0, 0.12, y) * smoothstep(1.0, 0.75, y);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
          gl_PointSize = uScale * (0.6 + fract(position.x * 17.0) * 0.8);
        }`,
      fragmentShader: `
        uniform vec3 uColor;
        varying float vFade;
        void main() {
          ${
            motes.rain
              ? `vec2 at = gl_PointCoord - 0.5;
          float along = dot(at, vec2(0.33, 0.944));
          float d = max(abs(dot(at, vec2(0.944, -0.33))) * 70.0, abs(along) * 2.1);`
              : 'float d = length(gl_PointCoord - 0.5) * 2.0;'
          }
          gl_FragColor = vec4(uColor, smoothstep(1.0, 0.25, d) * vFade * 0.85);
          #include <colorspace_fragment>
        }`,
    })
    material.uniforms.uTime = sceneTime
    return { geometry, material }
  }, [motes, reach])
  useEffect(
    () => () => {
      points.geometry.dispose()
      points.material.dispose()
    },
    [points],
  )
  useFrame(({ camera, viewport }) => {
    points.material.uniforms.uScale.value =
      motes.size * 2 * camera.zoom * viewport.dpr
  })
  return (
    <points
      geometry={points.geometry}
      material={points.material}
      renderOrder={2}
      frustumCulled={false}
      raycast={() => null}
    />
  )
}
