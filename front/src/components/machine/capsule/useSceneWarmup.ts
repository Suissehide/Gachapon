import { useFrame, useThree } from '@react-three/fiber'
import { useRef, useState } from 'react'
import * as THREE from 'three'

// Au-delà, on joue quand même : mieux vaut un à-coup qu'un écran noir.
const TIMEOUT_MS = 2500

// Compile tous les shaders et envoie géométries et textures au GPU, objets
// cachés compris. Le rendu se fait dans une cible d'un pixel, comme sous
// l'EffectComposer : three compile d'autres programmes pour l'écran.
async function warmUp(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
  })
  const inTarget = <T>(run: () => T): T => {
    const previous = gl.getRenderTarget()
    gl.setRenderTarget(target)
    try {
      return run()
    } finally {
      gl.setRenderTarget(previous)
    }
  }
  await Promise.race([
    inTarget(() => gl.compileAsync(scene, camera)),
    new Promise((resolve) => setTimeout(resolve, TIMEOUT_MS)),
  ])

  const hidden: THREE.Object3D[] = []
  const culled: THREE.Object3D[] = []
  scene.traverse((o) => {
    if (!o.visible) {
      hidden.push(o)
      o.visible = true
    }
    if (o.frustumCulled) {
      culled.push(o)
      o.frustumCulled = false
    }
  })
  inTarget(() => gl.render(scene, camera))
  for (const o of hidden) {
    o.visible = false
  }
  for (const o of culled) {
    o.frustumCulled = true
  }
  target.dispose()
}

/** Vrai quand la scène peut jouer sans à-coup : tout est déjà sur le GPU. */
export function useSceneWarmup(assets: Promise<unknown>): boolean {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const [ready, setReady] = useState(false)
  const frames = useRef(0)

  // Dès la 2e image : l'environnement lumineux, capté à la 1re, change les
  // programmes à compiler.
  useFrame(() => {
    frames.current++
    if (frames.current === 2) {
      assets
        .then(() => warmUp(gl, scene, camera))
        .catch(() => undefined)
        .then(() => setReady(true))
    }
  })
  return ready
}
