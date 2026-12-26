// Les ombres du décor immobile, dessinées une seule fois. Seul ce qui bouge se
// redessine à chaque image, par-dessus une copie de cette carte : les ombres
// suivent à la pleine cadence, sans payer deux fois tout le paysage.
import { useFrame, useThree } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo, useRef } from 'react'
import {
  BufferGeometry,
  type DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  type InstancedMesh,
  type Mesh,
  MeshBasicMaterial,
  type Object3D,
  ShaderMaterial,
  type WebGLRenderTarget,
} from 'three'

/** À poser en `userData` sur ce qui ne bouge jamais et porte une ombre. */
export const STILL = { still: true }

/** Repose la carte gardée sur toute la carte du jour ; la plus proche gagne. */
const stampMaterial = () =>
  new ShaderMaterial({
    uniforms: { uKept: { value: null } },
    vertexShader: `
      varying vec2 vAt;
      void main() {
        vAt = vec2(gl_VertexID == 1 ? 2.0 : 0.0, gl_VertexID == 2 ? 2.0 : 0.0);
        gl_Position = vec4(vAt * 2.0 - 1.0, 0.0, 1.0);
      }`,
    fragmentShader: `
      #include <packing>
      uniform sampler2D uKept;
      varying vec2 vAt;
      void main() {
        gl_FragColor = texture2D(uKept, vAt);
        gl_FragDepth = unpackRGBAToDepth(gl_FragColor);
      }`,
  })

export function StillShadows({
  light,
  scenery,
  movers: live,
}: {
  light: RefObject<DirectionalLight | null>
  /** Change quand le décor change : ses ombres sont alors à refaire. */
  scenery: unknown
  /** Faux : seul le décor porte une ombre, et sa carte ne change plus. */
  movers: boolean
}) {
  // Pas `size` lui-même : r3f en refait un, de mêmes valeurs, à chaque rendu.
  const width = useThree((s) => s.size.width)
  const height = useThree((s) => s.size.height)
  const stamp = useRef<Mesh>(null)
  const kept = useRef<WebGLRenderTarget | null>(null)
  const stale = useRef(true)
  const { geometry, hidden, depth } = useMemo(() => {
    // Trois points confondus : rien à l'écran, tout dans la carte d'ombres.
    const dot = new BufferGeometry()
    dot.setAttribute('position', new Float32BufferAttribute(9, 3))
    return {
      geometry: dot,
      // three impose au matériau d'ombre les faces de celui-ci.
      hidden: new MeshBasicMaterial({
        colorWrite: false,
        depthWrite: false,
        side: DoubleSide,
      }),
      depth: stampMaterial(),
    }
  }, [])

  // La taille compte : ce qui sort du cadre n'est pas dessiné, ombre comprise.
  // biome-ignore lint/correctness/useExhaustiveDependencies: voir ci-dessus
  useEffect(() => {
    stale.current = true
  }, [scenery, width, height])
  useEffect(
    () => () => {
      kept.current?.dispose()
      geometry.dispose()
      hidden.dispose()
      depth.dispose()
    },
    [geometry, hidden, depth],
  )

  useFrame(({ gl, scene, camera }) => {
    const sun = light.current
    const print = stamp.current
    if (!(stale.current && sun && print)) {
      return
    }
    stale.current = false
    sun.shadow.autoUpdate = true
    print.castShadow = false
    const movers: Object3D[] = []
    const stills: Object3D[] = []
    scene.traverse((o) => {
      if (o.userData.still) {
        stills.push(o)
        // Une copie sortie de l'écran garde son ombre sur ce qui reste vu.
        if (o.userData.copies) {
          ;(o as InstancedMesh).count = o.userData.copies
        }
        o.castShadow = true
      } else if (o.castShadow && o !== sun) {
        movers.push(o)
        o.castShadow = false
      }
    })
    gl.render(scene, camera)
    if (!live) {
      sun.shadow.autoUpdate = false
      return
    }
    // On garde cette carte ; three en crée une neuve pour les images suivantes.
    kept.current?.dispose()
    kept.current = sun.shadow.map
    sun.shadow.map = null
    depth.uniforms.uKept.value = kept.current?.texture ?? null
    for (const o of stills) {
      o.castShadow = false
    }
    for (const o of movers) {
      o.castShadow = true
    }
    print.castShadow = kept.current !== null
  })
  return (
    <mesh
      ref={stamp}
      geometry={geometry}
      material={hidden}
      customDepthMaterial={depth}
      frustumCulled={false}
      raycast={() => null}
    />
  )
}
