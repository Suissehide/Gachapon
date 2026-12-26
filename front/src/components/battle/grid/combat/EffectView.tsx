// Ce qu'un coup ou un sort dessine sur le plateau, hors des cartes et des
// éclats : tirs, traînées de lame, ondes, colonnes, cercles d'incantation.
import { Trail } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Color,
  DoubleSide,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type ShaderMaterial,
  Shape,
} from 'three'

import type { CardElement } from '../../../../constants/card.constant.ts'
import { TILE_TOP } from '../scenery/BoardTiles.tsx'
import { crag } from '../scenery/carving.ts'
import { nowSec, pulse } from './clock.ts'
import type { LookId, Sparks } from './particles.tsx'
import { columnMaterial, runeTexture, slashMaterial } from './shaders.ts'

type Spot = [number, number]
export type EffectKind =
  | 'arrow'
  | 'orb'
  | 'meteor'
  | 'slash'
  | 'flash'
  | 'ring'
  | 'rise'
  | 'zone'
  | 'column'
  | 'rune'
export type Effect = {
  id: number
  kind: EffectKind
  from: Spot
  to: Spot
  color: string
  at: number
  dur: number
  size: number
  /** Tir qui passe au-dessus d'un rocher : sa courbe monte plus haut que lui. */
  high?: boolean
  /** Élément du coup : ce que le tir sème derrière lui. */
  look?: LookId
  /** Inclinaison d'une traînée de lame, en radians. */
  roll?: number
}

/** Hauteur du cœur d'une carte : là où partent et arrivent les coups. */
export const HEART = 1

type ViewProps = { fx: Effect; sparks: Sparks }

/** Fait vivre un effet entre son début et sa fin, puis le retire. */
function useEffectClock(fx: Effect, play: (t: number, now: number) => void) {
  const root = useRef<Group>(null)
  // Démonté à la fin : une traînée de projectile arrêté resterait à l'écran.
  const [done, setDone] = useState(false)
  useFrame(() => {
    const g = root.current
    if (!g) {
      return
    }
    const now = nowSec()
    if (now > fx.at + fx.dur) {
      setDone(true)
      return
    }
    const t = pulse(now, fx.at, fx.dur)
    g.visible = t >= 0
    if (t >= 0) {
      play(t, now)
    }
  })
  return { root, done }
}

/** Les tirs : une flèche, une boule d'énergie, ou un roc qui tombe du ciel. */
function Shot({ fx, sparks }: ViewProps) {
  const head = useRef<Group>(null)
  const last = useRef(0)
  const color = useMemo(() => new Color(fx.color), [fx.color])
  const meteor = fx.kind === 'meteor'
  const rock = useMemo(
    () =>
      meteor
        ? crag(1, 5, {
            color: fx.look === 'FIRE' ? '#3a2a30' : '#7a5a36',
            top: fx.look === 'FIRE' ? '#6b4a48' : '#c79a5e',
            cracks: 6,
            detail: 9,
            ...(fx.look === 'FIRE' && { seam: { color: '#ffb03a', glow: 1 } }),
          })
        : null,
    [meteor, fx.look],
  )
  useEffect(() => () => rock?.dispose(), [rock])
  // Au départ dès le montage : la traînée part de la première position lue.
  const start = useMemo<[number, number, number]>(
    () =>
      meteor
        ? [fx.to[0] - 3.2, HEART * 0.6 + 6.5, fx.to[1] - 1.2]
        : [fx.from[0], HEART, fx.from[1]],
    [meteor, fx],
  )
  const { root, done } = useEffectClock(fx, (t, now) => {
    const g = head.current
    if (!g) {
      return
    }
    const place = (u: number): [number, number, number] =>
      meteor
        ? // Il tombe de biais, de plus en plus vite.
          [
            fx.to[0] - 3.2 * (1 - u * u),
            HEART * 0.6 + 6.5 * (1 - u * u),
            fx.to[1] - 1.2 * (1 - u * u),
          ]
        : [
            fx.from[0] + (fx.to[0] - fx.from[0]) * u,
            HEART +
              Math.sin(u * Math.PI) *
                (fx.high ? 2.7 : fx.kind === 'arrow' ? 0.3 : 0.75),
            fx.from[1] + (fx.to[1] - fx.from[1]) * u,
          ]
    const here = place(t)
    const next = place(Math.min(1, t + 0.04))
    g.position.set(...here)
    if (fx.kind === 'arrow') {
      if (t < 0.96) {
        g.lookAt(...next)
      }
    } else {
      g.rotation.set(now * 7, now * 5, 0)
    }
    if (now - last.current > 0.022 && fx.look && fx.kind !== 'arrow') {
      last.current = now
      sparks.burst({
        look: fx.look,
        at: here,
        n: meteor ? 3 : 1,
        speed: meteor ? 1.4 : 0.7,
        spread: fx.size * 0.7,
        size: meteor ? 1.2 : 0.75,
        life: 0.55,
      })
    }
  })
  if (done) {
    return null
  }
  return (
    <group ref={root} visible={false}>
      <Trail
        width={fx.size * (fx.kind === 'arrow' ? 3.4 : 5)}
        length={fx.kind === 'arrow' ? 2.2 : 3}
        color={color}
        attenuation={(w) => w * w}
      >
        <group ref={head} position={start}>
          {fx.kind === 'arrow' && (
            <group scale={fx.size / 0.16}>
              <mesh rotation-x={Math.PI / 2} position-z={-0.1}>
                <cylinderGeometry args={[0.022, 0.022, 0.62, 6]} />
                <meshBasicMaterial fog={false} color="#6b4a33" />
              </mesh>
              <mesh rotation-x={Math.PI / 2} position-z={0.28}>
                <coneGeometry args={[0.075, 0.2, 4]} />
                <meshBasicMaterial fog={false} color="#f4f8fb" />
              </mesh>
              {[0, Math.PI / 2].map((a) => (
                <mesh key={a} position-z={-0.36} rotation-z={a}>
                  <boxGeometry args={[0.17, 0.012, 0.17]} />
                  <meshBasicMaterial fog={false} color={color} />
                </mesh>
              ))}
            </group>
          )}
          {fx.kind === 'orb' && (
            <>
              <mesh>
                <icosahedronGeometry args={[fx.size * 0.62, 2]} />
                <meshBasicMaterial fog={false} color="#ffffff" />
              </mesh>
              <mesh>
                <icosahedronGeometry args={[fx.size, 1]} />
                <meshBasicMaterial
                  fog={false}
                  color={color}
                  transparent
                  opacity={0.6}
                  depthWrite={false}
                />
              </mesh>
            </>
          )}
          {rock && (
            <mesh geometry={rock} scale={fx.size} castShadow>
              <meshBasicMaterial fog={false} vertexColors />
            </mesh>
          )}
        </group>
      </Trail>
    </group>
  )
}

const FLASH = (() => {
  const shape = new Shape()
  for (let i = 0; i < 20; i++) {
    const r = i % 2 ? 0.34 : 0.72 + ((i * 7) % 5) * 0.09
    const a = (i / 20) * Math.PI * 2
    const [x, y] = [Math.sin(a) * r, Math.cos(a) * r]
    if (i) {
      shape.lineTo(x, y)
    } else {
      shape.moveTo(x, y)
    }
  }
  return shape
})()

/** L'éclair du contact : une étoile franche, une image ou deux. */
function Flash({ fx }: ViewProps) {
  const star = useRef<Group>(null)
  const { root, done } = useEffectClock(fx, (t) => {
    star.current?.scale.setScalar(
      fx.size * (0.45 + Math.sqrt(t) * 0.85) * (1 - t ** 4),
    )
  })
  if (done) {
    return null
  }
  return (
    <group ref={root} visible={false}>
      <group ref={star} position={[fx.to[0], HEART, fx.to[1]]}>
        <Billboarded roll={fx.roll}>
          <mesh renderOrder={8}>
            <shapeGeometry args={[FLASH]} />
            <meshBasicMaterial
              fog={false}
              color={fx.color}
              depthTest={false}
              transparent
            />
          </mesh>
          <mesh renderOrder={9} scale={0.62}>
            <shapeGeometry args={[FLASH]} />
            <meshBasicMaterial
              fog={false}
              color="#ffffff"
              depthTest={false}
              transparent
            />
          </mesh>
        </Billboarded>
      </group>
    </group>
  )
}

/** Tourné vers la caméra, qui ne change jamais d'angle. */
function Billboarded({
  roll = 0,
  children,
}: {
  roll?: number
  children: React.ReactNode
}) {
  const g = useRef<Group>(null)
  useFrame(({ camera }) => {
    g.current?.quaternion.copy(camera.quaternion)
  })
  return (
    <group ref={g}>
      <group rotation-z={roll}>{children}</group>
    </group>
  )
}

function useShader(build: (color: string) => ShaderMaterial, color: string) {
  const material = useMemo(() => build(color), [build, color])
  useEffect(() => () => material.dispose(), [material])
  return material
}

function Slash({ fx }: ViewProps) {
  const material = useShader(slashMaterial, fx.color)
  const { root, done } = useEffectClock(fx, (t) => {
    material.uniforms.uT.value = t
  })
  if (done) {
    return null
  }
  return (
    <group ref={root} visible={false}>
      <group position={[fx.to[0], HEART, fx.to[1]]}>
        <Billboarded roll={fx.roll}>
          <mesh renderOrder={7} scale={fx.size} material={material}>
            <planeGeometry args={[2, 2]} />
          </mesh>
        </Billboarded>
      </group>
    </group>
  )
}

function Column({ fx }: ViewProps) {
  const material = useShader(columnMaterial, fx.color)
  const body = useRef<Mesh>(null)
  const { root, done } = useEffectClock(fx, (t) => {
    material.uniforms.uT.value = t
    const wide = fx.size * (0.55 + Math.min(1, t * 5) * 0.45)
    body.current?.scale.set(wide, 1, wide)
  })
  if (done) {
    return null
  }
  return (
    <group ref={root} visible={false}>
      <mesh
        ref={body}
        position={[fx.to[0], TILE_TOP + 2.3, fx.to[1]]}
        material={material}
        renderOrder={6}
      >
        <cylinderGeometry args={[0.8, 0.7, 4.6, 36, 1, true]} />
      </mesh>
    </group>
  )
}

/** Les effets posés au sol : onde, anneau qui monte, case, cercle runique. */
function Ground({ fx }: ViewProps) {
  const mesh = useRef<Mesh>(null)
  const mat = useRef<MeshBasicMaterial>(null)
  const { root, done } = useEffectClock(fx, (t, now) => {
    const m = mesh.current
    const paint = mat.current
    if (!(m && paint)) {
      return
    }
    m.position.set(fx.to[0], TILE_TOP + 0.03, fx.to[1])
    if (fx.kind === 'zone') {
      paint.opacity = Math.sin(t * Math.PI) * 0.62
      m.scale.setScalar(0.7 + Math.min(1, t * 4) * 0.3)
      return
    }
    if (fx.kind === 'rune') {
      paint.opacity = Math.min(1, t * 5) * (1 - Math.max(0, t - 0.75) * 4)
      m.rotation.z = now * 1.4
      m.position.y = TILE_TOP + 0.1
      m.scale.setScalar(fx.size * (0.6 + Math.min(1, t * 3.5) * 0.4))
      return
    }
    const rising = fx.kind === 'rise'
    if (rising) {
      m.position.y = 0.3 + t * 1.7
    }
    // L'onde part vite et s'essouffle.
    const reach = 1 - (1 - t) ** 2.4
    m.scale.setScalar(fx.size * (rising ? 1 - t * 0.25 : 0.45 + reach * 1.6))
    paint.opacity = 1 - t * t
  })
  if (done) {
    return null
  }
  return (
    <group ref={root} visible={false}>
      <mesh ref={mesh} rotation-x={-Math.PI / 2} renderOrder={5}>
        {fx.kind === 'zone' ? (
          <circleGeometry args={[0.88, 6]} />
        ) : fx.kind === 'rune' ? (
          <planeGeometry args={[2, 2]} />
        ) : (
          <ringGeometry args={[fx.size > 2 ? 0.74 : 0.62, 0.8, 64]} />
        )}
        <meshBasicMaterial
          fog={false}
          ref={mat}
          color={fx.color}
          map={fx.kind === 'rune' ? runeTexture() : null}
          transparent
          opacity={0}
          depthWrite={false}
          side={DoubleSide}
        />
      </mesh>
    </group>
  )
}

const VIEWS: Record<EffectKind, (props: ViewProps) => React.ReactNode> = {
  arrow: Shot,
  orb: Shot,
  meteor: Shot,
  slash: Slash,
  flash: Flash,
  column: Column,
  ring: Ground,
  rise: Ground,
  zone: Ground,
  rune: Ground,
}

export function EffectView({ fx, sparks }: ViewProps) {
  const View = VIEWS[fx.kind]
  return <View fx={fx} sparks={sparks} />
}

const IDLE = Object.keys(VIEWS).map(
  (kind, id): Effect => ({
    id,
    kind: kind as EffectKind,
    from: [0, 0],
    to: [0, 0],
    color: '#ffffff',
    at: Number.POSITIVE_INFINITY,
    dur: 1,
    size: 0.2,
  }),
)

/**
 * Un effet de chaque sorte, qui ne part jamais. La carte graphique garde ainsi
 * leurs programmes tout le combat : sans lui, elle les refait à chaque coup.
 */
export function EffectStock({ sparks }: { sparks: Sparks }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    gl.compile(scene, camera)
  }, [gl, scene, camera])
  return IDLE.map((fx) => <EffectView key={fx.id} fx={fx} sparks={sparks} />)
}

export const lookOf = (element: CardElement | null): LookId => element ?? 'NONE'
