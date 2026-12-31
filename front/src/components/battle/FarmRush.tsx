import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

import type { SweepRunLot } from '../../api/campaign.api.ts'
import { cn } from '../../libs/utils.ts'
import { BiomeImage } from '../campaign/BiomeImage.tsx'
import { cardImage } from '../shared/tcg-card/cardImage.ts'
import { playBrawl } from './farmBrawl.ts'
import { rushOpponents } from './farmRushPace.ts'
import { cutoutUrl } from './grid/combat/cutout.ts'

/** De quoi mettre un farm en scène : le décor, l'équipe et ses adversaires. */
export type FarmScene = {
  /** Décor du combat (`boardThemes.ts`). */
  theme?: string
  isBoss: boolean
  enemies: { imageUrl: string | null; power: number }[]
  team: { cardImageUrl: string | null }[]
}

/** Le lot d'un combat, tel qu'il tombe dans la rangée du bas. */
export type RushLoot = {
  outcome: SweepRunLot['outcome']
  icon: ReactNode
  iconClassName: string
  iconStyle?: CSSProperties
  value: string
}

/** Au-delà, on part sans attendre les images : la scène reste lisible. */
const IMAGES_WAIT_MS = 700

/** Le second clic d'un double-clic sur « Relancer » ne passe pas la scène. */
const SKIP_GUARD_MS = 300

/**
 * Courte scène jouée avant le résultat d'un combat multiple : tout le monde se
 * bat dans un nuage de poussière qui grossit à chaque combat, puis éclate sur
 * les vainqueurs et le butin. Un clic la passe.
 *
 * Ce composant ne fait que poser les éléments, repérés par `data-brawl` ;
 * `farmBrawl.ts` les anime.
 */
export function FarmRush({
  scene,
  loots,
  onDone,
}: {
  scene: FarmScene
  loots: RushLoot[]
  onDone: () => void
}) {
  const { t } = useTranslation('combat')
  // Figés à l'ouverture : l'équipe rechargée en route ne relance pas la scène.
  const [cast] = useState(() => castOf(scene, loots))
  const { wins, team, foes, brawlers, standing } = cast
  // Les combats sont ordonnés : leur rang les identifie.
  const slots = loots.map((loot, i) => ({ loot, key: `slot-${i + 1}` }))

  // Les images d'abord : la mêlée n'attend pas un téléchargement.
  const [ready, setReady] = useState(() => [...team, ...foes].every(isLoaded))
  useEffect(() => {
    const go = () => setReady(true)
    const timer = setTimeout(go, IMAGES_WAIT_MS)
    Promise.all([...new Set([...team, ...foes])].map(loadFighter)).then(go)
    return () => clearTimeout(timer)
  }, [team, foes])

  const root = useRef<HTMLDivElement>(null)
  const done = useRef(onDone)
  done.current = onDone
  const [openedAt] = useState(() => performance.now())
  const skip = () => {
    if (performance.now() - openedAt > SKIP_GUARD_MS) {
      onDone()
    }
  }
  useLayoutEffect(() => {
    if (ready && root.current) {
      return playBrawl(root.current, wins, () => done.current())
    }
  }, [ready, wins])

  return (
    <div
      ref={root}
      className="relative isolate h-[min(calc(100dvh-2rem),46rem)] overflow-hidden bg-text"
    >
      <div aria-hidden data-brawl="shake" className="absolute -inset-4">
        {scene.theme && <BiomeImage theme={scene.theme} />}
        <div className="absolute inset-0 bg-[radial-gradient(70%_55%_at_50%_48%,transparent,rgba(27,23,38,0.6))]" />
        {/* Tout se place autour du centre, en pixels d'une scène de 600 × 736
            que `playBrawl` met à l'échelle de la fenêtre. */}
        <div
          data-brawl="stage"
          className={cn(
            'absolute top-1/2 left-1/2 h-0 w-0',
            !ready && 'hidden',
          )}
        >
          {standing.map(({ key, url }, i) => (
            <Spot
              key={key}
              name="standing"
              x={(i - (standing.length - 1) / 2) * 108}
              y={i % 2 ? 192 : 222}
              className={i % 2 ? undefined : 'z-[1]'}
            >
              <Fighter url={url} height={i % 2 ? 300 : 285} />
            </Spot>
          ))}
          <Spot name="cloud" y={22} className="z-[2]">
            <Puffs puffs={RIM} className="bg-text" />
            {brawlers.map(({ key, url, height }) => (
              <Spot key={key} name="brawler" y={60}>
                <Fighter url={url} height={height} />
              </Spot>
            ))}
            <Puffs puffs={PUFFS} className={PUFF_SHADE} />
          </Spot>
          {wins.map((won, i) => (
            <Hit key={slots[i].key} n={i + 1} won={won} />
          ))}
        </div>
      </div>
      <div
        aria-hidden
        data-brawl="flash"
        className="pointer-events-none absolute inset-0 bg-white opacity-0"
      />

      <button
        type="button"
        aria-label={t('combat:farmResult.skipRush')}
        onClick={skip}
        className="absolute inset-0 cursor-pointer outline-none"
      />
      <ul className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap justify-center gap-1.5 bg-linear-to-t from-text/85 to-transparent px-2 pt-14 pb-6 sm:gap-3">
        {slots.map(
          ({ loot, key }) =>
            loot.outcome !== 'SKIPPED' && <Loot key={key} loot={loot} />,
        )}
      </ul>
    </div>
  )
}

/** Qui se bat, et qui reste debout quand le nuage se dissipe. */
function castOf(scene: FarmScene, loots: RushLoot[]) {
  const wins = loots
    .filter((loot) => loot.outcome !== 'SKIPPED')
    .map((loot) => loot.outcome === 'WIN')
  const team = scene.team.map((unit) => unit.cardImageUrl)
  const foes = rushOpponents(scene, wins.length)
  const winners = wins[wins.length - 1] ? team : [...new Set(foes)]
  return {
    wins,
    team,
    foes,
    // Un héros puis un adversaire par combat, dans l'ordre où ils jaillissent.
    brawlers: foes.flatMap((foe, i) => [
      { key: `hero-${i + 1}`, url: team[i % team.length] ?? null, height: 290 },
      { key: `foe-${i + 1}`, url: foe, height: scene.isBoss ? 360 : 290 },
    ]),
    standing: winners
      .slice(0, 5)
      .map((url, i) => ({ url, key: `standing-${i + 1}` })),
  }
}

type Puff = { key: string; x: number; y: number; r: number }

/** Une couronne de bouffées, un peu plus large que haute. */
const ring = (n: number, radius: number, size: number): Puff[] =>
  Array.from({ length: n }, (_, k) => {
    const angle = (k / n) * Math.PI * 2 + radius * 0.01
    return {
      key: `puff-${radius}-${k}`,
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius * 0.74,
      r: size + ((k * 37) % 26),
    }
  })

/** Le contour sombre derrière les combattants, et les volutes devant. */
const RIM = ring(15, 178, 56)
const PUFFS = [...ring(15, 172, 50), ...ring(10, 96, 64), ...ring(4, 34, 64)]
const PUFF_SHADE =
  'bg-[#fffaf0] shadow-[inset_-9px_-13px_0_color-mix(in_srgb,var(--primary-dark)_17%,#fffaf0)]'

function Puffs({ puffs, className }: { puffs: Puff[]; className: string }) {
  return puffs.map(({ key, x, y, r }) => (
    <i
      key={key}
      data-brawl="puff"
      className={cn('absolute rounded-full', className)}
      style={{ left: x - r, top: y - r, width: 2 * r, height: 2 * r }}
    />
  ))
}

/** Un point de la scène, repéré depuis son centre. */
function Spot({
  name,
  x = 0,
  y = 0,
  className,
  children,
}: {
  name: string
  x?: number
  y?: number
  className?: string
  children: ReactNode
}) {
  return (
    <div
      data-brawl={name}
      className={cn('absolute h-0 w-0', className)}
      style={{ left: x, top: y }}
    >
      {children}
    </div>
  )
}

const HIT_FILLS = [
  'fill-amber-500',
  'fill-violet-500',
  'fill-emerald-500',
  'fill-sky-400',
  'fill-pink-500',
]

/** Impact d'un combat : son rang s'il est gagné, une croix rouge sinon. */
function Hit({ n, won }: { n: number; won: boolean }) {
  return (
    <div
      data-brawl="hit"
      className="absolute z-[3] flex h-0 w-0 items-center justify-center"
    >
      <svg
        viewBox="-50 -50 100 100"
        aria-hidden="true"
        className={cn(
          'absolute h-[170px] w-[170px] overflow-visible stroke-white stroke-[5]',
          won ? HIT_FILLS[(n - 1) % HIT_FILLS.length] : 'fill-red-600',
        )}
      >
        <path d="M0-48L9-16 36-34 18-7 48 0 18 9 34 36 8 18 0 48-9 17-35 34-18 8-48 0-17-9-34-35-8-18Z" />
      </svg>
      <b className="absolute whitespace-nowrap font-display text-[52px] leading-none font-black italic tabular-nums text-white [text-shadow:0_3px_0_rgba(27,23,38,0.55)]">
        {won ? `×${n}` : '✕'}
      </b>
      {[0, 1, 2].map((k) => (
        <svg
          key={k}
          data-brawl="spark"
          viewBox="-12 -12 24 24"
          aria-hidden="true"
          className="absolute h-9 w-9 fill-primary-light stroke-white stroke-2 opacity-0"
        >
          <path d="M0-10L3-3 10-3 4 2 6 9 0 5-6 9-4 2-10-3-3-3Z" />
        </svg>
      ))}
    </div>
  )
}

/** Personnage détouré, posé sur ses pieds et centré ; à défaut, sa carte. */
function Fighter({ url, height }: { url: string | null; height: number }) {
  const cut = url ? cutoutUrl(url) : null
  const [whole, setWhole] = useState(cut === null || missingCutouts.has(cut))
  if (!url) {
    return null
  }
  return (
    <img
      src={
        whole
          ? cardImage(url, 'default', false, url).imgProps.src
          : (cut ?? url)
      }
      alt=""
      onError={() => setWhole(true)}
      style={{ height }}
      className={cn(
        'absolute bottom-0 left-0 w-auto max-w-none -translate-x-1/2 object-contain object-bottom',
        whole
          ? 'rounded-2xl border-4 border-white shadow-xl'
          : 'drop-shadow-[0_10px_14px_rgba(27,23,38,0.55)]',
      )}
    />
  )
}

/** Personnages sans image détourée, pour ne pas la redemander à chaque farm. */
const missingCutouts = new Set<string>()

/** Déjà chargés : une relance démarre sans image d'attente. */
const loadedCutouts = new Set<string>()

function isLoaded(url: string | null): boolean {
  const cut = url ? cutoutUrl(url) : null
  return !cut || loadedCutouts.has(cut) || missingCutouts.has(cut)
}

function loadFighter(url: string | null): Promise<void> {
  const cut = url ? cutoutUrl(url) : null
  if (!cut) {
    return Promise.resolve()
  }
  const img = new Image()
  img.src = cut
  return img.decode().then(
    () => {
      loadedCutouts.add(cut)
    },
    () => {
      missingCutouts.add(cut)
    },
  )
}

/** Le lot d'un combat : son icône et son nom, qui retombent du nuage. */
function Loot({ loot }: { loot: RushLoot }) {
  return (
    <li className="w-14">
      <div
        data-brawl="loot"
        className="flex flex-col items-center gap-1.5 opacity-0"
      >
        <span
          className={cn(
            'flex h-12 w-12 items-center justify-center rounded-md shadow-md [&_svg]:h-7 [&_svg]:w-7',
            loot.iconClassName,
            'bg-white',
          )}
          // Une pièce porte sa rareté en fond : ici, c'est l'icône qui la prend.
          style={{ color: loot.iconStyle?.background as string | undefined }}
        >
          {loot.icon}
        </span>
        <b className="whitespace-nowrap font-display text-sm leading-none tabular-nums text-white [text-shadow:0_1px_4px_rgba(27,23,38,0.9)]">
          {loot.value}
        </b>
      </div>
    </li>
  )
}
