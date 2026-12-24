import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

import { type CapsuleAnim, capsuleTint } from './capsuleConfig'
import {
  ADDITIVE,
  noiseGlsl,
  SKY_POSITION,
  SKY_SIZE,
  skyVert,
} from './skyShaders'

// Rayon du globe d'étoiles tissé autour de la capsule
const NET_RADIUS = 1.27
const { clamp, lerp, smoothstep } = THREE.MathUtils

type Star = {
  // Place sur le globe, et point de départ dans le ciel (polaire)
  home: THREE.Vector3
  angle: number
  distance: number
  depth: number
  delay: number
}

// Sommets et arêtes d'un icosaèdre subdivisé : 42 étoiles, 120 traits.
function buildNet() {
  const source = new THREE.IcosahedronGeometry(1, 1)
  const position = source.attributes.position
  const ids = new Map<string, number>()
  const stars: Star[] = []
  const edges = new Map<string, [number, number]>()
  const starOf = (i: number) => {
    const home = new THREE.Vector3().fromBufferAttribute(position, i)
    const key = home
      .toArray()
      .map((v) => Math.round(v * 100))
      .join()
    const known = ids.get(key)
    if (known !== undefined) {
      return known
    }
    const id = stars.length
    ids.set(key, id)
    stars.push({
      home: home.normalize(),
      angle: id * 2.399,
      distance: 3.4 + ((id * 7) % 11) * 0.42,
      depth: -2.2 + ((id * 5) % 7) * 0.5,
      delay: ((id * 13) % 42) / 42,
    })
    return id
  }
  for (let i = 0; i < position.count; i += 3) {
    const face = [starOf(i), starOf(i + 1), starOf(i + 2)]
    for (let k = 0; k < 3; k++) {
      const a = Math.min(face[k], face[(k + 1) % 3])
      const b = Math.max(face[k], face[(k + 1) % 3])
      edges.set(`${a}-${b}`, [a, b])
    }
  }
  source.dispose()
  return { stars, edges: [...edges.values()] }
}

const starVert = /* glsl */ `
  attribute float aSize;
  varying float vLight;
  uniform float uLight;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vLight = uLight * smoothstep(-1.6, 0.6, position.z);
    gl_PointSize = aSize * (7.0 / max(0.1, -mv.z));
    gl_Position = projectionMatrix * mv;
  }
`

const starFrag = /* glsl */ `
  uniform vec3 uTint;
  varying float vLight;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float core = exp(-r * r * 22.0);
    float arms = exp(-abs(p.x) * 34.0) * exp(-abs(p.y) * 4.5)
               + exp(-abs(p.y) * 34.0) * exp(-abs(p.x) * 4.5);
    vec3 col = mix(uTint, vec3(1.0), clamp(core * 1.6 + arms * 0.4, 0.0, 1.0));
    gl_FragColor = vec4(col * (core * 1.5 + arms * 0.8) * vLight, 1.0);
  }
`

// Filés d'étoiles d'une pose longue : des arcs concentriques qui s'allongent
// en tournant, puis se resserrent sur le globe.
const trailFrag = /* glsl */ `
  uniform vec3 uTint;
  uniform float uSky;
  uniform float uFlash;
  uniform float uOpen;
  varying vec2 vP;
  ${noiseGlsl}
  void main() {
    float r = length(vP);
    float pull = smoothstep(0.55, 1.0, uSky);
    float ringPos = r * 5.5 + pull * pull * 14.0;
    float id = floor(ringPos);
    float across = abs(fract(ringPos) - 0.5) * 2.0;
    float seed = h2(vec2(id, 3.7));
    float ang = atan(vP.y, vP.x) / 6.2831853 + 0.5;
    float spin = uSky * uSky * (0.7 + 0.5 * seed) + seed;
    float behind = fract(spin - ang + fract(seed * 17.0));
    float span = 0.015 + uSky * (0.16 + 0.4 * fract(seed * 7.0));
    float tail = max(0.0, 1.0 - behind / span);
    float head = exp(-behind * r * 40.0);
    float line = exp(-across * across * 9.0);
    float show = smoothstep(0.0, 0.18, uSky) * (1.0 - smoothstep(0.82, 1.0, uSky));
    float edge = smoothstep(0.5, 1.3, r) * smoothstep(9.5, 5.0, r);
    vec3 hue = mix(uTint, vec3(0.75, 0.88, 1.0), fract(seed * 31.0));
    vec3 col = (hue * tail * tail * 0.75 + vec3(1.0) * head) * line * show * edge;

    float glow = exp(-r * 1.0) * uFlash * uFlash;
    float front0 = (r - 1.2 - (1.0 - uFlash) * 6.0) * 3.0;
    float front = exp(-front0 * front0) * uFlash;
    float wide0 = (r - 1.2 - uOpen * 7.0) * 2.2;
    float wave = exp(-wide0 * wide0) * (1.0 - uOpen) * step(0.001, uOpen);
    col += mix(uTint, vec3(1.0), 0.45) * (glow * 1.3 + front * 0.45 + wave * 0.6);
    gl_FragColor = vec4(col, 1.0);
  }
`

const UP = new THREE.Vector3(0, 1, 0)

/**
 * L'arrivée de la capsule Constellation : le ciel tourne en filés d'étoiles
 * (`anim.sky`), quarante-deux étoiles en tombent en spirale et tissent un
 * globe, trait par trait, dans lequel la capsule apparaît. Le globe tourne
 * ensuite autour d'elle, s'illumine avec la charge et s'ouvre en grand quand
 * elle s'ouvre.
 */
export function Constellation({ anim }: { anim: CapsuleAnim }) {
  const netRef = useRef<THREE.Group>(null)
  const edgesRef = useRef<THREE.InstancedMesh>(null)
  const net = useMemo(buildNet, [])
  const tint = useMemo(
    () => new THREE.Color(capsuleTint('comet') ?? '#ffffff'),
    [],
  )
  const uniforms = useMemo(
    () => ({
      trail: {
        uTint: { value: tint },
        uSky: { value: 0 },
        uFlash: { value: 0 },
        uOpen: { value: 0 },
      },
      star: { uTint: { value: tint }, uLight: { value: 0 } },
    }),
    [tint],
  )
  const points = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const attr = (size: number) =>
      new THREE.BufferAttribute(new Float32Array(net.stars.length * size), size)
    g.setAttribute('position', attr(3))
    g.setAttribute('aSize', attr(1))
    return g
  }, [net])
  const wire = useMemo(
    () => new THREE.CylinderGeometry(1, 1, 1, 5, 1, true),
    [],
  )
  const wireMaterial = useMemo(
    () => new THREE.MeshBasicMaterial({ color: tint, ...ADDITIVE }),
    [tint],
  )
  useEffect(
    () => () => {
      points.dispose()
      wire.dispose()
      wireMaterial.dispose()
    },
    [points, wire, wireMaterial],
  )
  const work = useMemo(
    () => ({
      placed: net.stars.map(() => new THREE.Vector3()),
      arrived: net.stars.map(() => 0),
      dummy: new THREE.Object3D(),
      dir: new THREE.Vector3(),
    }),
    [net],
  )

  useFrame(({ clock }) => {
    const group = netRef.current
    const edges = edgesRef.current
    if (!group || !edges) {
      return
    }
    const t = clock.elapsedTime
    const { sky, split } = anim
    uniforms.trail.uSky.value = sky
    uniforms.trail.uFlash.value = anim.skyFlash
    uniforms.trail.uOpen.value = split

    // Discret une fois la capsule là, vif pendant la charge et le flash
    const settled = Math.min(1, anim.pop)
    const light =
      lerp(1, 0.4 + anim.charge * 0.7 + anim.skyFlash * 0.6, settled) *
      Math.max(0, 1 - split * 1.25)
    group.visible = sky > 0 && light > 0.001
    group.position.y = anim.y
    group.rotation.set(0.35, 0, 0.2)
    const radius =
      NET_RADIUS * (1 - anim.inhale * 0.14) * (1 + split * 1.9) -
      anim.charge * 0.06
    const turn = t * 0.25 + anim.charge * anim.charge * 2.4 + split * 0.8

    const position = points.attributes.position as THREE.BufferAttribute
    const size = points.attributes.aSize as THREE.BufferAttribute
    for (const [i, star] of net.stars.entries()) {
      const k = clamp((sky * 1.12 - 0.12 - star.delay * 0.42) / 0.42, 0, 1)
      const ease = k * k * (3 - 2 * k)
      work.arrived[i] = k
      const p = work.placed[i]
      p.copy(star.home).applyAxisAngle(UP, turn).multiplyScalar(radius)
      if (ease < 1) {
        const a = star.angle + sky * sky * 3 + ease * 2.6
        const d = star.distance
        p.x = lerp(Math.cos(a) * d, p.x, ease)
        p.y = lerp(Math.sin(a) * d, p.y, ease)
        p.z = lerp(star.depth, p.z, ease)
      }
      position.setXYZ(i, p.x, p.y, p.z)
      const flare = 1 + 5 * k * (1 - k)
      const twinkle = 0.8 + 0.2 * Math.sin(t * 6 + i * 1.9)
      size.setX(i, 34 * flare * twinkle * smoothstep(sky, 0, 0.15))
    }
    position.needsUpdate = true
    size.needsUpdate = true
    uniforms.star.uLight.value = light

    const { dummy, dir } = work
    for (const [i, [a, b]] of net.edges.entries()) {
      // Le trait se tire quand ses deux étoiles sont en place
      const both = Math.min(work.arrived[a], work.arrived[b])
      const drawn = smoothstep(both, 0.86, 1)
      dir.subVectors(work.placed[b], work.placed[a])
      const length = dir.length()
      dummy.position.copy(work.placed[a]).addScaledVector(dir, drawn / 2)
      dummy.quaternion.setFromUnitVectors(UP, dir.normalize())
      const width = drawn > 0.001 ? 0.007 : 0.00001
      dummy.scale.set(width, Math.max(0.00001, length * drawn), width)
      dummy.updateMatrix()
      edges.setMatrixAt(i, dummy.matrix)
    }
    edges.instanceMatrix.needsUpdate = true
    wireMaterial.color.copy(tint).multiplyScalar(1.5 * light)
  })

  return (
    <>
      <mesh position={SKY_POSITION} renderOrder={-3}>
        <planeGeometry args={SKY_SIZE} />
        <shaderMaterial
          vertexShader={skyVert}
          fragmentShader={trailFrag}
          uniforms={uniforms.trail}
          {...ADDITIVE}
        />
      </mesh>
      <group ref={netRef} visible={false}>
        <points geometry={points} frustumCulled={false} renderOrder={3}>
          <shaderMaterial
            vertexShader={starVert}
            fragmentShader={starFrag}
            uniforms={uniforms.star}
            {...ADDITIVE}
          />
        </points>
        <instancedMesh
          ref={edgesRef}
          args={[wire, wireMaterial, net.edges.length]}
          frustumCulled={false}
          renderOrder={3}
        />
      </group>
    </>
  )
}
