// La page photographiée par render.mjs : le continent, un nuage (`?cloud=n`), ou
// un carreau de mer qui se répète (`?sea`). Deux autres vues servent aux chapitres
// verrouillés : les terres seules (`?land`), et à qui est chaque pixel (`?owners`).
import { Canvas } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  type BufferGeometry,
  InstancedBufferAttribute,
  type InstancedMesh,
  type Material,
  Object3D,
  Plane,
  ShaderMaterial,
  Vector3,
} from 'three'

import { themeOf } from '../../src/components/battle/grid/boardThemes.ts'
import { Actors } from '../../src/components/battle/grid/scenery/Life.tsx'
import {
  groundedMaterial,
  liquidMaterial,
  sceneTime,
} from '../../src/components/battle/grid/scenery/materials.ts'
import type { Actor } from '../../src/components/battle/grid/scenery/life.ts'
import { fbm, hash } from '../../src/components/battle/grid/scenery/noise.ts'
import { cumulus } from '../../src/components/battle/grid/scenery/vapour.ts'
import {
  borders,
  CENTERS,
  ground,
  NODES,
  planting,
  SEA,
  OFFING,
  type Planted,
  terrain,
  THEMES,
} from './worldgen.ts'

const query = new URLSearchParams(location.search)
const cloud = query.get('cloud')
const owners = query.has('owners')
const W = window.innerWidth
const H = window.innerHeight
/** Pixels par unité, et hauteur du sol au centre de l'image. */
const ZOOM = cloud ? W / 5.4 : W / 100
const [RISE, RUN] = (() => {
  const far = Math.hypot(17, 20, 20)
  return [17 / far, Math.hypot(20, 20) / far]
})()
const DEPTH = 0
/** Un point du monde, en fractions de l'image. */
const project = (u: number, d: number, y: number) =>
  [
    0.5 + (u * ZOOM) / W,
    0.5 - (((d - DEPTH) * RISE + (y - 1) * RUN) * ZOOM) / H,
  ].map((v) => Math.round(v * 1e4) / 1e4)

const dummy = new Object3D()
function Grove({
  geometry,
  material,
  at,
  shadow,
}: {
  geometry: BufferGeometry
  material: Material
  at: Planted[]
  shadow: boolean
}) {
  const mesh = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    at.forEach(([x, y, z, turn, size], i) => {
      dummy.position.set(x, y, z)
      dummy.rotation.set(0, turn, 0)
      dummy.scale.setScalar(size)
      dummy.updateMatrix()
      mesh.current?.setMatrixAt(i, dummy.matrix)
    })
    mesh.current?.geometry.setAttribute(
      'owner',
      new InstancedBufferAttribute(new Float32Array(at.map((a) => a[5])), 1),
    )
  }, [at])
  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, material, at.length]}
      castShadow={shadow}
      receiveShadow
      frustumCulled={false}
    />
  )
}

const SEA_COLORS = { shallow: '#7fdcdc', deep: '#2a86b8', glint: '#f4ffff' }

/**
 * La mer du rivage, selon la distance à la terre : un ourlet d'écume, un lagon,
 * deux rides qui s'en vont, puis rien, là où le carreau de mer continue.
 */
function coastWater(): ShaderMaterial {
  const water = liquidMaterial('water', SEA_COLORS)
  water.fragmentShader = `
    uniform sampler2D uNoise;
    uniform vec3 uShallow;
    uniform vec3 uDeep;
    uniform vec3 uGlint;
    varying float vDepth;
    varying vec2 vWorld;
    void main() {
      float swell = texture2D(uNoise, vWorld * 0.05).r - 0.5;
      float fray = texture2D(uNoise, vWorld * 0.16).r - 0.5;
      float off = max(0.0, vDepth + fray * 0.34 * smoothstep(0.0, 0.4, vDepth));
      float reach = off + swell * 1.6 * smoothstep(0.3, 2.0, off);
      vec3 lagoon = mix(uShallow, uGlint, 0.28);
      vec3 color = mix(lagoon, uShallow, smoothstep(0.35, 0.75, reach));
      color = mix(color, mix(uShallow, uDeep, 0.42), smoothstep(1.0, 1.75, reach));
      color = mix(color, uDeep, smoothstep(1.9, 4.2, reach));
      vec2 bend = vec2(swell + 0.5) * 0.35;
      float a = texture2D(uNoise, vWorld * 0.075 + bend).b;
      float b = texture2D(uNoise, vWorld * 0.11 - bend).b;
      color += uGlint * pow(1.0 - min(a, b), 9.0) * 0.16;
      float broken = texture2D(uNoise, vWorld * 0.11 + 0.3).r;
      float near = smoothstep(0.075, 0.045, abs(off - 0.62)) * smoothstep(0.4, 0.47, broken);
      float away = smoothstep(0.06, 0.035, abs(off - 1.18)) * smoothstep(0.52, 0.58, broken);
      float foam = smoothstep(0.27, 0.21, off + fray * 0.22);
      color = mix(color, uGlint, max(foam, max(near * 0.75, away * 0.5)));
      float alpha = smoothstep(${OFFING.toFixed(1)}, 2.6, vDepth);
      gl_FragColor = vec4(color, alpha);
      #include <colorspace_fragment>
    }`
  return water
}

/** Le sol s'arrête à la mer : sous elle, rien ne cacherait le fond de page. */
function drySoil() {
  const soil = groundedMaterial('#ffffff', { grain: 0.16, painted: true })
  soil.clippingPlanes = [new Plane(new Vector3(0, 1, 0), 0.02 - SEA)]
  return soil
}

/**
 * Peint chaque pixel du rang de son chapitre, que render.mjs relit. Le vert
 * marque les monuments.
 */
function ownerMaterial(chapter?: number, monument = false) {
  return new ShaderMaterial({
    vertexShader: `
      ${chapter === undefined ? 'attribute float owner;' : ''}
      flat varying float vOwner;
      void main() {
        vOwner = ${chapter === undefined ? 'owner' : chapter.toFixed(1)};
        vec4 at = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          at = instanceMatrix * at;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * at;
      }`,
    fragmentShader: `
      flat varying float vOwner;
      void main() {
        gl_FragColor = vec4((vOwner + 1.0) * ${OWNER_STEP}.0 / 255.0, ${monument ? '1.0' : '0.0'}, 0.0, 1.0);
      }`,
  })
}
/** Écart de gris entre deux chapitres (aussi dans render.mjs). */
const OWNER_STEP = 10

/** Une feuille de papier ancien, répétable. */
function drawPaper(canvas: HTMLCanvasElement) {
  const size = 512
  canvas.width = canvas.height = size
  const pen = canvas.getContext('2d')
  if (!pen) {
    return
  }
  const sheet = pen.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const stain = fbm((x / size) * 3, (y / size) * 3, 4, 3) - 0.5
      const fibre = fbm((x / size) * 90, (y / size) * 30, 2, 30) - 0.5
      const speck = hash(x, y) - 0.5
      const light = 1 + stain * 0.17 + fibre * 0.045 + speck * 0.022
      const warm = 1 + stain * 0.1
      sheet.data.set(
        [240 * light, 227 * light * warm ** 0.3, 196 * light * warm, 255],
        (y * size + x) * 4,
      )
    }
  }
  pen.putImageData(sheet, 0, 0)
  Object.assign(window, { mapReady: true })
}

/** Largeur du carreau de mer, en unités du monde (aussi dans `WorldMap`). */
const SEA_SPAN = 80

/** Le large, répétable : le bruit y est lu un nombre entier de fois. */
function SeaTile() {
  const material = useMemo(() => {
    const water = liquidMaterial('water', SEA_COLORS)
    water.vertexShader = `
      varying vec2 vAt;
      void main() {
        vAt = uv;
        gl_Position = vec4(position.xy * 2.0, 0.0, 1.0);
      }`
    water.fragmentShader = `
      uniform sampler2D uNoise;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uGlint;
      varying vec2 vAt;
      void main() {
        float swell = texture2D(uNoise, vAt * 4.0).r;
        vec2 bend = vec2(swell) * 0.35;
        float a = texture2D(uNoise, vAt * 6.0 + bend).b;
        float b = texture2D(uNoise, vAt * 9.0 - bend).b;
        float web = pow(1.0 - min(a, b), 9.0);
        vec3 color = mix(uShallow, uDeep, smoothstep(0.0, 1.0, 1.0 + (swell - 0.5) * 0.3));
        color += uGlint * web * 0.07 * (0.4 + swell);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`
    return water
  }, [])
  return (
    <mesh material={material} frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  )
}

function World() {
  const { land, plants, mats } = useMemo(
    () => ({
      land: terrain(),
      plants: planting(),
      mats: {
        soil: drySoil(),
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
        sea: coastWater(),
      },
    }),
    [],
  )
  if (owners) {
    const planted = ownerMaterial()
    const soil = ownerMaterial()
    soil.clipping = true
    soil.clippingPlanes = mats.soil.clippingPlanes
    soil.vertexShader = soil.vertexShader
      .replace('void main', '#include <clipping_planes_pars_vertex>\nvoid main')
      .replace(
        /gl_Position = .*;/,
        'vec4 mvPosition = modelViewMatrix * at; gl_Position = projectionMatrix * mvPosition;\n#include <clipping_planes_vertex>',
      )
    soil.fragmentShader = soil.fragmentShader
      .replace('void main', '#include <clipping_planes_pars_fragment>\nvoid main')
      .replace('gl_FragColor', '#include <clipping_planes_fragment>\ngl_FragColor')
    return (
      <>
        <mesh geometry={land.soil} material={soil} />
        {land.pools.map(({ chapter, geometry }) => (
          <mesh
            key={geometry.uuid}
            geometry={geometry}
            material={ownerMaterial(chapter)}
          />
        ))}
        {[
          ...land.reefs,
          ...plants.groves.map(([{ geometry }, at]) => ({ geometry, at })),
        ].map(({ geometry, at }) => (
          <Grove
            key={geometry.uuid}
            geometry={geometry}
            material={planted}
            at={at}
            shadow={false}
          />
        ))}
        {plants.landmarks.map(({ model, at, size, turn }, i) => (
          <mesh
            key={at.join()}
            geometry={model.geometry}
            material={ownerMaterial(i, true)}
            position={at}
            rotation-y={turn}
            scale={size}
          />
        ))}
      </>
    )
  }
  return (
    <>
      <mesh geometry={land.soil} material={mats.soil} castShadow receiveShadow />
      {!query.has('land') && (
        <mesh geometry={land.sea} material={mats.sea} />
      )}
      {land.reefs.map(({ geometry, at }) => (
        <Grove
          key={geometry.uuid}
          geometry={geometry}
          material={mats.still}
          at={at}
          shadow
        />
      ))}
      {land.pools.map(({ id, geometry }) => (
        <mesh
          key={geometry.uuid}
          geometry={geometry}
          material={liquidMaterial(themeOf(id).liquid, themeOf(id).liquidColors)}
        />
      ))}
      {plants.groves.map(([model, at]) => (
        <Grove
          key={model.geometry.uuid}
          geometry={model.geometry}
          material={model.molten ? mats.molten : mats.still}
          at={at}
          shadow={model.height > 0.35}
        />
      ))}
      {plants.landmarks.map(({ model, at, size, turn }) => (
        <group key={at.join()} position={at} rotation-y={turn} scale={size}>
          <mesh
            geometry={model.geometry}
            material={model.molten ? mats.molten : mats.still}
            castShadow
            receiveShadow
          />
          {/* Un faisceau s'ajoute à son fond : ici, il n'y en a pas. */}
          {model.moving && <Actors actors={model.moving.filter((a) => !a.beam)} />}
        </group>
      ))}
    </>
  )
}

/** Les nuages de l'ascension des tours, un par image, tournés vers la vue. */
const SHAPES = [3, 7, 11, 14]
function Cloud({ seed }: { seed: number }) {
  const actors = useMemo(
    (): Actor[] => [
      {
        id: 'cloud',
        count: 1,
        puff: true,
        parts: [
          {
            geometry: cumulus(seed, {
              color: '#d5e6f2',
              top: '#ffffff',
              glow: 0.14,
            }),
          },
        ],
        pose: (_, __, out) => {
          out.x = out.z = 0
          out.y = 0.55
        },
      },
    ],
    [seed],
  )
  return (
    <group rotation-y={-Math.PI / 4}>
      <Actors actors={actors} />
    </group>
  )
}

sceneTime.value = 3
const labels = CENTERS.map(([u, d], i) =>
  project(u, d, Math.max(ground(u, d), -0.3) + (THEMES[i] === 'sand' ? 3.4 : 4.3)),
)
Object.assign(window, {
  mapData: {
    sea: [SEA_SPAN / 100, (SEA_SPAN / 100) * RISE],
    labels,
    feet: CENTERS.map(([u, d]) => project(u, d, Math.max(ground(u, d), -0.3))),
    borders: owners
      ? borders().map(([u, d, y]) => project(u, d, y))
      : undefined,
    nodes: NODES.map(([u, d]) => project(u, d, Math.max(ground(u, d), SEA))),
  },
})

const root = document.getElementById('root')
if (root && query.has('paper')) {
  const sheet = document.createElement('canvas')
  root.append(sheet)
  drawPaper(sheet)
  // render.mjs attend quelques images avant de photographier.
  const tick = () => requestAnimationFrame(tick)
  tick()
} else if (root) {
  createRoot(root).render(
    <Canvas
      orthographic
      flat
      shadows
      gl={{ alpha: true, antialias: !owners }}
      dpr={window.devicePixelRatio}
      camera={{ position: [-60, 52, 60], zoom: ZOOM, near: 0.1, far: 400 }}
      onCreated={({ camera, gl }) => {
        gl.localClippingEnabled = true
        camera.lookAt(0, 1, 0)
        Object.assign(window, { mapReady: true })
      }}
    >
      <hemisphereLight args={['#eaf4ff', '#8a8070', 1.7]} />
      <directionalLight
        position={[-36, 60, 4]}
        intensity={2.5}
        color="#fff2d8"
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-camera-left={-55}
        shadow-camera-right={55}
        shadow-camera-top={55}
        shadow-camera-bottom={-55}
        shadow-camera-far={200}
        shadow-normalBias={0.05}
      />
      {cloud ? <Cloud seed={SHAPES[Number(cloud) - 1]} /> : query.has('sea') ? <SeaTile /> : <World />}
    </Canvas>,
  )
}
