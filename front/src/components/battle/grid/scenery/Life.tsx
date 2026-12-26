// Dessine ce qui bouge : chaque acteur est placé à chaque image par `life.ts`.
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  type InstancedMesh,
  type Material,
  Matrix4,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
} from 'three'

import type { BoardTheme } from '../boardThemes.ts'
import { type Actor, lifeOf, type Pose, type World } from './life.ts'
import { groundedMaterial, sceneTime } from './materials.ts'
import { hash, noiseTexture } from './noise.ts'
import { flameMaterial, puffMaterial } from './vapour.ts'

const dummy = new Object3D()
// Le cap d'abord, puis le tangage et le roulis dans le repère du corps.
dummy.rotation.order = 'YXZ'
const beat = new Matrix4()
const pose: Pose = {
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  roll: 0,
  size: 1,
  flap: 0,
  veil: 1,
}

/**
 * Un rayon de lumière. Le noir de ses sommets est ce qui n'éclaire pas : il
 * devient de la transparence, et la teinte se voit même sur un ciel clair.
 */
function lightMaterial(): MeshBasicMaterial {
  const material = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  })
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float lit = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);
      diffuseColor = vec4(diffuseColor.rgb / max(lit, 1e-4), min(1.0, lit * 1.5));`,
    )
  }
  return material
}

const lookOf = (actor: Actor) => {
  if (actor.flame) {
    return 'flame'
  }
  if (actor.puff) {
    return 'puff'
  }
  if (actor.beam) {
    return 'light'
  }
  return actor.veiled ? 'ghostly' : 'painted'
}

export function Actors({ actors }: { actors: Actor[] }) {
  const made = useMemo(
    () => ({
      // Sans grain : il glisserait sur un modèle qui avance.
      painted: groundedMaterial('#ffffff', { grain: 0, painted: true }),
      ghostly: groundedMaterial('#ffffff', {
        grain: 0,
        painted: true,
        veiled: true,
      }),
      light: lightMaterial(),
      puff: puffMaterial(),
      flame: flameMaterial(),
    }),
    [],
  )
  useEffect(
    () => () => {
      for (const material of Object.values(made)) {
        material.dispose()
      }
    },
    [made],
  )
  return actors.map((actor) =>
    actor.count > 0 ? (
      <Troupe key={actor.id} actor={actor} material={made[lookOf(actor)]} />
    ) : null,
  )
}

/** Toutes les copies d'un acteur, un appel de dessin par pièce. */
function Troupe({ actor, material }: { actor: Actor; material: Material }) {
  const meshes = useRef<(InstancedMesh | null)[]>([])
  // Une copie des pièces pour un fantôme ou une fumée : chacune porte son propre voile.
  const { parts, veils } = useMemo(() => {
    if (!(actor.veiled || actor.puff)) {
      return { parts: actor.parts, veils: null }
    }
    const veil = new InstancedBufferAttribute(new Float32Array(actor.count), 1)
    const copies = actor.parts.map((part) => ({
      ...part,
      geometry: part.geometry.clone().setAttribute('veil', veil),
    }))
    return { parts: copies, veils: veil }
  }, [actor])
  useEffect(
    () => () => {
      if (veils) {
        for (const { geometry } of parts) {
          geometry.dispose()
        }
      }
    },
    [parts, veils],
  )
  useFrame(() => {
    for (let i = 0; i < actor.count; i++) {
      pose.yaw = pose.pitch = pose.roll = pose.flap = 0
      pose.size = pose.veil = 1
      actor.pose(i, sceneTime.value, pose)
      dummy.position.set(pose.x, pose.y, pose.z)
      dummy.rotation.set(pose.pitch, pose.yaw, pose.roll)
      dummy.scale.setScalar(Math.max(1e-4, pose.size))
      dummy.updateMatrix()
      veils?.setX(i, pose.veil)
      parts.forEach(({ wing }, part) => {
        const mesh = meshes.current[part]
        if (mesh && wing) {
          beat.makeRotationZ(pose.flap * wing).premultiply(dummy.matrix)
          mesh.setMatrixAt(i, beat)
        } else {
          mesh?.setMatrixAt(i, dummy.matrix)
        }
      })
    }
    if (veils) {
      veils.needsUpdate = true
    }
    for (const mesh of meshes.current) {
      if (mesh) {
        mesh.instanceMatrix.needsUpdate = true
      }
    }
  })
  const sheer = actor.beam || actor.veiled || actor.flame
  return parts.map(({ geometry }, part) => (
    <instancedMesh
      key={geometry.uuid}
      ref={(mesh) => {
        meshes.current[part] = mesh
      }}
      // La géométrie est gardée d'un combat à l'autre : r3f ne la libère pas.
      dispose={null}
      args={[geometry, material, actor.count]}
      castShadow={!(sheer || actor.puff)}
      // Après la nappe d'eau, transparente elle aussi, qui la recouvrirait.
      renderOrder={sheer ? 2 : 0}
      frustumCulled={false}
      raycast={() => null}
    />
  ))
}

export function Life({ world }: { world: World }) {
  const actors = useMemo(() => lifeOf(world), [world])
  return <Actors actors={actors} />
}

const BANKS = 16

/** Des nappes de brume qui dérivent au ras du sol, face à la caméra. */
export function Mist({
  mist,
  reach,
}: {
  mist: NonNullable<BoardTheme['mist']>
  reach: number
}) {
  const { geometry, material } = useMemo(() => {
    const sheet = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uColor: { value: new Color(mist.color) },
        uOpacity: { value: mist.opacity },
      },
      vertexShader: `
        varying vec2 vAt;
        varying vec2 vSeed;
        void main() {
          vAt = uv;
          vec4 center = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vec2 size = vec2(instanceMatrix[0][0], instanceMatrix[1][1]);
          vSeed = instanceMatrix[3].yy * 7.0 + size;
          center.xy += position.xy * size;
          gl_Position = projectionMatrix * center;
        }`,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uColor;
        uniform sampler2D uNoise;
        varying vec2 vAt;
        varying vec2 vSeed;
        void main() {
          vec2 away = (vAt - 0.5) * 2.0;
          float puff = texture2D(uNoise, vAt * vec2(0.3, 0.16) + vSeed + uTime * 0.006).r;
          float body = smoothstep(1.0, 0.1, length(away)) * smoothstep(0.3, 0.7, puff);
          gl_FragColor = vec4(uColor, body * uOpacity);
          #include <colorspace_fragment>
        }`,
    })
    sheet.uniforms.uTime = sceneTime
    sheet.uniforms.uNoise = { value: noiseTexture() }
    return { geometry: new PlaneGeometry(1, 1), material: sheet }
  }, [mist])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )
  const ref = useRef<InstancedMesh>(null)
  useFrame(() => {
    const mesh = ref.current
    if (!mesh) {
      return
    }
    const wide = reach * 4
    for (let i = 0; i < BANKS; i++) {
      const lap = sceneTime.value * mist.drift * (0.7 + hash(i, 1) * 0.6)
      const side = ((hash(i, 2) * wide + lap) % wide) - wide / 2
      // En anneau : la brume borde le plateau sans voiler les cartes.
      const depth = (i % 2 ? 1 : -1) * (reach + 1 + hash(i, 3) * 4)
      dummy.rotation.set(0, 0, 0)
      dummy.position.set(
        (side + depth) * Math.SQRT1_2,
        -0.15 + hash(i, 4) * 0.2,
        (side - depth) * Math.SQRT1_2,
      )
      const ends = Math.min(1, (wide / 2 - Math.abs(side)) / 4)
      dummy.scale.set(8 * ends + 0.01, 2 * ends + 0.01, 1)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, BANKS]}
      renderOrder={1}
      frustumCulled={false}
      raycast={() => null}
    />
  )
}
