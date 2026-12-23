import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

import {
  type CapsuleAnim,
  type CapsuleKind,
  capsuleTint,
  GROUND_Y,
} from './capsuleConfig'
import { ADDITIVE, noiseGlsl, planeVert } from './skyShaders'

// Lumière de l'ouverture : lame qui déborde du joint, puis colonne qui monte
// de la coque ouverte. Les capsules élémentaires ajoutent la leur (flammes,
// rubans d'eau, sol fissuré).

// Lame de lumière horizontale au ras du joint, en éclats inégaux.
const leakFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uLeak;
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float a = atan(p.y, p.x);
    float blades = 0.55 + 0.45 * sin(a * 11.0 + uTime * 1.7 + sin(a * 5.0) * 2.0);
    blades *= 0.7 + 0.3 * sin(a * 23.0 - uTime * 2.3);
    float reach = 0.34 + 0.6 * uLeak;
    float fall = smoothstep(reach, 0.32, r) * step(0.3, r);
    vec3 col = mix(uColor, vec3(1.0), smoothstep(0.55, 0.33, r) * 0.6);
    gl_FragColor = vec4(col * 2.0, 1.0) * fall * blades * uLeak;
  }
`

// Colonne de lumière : pas de paroi, une brume lumineuse sans contour, dense à
// la source, qui s'évase et se dissipe en montant.
const beamFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uBeam;
  uniform float uTime;
  varying vec2 vUv;
  ${noiseGlsl}
  void main() {
    float x = (vUv.x - 0.5) * 2.0;
    float y = vUv.y;
    float drift = (n2(vec2(y * 2.5 - uTime * 0.7, 3.0)) - 0.5) * 0.18 * y;
    float w = mix(0.17, 0.5, pow(max(0.0, y), 0.7));
    float u = (x + drift) / w;
    float halo = exp(-u * u * 1.1);
    float core = exp(-u * u * 5.0) * (1.0 - y);
    float mist = 0.55 + 0.6 * n2(vec2(u * 1.6 + 5.0, y * 3.0 - uTime * 1.1));
    float up = pow(max(0.0, 1.0 - y), 1.7) * smoothstep(0.0, 0.16, y);
    float side = 1.0 - smoothstep(0.6, 1.0, abs(x));
    vec3 col = mix(uColor, vec3(1.0), core * 0.45);
    float light = (halo * mist * 0.75 + core * 0.45) * up * side;
    gl_FragColor = vec4(col, 1.0) * light * uBeam;
  }
`

function OpeningLight({
  anim,
  color,
}: {
  anim: CapsuleAnim
  color: THREE.Color
}) {
  const groupRef = useRef<THREE.Group>(null)
  const beamRef = useRef<THREE.Mesh>(null)
  const seamRef = useRef<THREE.Mesh>(null)
  const seamColor = useMemo(() => new THREE.Color(), [])
  const uniforms = useMemo(
    () => ({
      uColor: { value: color },
      uLeak: { value: 0 },
      uBeam: { value: 0 },
      uTime: { value: 0 },
    }),
    [color],
  )

  useFrame(({ clock }) => {
    const group = groupRef.current
    if (!group || !beamRef.current || !seamRef.current) {
      return
    }
    group.position.y = anim.y
    group.rotation.z = anim.tilt
    group.scale.setScalar(
      Math.max(
        0.0001,
        anim.pop * (1 + anim.charge * 0.05) * (1 - anim.inhale * 0.16),
      ),
    )
    uniforms.uTime.value = clock.elapsedTime
    uniforms.uLeak.value = anim.leak * (1 - anim.split)
    const beam = Math.sin(Math.min(1, anim.split * 1.1) * Math.PI) * 1.1
    uniforms.uBeam.value = beam + anim.crack * (1 - anim.split) * 0.25
    beamRef.current.visible = uniforms.uBeam.value > 0.01
    beamRef.current.scale.x = 0.8 + anim.split * 0.6
    seamRef.current.visible = anim.leak > 0.01 && anim.split < 0.3
    ;(seamRef.current.material as THREE.MeshBasicMaterial).color.copy(
      seamColor.copy(color).multiplyScalar(anim.leak * 3.5),
    )
  })

  return (
    <group ref={groupRef}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <planeGeometry args={[5.4, 5.4]} />
        <shaderMaterial
          vertexShader={planeVert}
          fragmentShader={leakFrag}
          uniforms={uniforms}
          side={THREE.DoubleSide}
          {...ADDITIVE}
        />
      </mesh>
      <mesh
        ref={seamRef}
        rotation={[Math.PI / 2, 0, 0]}
        position={[0, 0.06, 0]}
      >
        <torusGeometry args={[0.885, 0.018, 8, 64]} />
        <meshBasicMaterial {...ADDITIVE} />
      </mesh>
      <mesh ref={beamRef} position={[0, 2.6, 0]} visible={false}>
        <planeGeometry args={[6, 5.6]} />
        <shaderMaterial
          vertexShader={planeVert}
          fragmentShader={beamFrag}
          uniforms={uniforms}
          side={THREE.DoubleSide}
          {...ADDITIVE}
        />
      </mesh>
    </group>
  )
}

// Feu : langues en aplats derrière la capsule, dessinées à la façon d'un
// cartoon (trois tons francs plutôt qu'un dégradé flou).
const flameFrag = /* glsl */ `
  uniform float uTime;
  uniform float uPower;
  varying vec2 vUv;
  ${noiseGlsl}
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    p.y += 0.42;
    float r = length(p * vec2(1.0, 0.92));
    float up = smoothstep(-0.5, 0.9, p.y);
    float n = n2(vec2(p.x * 4.5, p.y * 2.4 - uTime * 2.6)) * 0.6
            + n2(vec2(p.x * 9.0 + 7.0, p.y * 4.6 - uTime * 4.1)) * 0.4;
    float body = 0.37 + uPower * (0.1 + up * 0.75 * n);
    body -= up * abs(p.x) * 0.5;
    float d = body - r;
    vec3 col = vec3(0.75, 0.09, 0.03);
    col = mix(col, vec3(1.0, 0.36, 0.05), smoothstep(0.045, 0.06, d));
    col = mix(col, vec3(1.0, 0.72, 0.16), smoothstep(0.12, 0.14, d));
    float a = smoothstep(0.0, 0.015, d) * min(1.0, uPower * 2.2);
    gl_FragColor = vec4(col * (1.0 + uPower * 0.6), a);
  }
`

function Flames({ anim }: { anim: CapsuleAnim }) {
  const ref = useRef<THREE.Mesh>(null)
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uPower: { value: 0 } }),
    [],
  )
  useFrame(({ clock }) => {
    if (!ref.current) {
      return
    }
    uniforms.uTime.value = clock.elapsedTime
    // Colonne de flammes au moment de l'ouverture, éteinte avec elle
    const blast = Math.sin(Math.min(1, anim.split * 1.25) * Math.PI) * 1.3
    uniforms.uPower.value = Math.max(
      0,
      (0.12 + anim.charge * 0.75) * (1 - anim.inhale * 0.8) * (1 - anim.split) +
        blast,
    )
    ref.current.position.y = anim.y + 0.95
    ref.current.scale.setScalar(Math.max(0.0001, anim.pop))
  })
  return (
    <mesh ref={ref} position={[0, 0, -0.95]} renderOrder={-1}>
      <planeGeometry args={[4.6, 4.6]} />
      <shaderMaterial
        vertexShader={planeVert}
        fragmentShader={flameFrag}
        uniforms={uniforms}
        transparent
        depthWrite={false}
      />
    </mesh>
  )
}

// Eau : deux rubans qui s'enroulent autour de la capsule.
const ribbonFrag = /* glsl */ `
  uniform vec3 uTint;
  uniform float uTime;
  uniform float uPower;
  varying vec2 vUv;
  void main() {
    float flow = fract(vUv.x * 2.0 - uTime * 0.9);
    float body = smoothstep(0.0, 0.7, flow) * smoothstep(1.0, 0.93, flow);
    float foam = smoothstep(0.8, 0.92, flow) * smoothstep(1.0, 0.95, flow);
    vec3 col = mix(uTint, vec3(0.75, 0.93, 1.0), body * 0.5 + foam);
    gl_FragColor = vec4(col * 1.25, body * 0.85 * uPower);
  }
`

function WaterRibbons({ anim }: { anim: CapsuleAnim }) {
  const ref = useRef<THREE.Group>(null)
  const uniforms = useMemo(
    () => ({
      uTint: { value: new THREE.Color(capsuleTint('water') ?? '#ffffff') },
      uTime: { value: 0 },
      uPower: { value: 0 },
    }),
    [],
  )
  useFrame(({ clock }) => {
    const group = ref.current
    if (!group) {
      return
    }
    uniforms.uTime.value = clock.elapsedTime * (1 + anim.charge * 0.6)
    uniforms.uPower.value =
      Math.min(1, anim.charge * 1.6) * (1 - Math.min(1, anim.split * 2.2))
    group.visible = uniforms.uPower.value > 0.01
    group.position.y = anim.y
    group.scale.setScalar(
      1.12 - anim.charge * 0.08 - anim.inhale * 0.14 + anim.split * 1.6,
    )
  })
  return (
    <group ref={ref} visible={false}>
      {[0.42, -0.5].map((tilt) => (
        <mesh key={tilt} rotation={[Math.PI / 2 + tilt * 0.5, tilt, 0]}>
          <torusGeometry args={[1.32, 0.075, 12, 96]} />
          <shaderMaterial
            vertexShader={planeVert}
            fragmentShader={ribbonFrag}
            uniforms={uniforms}
            transparent
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  )
}

// Terre : le sol se fend sous la capsule, les fissures s'allument.
const crackFrag = /* glsl */ `
  uniform vec3 uTint;
  uniform float uPower;
  varying vec2 vUv;
  ${noiseGlsl}
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    vec2 g = p * 6.5;
    vec2 b = floor(g);
    vec2 f = fract(g);
    float d1 = 8.0;
    float d2 = 8.0;
    for (int x = -1; x <= 1; x++)
    for (int y = -1; y <= 1; y++) {
      vec2 o = vec2(x, y);
      vec2 c = b + o;
      float d = length(o + vec2(h2(c), h2(c + 9.7)) - f);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
    }
    float line = smoothstep(0.1, 0.0, d2 - d1);
    float reach = smoothstep(0.15 + uPower * 0.75, 0.05, r);
    vec3 col = mix(uTint, vec3(1.0, 0.82, 0.42), line * reach);
    gl_FragColor = vec4(col * 1.7, 1.0) * line * reach * uPower;
  }
`

function GroundCracks({ anim }: { anim: CapsuleAnim }) {
  const uniforms = useMemo(
    () => ({
      uTint: { value: new THREE.Color(capsuleTint('earth') ?? '#ffffff') },
      uPower: { value: 0 },
    }),
    [],
  )
  useFrame(() => {
    const arrived = Math.min(1, anim.landings) * (0.45 + anim.leak * 0.3)
    uniforms.uPower.value =
      Math.max(arrived, anim.charge) * (1 - anim.split * 0.8)
  })
  return (
    <mesh position={[0, GROUND_Y + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[6, 6]} />
      <shaderMaterial
        vertexShader={planeVert}
        fragmentShader={crackFrag}
        uniforms={uniforms}
        {...ADDITIVE}
      />
    </mesh>
  )
}

export function CapsuleLight({
  anim,
  color,
  kind,
}: {
  anim: CapsuleAnim
  color: THREE.Color
  kind: CapsuleKind
}) {
  return (
    <>
      <OpeningLight anim={anim} color={color} />
      {kind === 'fire' && <Flames anim={anim} />}
      {kind === 'water' && <WaterRibbons anim={anim} />}
      {kind === 'earth' && <GroundCracks anim={anim} />}
    </>
  )
}
