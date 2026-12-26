// Scène three.js du combat de grille et du placement d'équipe :
// plateau d'hexagones vu en isométrie, cartes dressées comme des figurines,
// effets de sorts en WebGL, barres et nombres en HTML par-dessus pour rester
// nets. Fond transparent : la scène se pose sur la page.
import { Line } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { type PointLight, Vector3 } from 'three'

import type { GridBoard } from '../../../api/combat.api.ts'
import { themeOf } from './boardThemes.ts'
import type { Shake } from './combat/camera.ts'
import {
  type Anim,
  BUFFS,
  choreograph,
  elementColor,
  type FloatFx,
  getAnim,
  statusGround,
  type TagFx,
} from './combat/choreography.ts'
import { nowSec, pulse } from './combat/clock.ts'
import { type Effect, EffectStock, EffectView } from './combat/EffectView.tsx'
import { createSparks, SparkField } from './combat/particles.tsx'
import { TAUNT_COLOR } from './combat/UnitHud.tsx'
import { UnitPiece } from './combat/UnitPiece.tsx'
import { CAM_LOOK, CAM_POS, fitOf, frameOf } from './framing.ts'
import { Pace } from './Pace.tsx'
import {
  boardCells,
  type Cell,
  cell,
  cellId,
  deployIds,
  type Fighter,
  obstacleCells,
  rimCells,
  type TickFx,
  toOffset,
} from './replay.ts'
import {
  cellWorld,
  type PinchView,
  type Point,
  pinchView,
} from './sceneMath.ts'
import {
  Obstacle,
  TILE_TOP,
  Tile,
  useTileMaterials,
} from './scenery/BoardTiles.tsx'
import { hash } from './scenery/noise.ts'
import { Scenery } from './scenery/Scenery.tsx'
import { useGraphics } from './useGraphics.ts'

// ── Repère du plateau ────────────────────────────────────────────────────────

/**
 * Vue isométrique : caméra orthographique fixe, tournée de 45° autour du
 * plateau. Ton équipe est en bas à gauche, l'adversaire en haut à droite.
 */
const EYE = new Vector3(...CAM_POS)
const TARGET = new Vector3(...CAM_LOOK)
/** Ce que le socle dépasse de la case de terre la plus lointaine. */
const SOCLE_MARGIN = 1.1
const CAM_BACK = 40
/** Durée de l'annonce d'un statut à vitesse normale, en ms. */
const STAMP_MS = 1500
const calm =
  typeof matchMedia === 'function' &&
  matchMedia('(prefers-reduced-motion: reduce)').matches

// ── Cases ────────────────────────────────────────────────────────────────────

const ZONE_COLOR = { A: '#f7dfa3', B: '#f4c3cd' } as const
/** Sort de l'unité choisie : sa zone, et la portée de ses attaques. */
const MARK_COLOR = { zone: '#a78bfa', reach: '#ddd6fe' } as const

// ── Provocation ──────────────────────────────────────────────────────────────

/** Un trait tendu au sol entre chaque unité provoquée et celle qui la force à la viser. */
function TauntLinks({ fighters }: { fighters: Fighter[] }) {
  return fighters.flatMap((f) => {
    const taunt = f.alive && f.statuses.find((s) => s.id === 'TAUNT')
    const by = taunt && fighters.find((o) => o.id === taunt.source && o.alive)
    if (!by) {
      return []
    }
    return <TauntLink key={f.id} from={cellWorld(f)} to={cellWorld(by)} />
  })
}

function TauntLink({
  from: [ax, az],
  to: [bx, bz],
}: {
  from: readonly [number, number]
  to: readonly [number, number]
}) {
  return (
    <Line
      points={[
        [ax, TILE_TOP + 0.06, az],
        [bx, TILE_TOP + 0.06, bz],
      ]}
      color={TAUNT_COLOR}
      lineWidth={4}
      dashed
      dashSize={0.35}
      gapSize={0.2}
      transparent
      opacity={0.9}
    />
  )
}

/** Une seule lumière pour tous les sorts : elle se pose sur qui incante. */
function CastLight({ casting }: { casting: Fighter | null }) {
  const light = useRef<PointLight>(null)
  useFrame((_, dt) => {
    const l = light.current
    if (!l) {
      return
    }
    if (casting) {
      const [x, z] = cellWorld(casting)
      l.position.set(x - 0.7, 1.6, z + 0.7)
      l.color.set(elementColor(casting))
    }
    l.intensity += ((casting ? 28 : 0) - l.intensity) * (1 - Math.exp(-dt * 7))
  })
  return <pointLight ref={light} intensity={0} distance={7} />
}

// ── Caméra : isométrique et fixe, cadrée une fois sur le plateau ─────────────

function IsoCamera({
  shake,
  casting,
  fit,
}: {
  shake: { current: Shake }
  /** Un sort se prépare : la vue se resserre un peu. */
  casting: boolean
  /** Facteur de cadrage : sous 1 pour un grand plateau, au-dessus pour un petit. */
  fit: number
}) {
  const view = usePinchZoom()
  const focus = useRef(0)
  useFrame(({ camera, size }, dt) => {
    camera.position.copy(EYE)
    // Une brève secousse latérale quand un gros coup touche.
    const quake = calm ? -1 : pulse(nowSec(), shake.current.at, 0.34)
    if (quake >= 0) {
      const s = Math.sin(quake * 50) * 0.12 * shake.current.force * (1 - quake)
      camera.position.x += s
      camera.position.z += s
    }
    const aim = casting && !calm ? 1 : 0
    focus.current += (aim - focus.current) * (1 - Math.exp(-dt * 5))
    // Le plateau remonte dans le cadre : le bas de l'écran porte les cartes du
    // joueur.
    const { base, lift } = frameOf(size.width, size.height, fit)
    const { scale, x, y } = view.current
    const zoom = base * scale * (1 + focus.current * 0.05)
    camera.zoom = zoom
    camera.lookAt(TARGET)
    view.anchor = [size.width / 2, size.height / 2 - lift]
    view.size = [size.width, size.height]
    // Le zoom à deux doigts grossit autour du point ci-dessus, puis décale.
    camera.translateY(-(lift - y) / zoom)
    camera.translateX(-x / zoom)
    // Reculée sur son axe (vue orthographique : rien ne change de taille), pour
    // que le sol au bas d'un écran haut ne passe pas derrière la caméra.
    camera.translateZ(CAM_BACK)
    camera.updateProjectionMatrix()
  })
  return null
}

/**
 * Pincer à deux doigts zoome sur le plateau, les glisser le déplace ; à la
 * souris, la molette zoome vers le curseur. Un doigt seul garde son rôle
 * (toucher une case, faire défiler la page) ; un geste à deux doigts ne vaut
 * jamais toucher une case.
 */
function usePinchZoom() {
  const el = useThree((s) => s.gl.domElement)
  const [state] = useState(() => ({
    current: { scale: 1, x: 0, y: 0 } as PinchView,
    anchor: [0, 0] as Point,
    size: [1, 1] as Point,
  }))
  useEffect(() => {
    const touches = new Map<number, Point>()
    let start: { view: PinchView; mid: Point; dist: number } | null = null
    // Vrai du deuxième doigt posé jusqu'au dernier levé.
    let pinching = false
    const local = (e: MouseEvent): Point => {
      const r = el.getBoundingClientRect()
      return [e.clientX - r.left, e.clientY - r.top]
    }
    const measure = () => {
      const [a, b] = [...touches.values()]
      return {
        mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as Point,
        dist: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])),
      }
    }
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') {
        return
      }
      touches.set(e.pointerId, local(e))
      if (touches.size === 2) {
        pinching = true
        start = { view: state.current, ...measure() }
      }
      if (pinching) {
        e.stopPropagation()
      }
    }
    const move = (e: PointerEvent) => {
      if (!touches.has(e.pointerId)) {
        return
      }
      touches.set(e.pointerId, local(e))
      if (!pinching) {
        return
      }
      e.stopPropagation()
      if (start && touches.size === 2) {
        state.current = pinchView(
          start.view,
          start,
          measure(),
          state.anchor,
          state.size,
        )
      }
    }
    const up = (e: PointerEvent) => {
      if (!touches.delete(e.pointerId)) {
        return
      }
      if (pinching) {
        e.stopPropagation()
      }
      start = null
      if (touches.size === 0) {
        pinching = false
      }
    }
    const wheel = (e: WheelEvent) => {
      // Chrome et Edge livrent le pincement du trackpad en molette avec Ctrl, à
      // petits pas : il zoome toujours le plateau, jamais la page.
      const pinch = e.ctrlKey
      // En vue normale, descendre fait défiler la page comme ailleurs.
      if (!pinch && state.current.scale <= 1 && e.deltaY > 0) {
        return
      }
      e.preventDefault()
      // Molette en lignes (Firefox) : ramenée en pixels.
      const delta = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY
      const at = local(e)
      state.current = pinchView(
        state.current,
        { mid: at, dist: 1 },
        { mid: at, dist: Math.exp(-delta * (pinch ? 0.01 : 0.002)) },
        state.anchor,
        state.size,
      )
    }
    // En capture sur le canevas : les gestes à deux doigts n'atteignent pas
    // les cases, dont les écouteurs sont sur le conteneur.
    const opts = { capture: true }
    el.addEventListener('pointerdown', down, opts)
    el.addEventListener('pointermove', move, opts)
    el.addEventListener('pointerup', up, opts)
    el.addEventListener('pointercancel', up, opts)
    el.addEventListener('wheel', wheel, { passive: false })
    // Le navigateur garde le défilement à un doigt mais laisse le pincement.
    el.style.touchAction = 'pan-x pan-y'
    return () => {
      el.removeEventListener('pointerdown', down, opts)
      el.removeEventListener('pointermove', move, opts)
      el.removeEventListener('pointerup', up, opts)
      el.removeEventListener('pointercancel', up, opts)
      el.removeEventListener('wheel', wheel)
    }
  }, [el, state])
  return state
}

type SlotStore = {
  get: () => ReactNode
  set: (children: ReactNode) => void
  subscribe: (listener: () => void) => () => void
}

function createSlot(first: ReactNode): SlotStore {
  let children = first
  const listeners = new Set<() => void>()
  return {
    get: () => children,
    set: (next) => {
      children = next
      for (const listener of listeners) {
        listener()
      }
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/** Un contenu de canevas qui se met à jour sans rendre `Canvas` lui-même. */
function useSlot(children: ReactNode): SlotStore {
  const [slot] = useState(() => createSlot(children))
  useLayoutEffect(() => slot.set(children))
  return slot
}

const Slot = ({ slot }: { slot: SlotStore }) =>
  useSyncExternalStore(slot.subscribe, slot.get)

// ── Scène ────────────────────────────────────────────────────────────────────

type Props = {
  /** Le plateau joué : ses cases bloquées portent un rocher. */
  board: GridBoard
  fighters: Fighter[]
  frame: { tick: number; fx: TickFx | null }
  tickMs: number
  placing: boolean
  selected: string | null
  casting: Fighter | null
  onCellClick: (at: Cell) => void
  /** Cases teintées par le sort de l'unité choisie, en `cellId`. */
  marks?: { reach: Set<string>; zone: Set<string> }
  /** Appelé quand le canevas est prêt à dessiner. */
  onReady?: () => void
}

export function GridBattleScene({
  board,
  fighters,
  frame,
  tickMs,
  placing,
  selected,
  casting,
  onCellClick,
  marks,
  onReady,
}: Props) {
  const anims = useRef(new Map<string, Anim>())
  const nextId = useRef(0)
  const shake = useRef<Shake>({ at: -10, force: 0 })
  const [sparks] = useState(createSparks)
  const slots = useRef<Record<string, number>>({})
  const [effects, setEffects] = useState<Effect[]>([])
  const [floats, setFloats] = useState<FloatFx[]>([])
  const [tags, setTags] = useState<TagFx[]>([])
  const cells = useMemo(() => boardCells(board), [board])
  const obstacles = useMemo(() => obstacleCells(board), [board])
  const theme = themeOf(board.theme)
  const materialOf = useTileMaterials(theme)
  const layout = useMemo(() => {
    const ground = [...cells, ...obstacles].map(cellWorld)
    // Le socle déborde du terrain ; la vue se règle sur lui.
    const reach =
      Math.max(...rimCells(board).map((at) => Math.hypot(...cellWorld(at)))) +
      SOCLE_MARGIN
    return {
      ground,
      holes: (board.holes ?? []).map((at) => cellWorld(toOffset(at))),
      reach,
      fit: fitOf(reach),
      zoneA: deployIds(board, 'A'),
      zoneB: deployIds(board, 'B'),
    }
  }, [board, cells, obstacles])

  // Traduit les effets du pas de temps en animations, sorts et nombres.
  // `frame` change d'identité à chaque pas de temps, `fighters` est stable
  // pendant un combat : l'effet joue donc une fois par pas.
  useEffect(() => {
    const fx = frame.fx
    if (!fx) {
      // La lecture repart : les cartes brisées reviennent entières.
      for (const anim of anims.current.values()) {
        anim.deadAt = 0
      }
      sparks.clear()
      setEffects((prev) => (prev.length > 0 ? [] : prev))
      setFloats((prev) => (prev.length > 0 ? [] : prev))
      setTags((prev) => (prev.length > 0 ? [] : prev))
      return
    }
    const animOf = (id: string) => getAnim(anims.current, id)
    const now = nowSec()
    const byId = (id: string) => fighters.find((f) => f.id === id)
    const spawned: Effect[] = []
    const add = (e: Omit<Effect, 'id'>) =>
      spawned.push({ ...e, id: nextId.current++ })
    const delays = choreograph({
      fx,
      now,
      tickMs,
      fighters,
      rocks: obstacles.map(cellWorld),
      spotOf: cellWorld,
      animOf,
      add,
      burst: sparks.burst,
      shake: (at, force) => {
        shake.current = { at, force }
      },
    })

    const labels = fx.events.map((ev): FloatFx => {
      const delay = delays[ev.target] ?? 0.1
      // Emplacement tournant par unité, d'un pas de temps à l'autre : deux
      // nombres rapprochés ne se recouvrent pas.
      const slot = slots.current[ev.target] ?? 0
      slots.current[ev.target] = slot + 1
      return {
        ...ev,
        id: nextId.current++,
        slot: slot % 3,
        delayMs: delay * 1000,
      }
    })

    // Statuts : le tampon part après le coup qui les porte, l'un après l'autre.
    const stamp = Math.max(900, (STAMP_MS * tickMs) / 250)
    const stacks: Record<string, number> = {}
    const stamped = fx.afflictions.map((af): TagFx => {
      const stack = stacks[af.target] ?? 0
      stacks[af.target] = stack + 1
      const delay = (delays[af.target] ?? 0) + 0.12 + stack * 0.14
      const target = byId(af.target)
      if (target) {
        if (!af.resisted) {
          const anim = animOf(af.target)
          anim.statusAt = now + delay
          anim.statusGood = BUFFS.has(af.status)
        }
        add(statusGround(af, cellWorld(target), now + delay))
      }
      return {
        ...af,
        id: nextId.current++,
        stack: stack % 3,
        delayMs: delay * 1000,
        durMs: stamp,
      }
    })

    setEffects((prev) => [
      ...prev.filter((e) => e.at + e.dur > now - 0.3),
      ...spawned,
    ])
    setTags((prev) => [...prev.slice(-20), ...stamped])
    // Les nombres vivent 1,2 s : on garde ceux des derniers pas de temps.
    setFloats((prev) => [...prev.slice(-30), ...labels])
  }, [frame, fighters, tickMs, obstacles, sparks])

  const { tier: current, dpr, onSlow } = useGraphics()
  // Rebâtir le décor fige l'image : en plein combat, on attend le suivant.
  const [tier] = useState(current)

  // Le sort de l'unité choisie passe avant le camp, le camp avant le thème.
  const tileColor = (id: string) => {
    if (marks?.zone.has(id)) {
      return MARK_COLOR.zone
    }
    if (marks?.reach.has(id)) {
      return MARK_COLOR.reach
    }
    if (layout.zoneA.has(id)) {
      return ZONE_COLOR.A
    }
    return layout.zoneB.has(id) ? ZONE_COLOR.B : theme.tile
  }

  const slot = useSlot(
    <>
      <Pace onSlow={onSlow} />
      <IsoCamera shake={shake} casting={casting !== null} fit={layout.fit} />
      <CastLight casting={casting} />

      <Scenery
        board={board}
        theme={theme}
        land={layout.ground}
        holes={layout.holes}
        reach={layout.reach}
        tier={tier}
      />
      {obstacles.map((at, i) => (
        <Obstacle
          key={cellId(at)}
          spot={cellWorld(at)}
          index={i}
          turn={hash(at.c, at.r) * Math.PI * 2}
          theme={theme}
          materialOf={materialOf}
        />
      ))}
      {cells.map((at) => {
        const id = cellId(at)
        return (
          <Tile
            key={id}
            spot={cellWorld(at)}
            color={tileColor(id)}
            tone={Math.floor(hash(at.c, at.r, 5) * 4)}
            materialOf={materialOf}
            onClick={
              placing && layout.zoneA.has(id)
                ? () => onCellClick(at)
                : undefined
            }
          />
        )
      })}

      {fighters.map((f) => (
        <UnitPiece
          key={f.id}
          fighter={f}
          anim={getAnim(anims.current, f.id)}
          casting={casting?.id === f.id}
          selected={selected === f.id}
          placing={placing}
          tickMs={placing ? 400 : tickMs}
          floats={floats.filter((fl) => fl.target === f.id)}
          tags={tags.filter((tag) => tag.target === f.id)}
          onClick={placing ? () => onCellClick(cell(f.c, f.r)) : undefined}
        />
      ))}
      <TauntLinks fighters={fighters} />
      {effects.map((fx) => (
        <EffectView key={fx.id} fx={fx} sparks={sparks} />
      ))}
      <SparkField sparks={sparks} />
      {/* Jamais vu : gardé prêt, comme les effets. */}
      <group visible={false}>
        <TauntLink from={[0, 0]} to={[1, 0]} />
      </group>
      <EffectStock sparks={sparks} />
    </>,
  )
  const ready = useRef(onReady)
  // Gardé tel quel d'un rendu à l'autre : quand `Canvas` se rend de nouveau,
  // r3f redimensionne le canevas, donc le vide et le réalloue.
  const canvas = useMemo(
    () => (
      <Canvas
        orthographic
        flat
        shadows
        dpr={dpr}
        gl={{ alpha: true, antialias: true }}
        camera={{ position: EYE.toArray(), near: 0.1, far: 120 + CAM_BACK }}
        onCreated={() => ready.current?.()}
        // Hors flux : un canevas dans le flux garde sa hauteur en pixels et
        // empêche son conteneur de rétrécir avec la fenêtre.
        style={{ background: 'transparent', position: 'absolute', inset: 0 }}
      >
        <Slot slot={slot} />
      </Canvas>
    ),
    [slot, dpr],
  )

  return (
    <>
      <style>{`@keyframes gridPop {
        0% { transform: translate(-50%, 10px) scale(0.3); opacity: 0 }
        14% { transform: translate(-50%, -14px) scale(1.3); opacity: 1 }
        28% { transform: translate(-50%, -10px) scale(1); opacity: 1 }
        75% { transform: translate(-50%, -30px) scale(1); opacity: 1 }
        100% { transform: translate(-50%, -44px) scale(0.9); opacity: 0 }
      }
      @keyframes gridStamp {
        0% { transform: translate(-50%, -22px) scale(1.9) rotate(-8deg); opacity: 0 }
        9% { transform: translate(-50%, 0) scale(0.9) rotate(-3deg); opacity: 1 }
        16% { transform: translate(-50%, 0) scale(1.08) rotate(-2deg) }
        24% { transform: translate(-50%, 0) scale(1) rotate(-2deg) }
        74% { transform: translate(-50%, 0) scale(1) rotate(-2deg); opacity: 1 }
        100% { transform: translate(-50%, -30px) scale(0.25) rotate(0); opacity: 0 }
      }
      @keyframes gridResist {
        0% { transform: translate(-50%, -22px) scale(1.9) rotate(-8deg); opacity: 0 }
        9% { transform: translate(-50%, 0) scale(0.9) rotate(-3deg); opacity: 1 }
        20% { transform: translate(calc(-50% - 5px), 0) rotate(-2deg) }
        28% { transform: translate(calc(-50% + 5px), 0) rotate(-2deg) }
        36% { transform: translate(-50%, 0) rotate(-2deg) }
        70% { transform: translate(-50%, 0) rotate(-2deg); opacity: 1 }
        100% { transform: translate(-50%, 16px) rotate(-2deg); opacity: 0 }
      }
      @keyframes gridFade {
        0%, 100% { transform: translate(-50%, 0); opacity: 0 }
        15%, 75% { transform: translate(-50%, 0); opacity: 1 }
      }
      @keyframes gridOut {
        to { opacity: 0; transform: scale(0.8) }
      }
      @keyframes gridChipIn {
        0% { transform: scale(0); }
        60% { transform: scale(1.35); }
        100% { transform: scale(1); }
      }
      .grid-stamp { animation: gridStamp 1500ms cubic-bezier(0.2, 0.8, 0.3, 1) both }
      .grid-stamp.resisted { animation-name: gridResist }
      .grid-chip { animation: gridChipIn 420ms ease-out both }
      @media (prefers-reduced-motion: reduce) {
        .grid-stamp, .grid-stamp.resisted { animation-name: gridFade }
        .grid-chip { animation: none }
      }`}</style>
      {canvas}
    </>
  )
}
