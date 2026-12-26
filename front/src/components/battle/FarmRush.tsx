import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

import type { SweepRunLot } from '../../api/campaign.api.ts'
import { cn } from '../../libs/utils.ts'
import { BiomeImage } from '../campaign/BiomeImage.tsx'
import { cardImage } from '../shared/tcg-card/cardImage.ts'
import { farmRushTiming, rushOpponents } from './farmRushPace.ts'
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

/**
 * Courte scène jouée avant le résultat d'un combat multiple : l'équipe fonce,
 * les adversaires valsent, un lot tombe par combat. Un clic la passe. Tout est
 * en keyframes CSS (`farmRush*`, `_globals.css`), décalées combat par combat.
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
  const played = loots.filter((loot) => loot.outcome !== 'SKIPPED').length
  const { step, lead, total } = farmRushTiming(played)
  // Les combats sont figés et ordonnés : leur rang les identifie.
  const slots = loots.map((loot, i) => ({ loot, i, key: `slot-${i + 1}` }))
  const duels = useMemo(() => {
    const opponents = rushOpponents(scene, played)
    return opponents.map((enemy, i) => ({
      key: `duel-${i + 1}`,
      enemy,
      hero: scene.team[i % scene.team.length]?.cardImageUrl ?? null,
    }))
  }, [scene, played])

  // Les images d'abord : un combat de 300 ms n'attend pas un téléchargement.
  const [ready, setReady] = useState(false)
  const urls = useRef(duels.flatMap((duel) => [duel.enemy, duel.hero]))
  useEffect(() => {
    const go = () => setReady(true)
    const timer = setTimeout(go, IMAGES_WAIT_MS)
    Promise.all([...new Set(urls.current)].map(loadFighter)).then(go)
    return () => clearTimeout(timer)
  }, [])

  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    if (!ready) {
      return
    }
    const timer = setTimeout(() => done.current(), total)
    return () => clearTimeout(timer)
  }, [ready, total])

  return (
    <div
      className="relative flex h-[min(calc(100dvh-2rem),46rem)] flex-col"
      style={{ '--farm-step': `${step}ms` } as CSSProperties}
    >
      <div
        className="relative min-h-0 flex-1 isolate overflow-hidden bg-text [container-type:inline-size]"
        aria-hidden
      >
        <div
          className="absolute -inset-2"
          style={
            ready
              ? {
                  animation: `farmRushShake var(--farm-step) linear ${lead}ms ${played}`,
                }
              : undefined
          }
        >
          {scene.theme && <BiomeImage theme={scene.theme} />}
          <div className="absolute inset-0 bg-[radial-gradient(75%_60%_at_50%_60%,transparent,rgba(27,23,38,0.6))]" />
        </div>
        {ready &&
          duels.map(({ key, enemy, hero }, i) => (
            <Duel
              key={key}
              n={i + 1}
              enemy={enemy}
              hero={hero}
              boss={scene.isBoss}
              won={loots[i].outcome === 'WIN'}
              delay={lead + i * step}
              last={i === played - 1}
            />
          ))}
      </div>

      {/* Au-dessus de la scène : le butin part de l'impact et retombe ici. */}
      <div className="pointer-events-none relative z-10 border-t border-border bg-[#fbf8f3] px-4 pt-4 pb-6 text-center">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-primary">
          {t('combat:farmResult.rushing')}
        </p>
        <ul className="mt-3 flex justify-center gap-2 sm:gap-3">
          {slots.map(({ loot, i, key }) => (
            <LootSlot
              key={key}
              loot={loot}
              shift={(loots.length - 1) / 2 - i}
              delay={ready ? lead + (i + 0.5) * step : null}
            />
          ))}
        </ul>
      </div>

      <button
        type="button"
        aria-label={t('combat:farmResult.skipRush')}
        onClick={onDone}
        className="absolute inset-0 z-[5] cursor-pointer outline-none"
      />
    </div>
  )
}

/** Un combat : l'adversaire surgit, un héros le traverse, il s'envole. */
function Duel({
  n,
  enemy,
  hero,
  boss,
  won,
  delay,
  last,
}: {
  n: number
  enemy: string | null
  hero: string | null
  boss: boolean
  won: boolean
  delay: number
  last: boolean
}) {
  const play = (name: string, steps: number, from = 0): CSSProperties => ({
    animation: `${name} calc(var(--farm-step) * ${steps}) linear calc(${delay}ms + var(--farm-step) * ${from}) both`,
  })
  return (
    <>
      <div
        className={cn(
          'absolute bottom-[7%] left-[62%] w-0',
          boss ? 'h-[82%]' : 'h-[64%]',
        )}
        style={
          {
            // Le vaincu s'envole devant celui qui le remplace.
            zIndex: 20 - n,
            '--farm-end': last ? 1 : 0,
            ...play(won ? 'farmRushKo' : 'farmRushHold', 1.7, -0.2),
          } as CSSProperties
        }
      >
        <Fighter url={enemy} />
      </div>
      <div
        className="absolute bottom-[5%] left-1/2 z-20 h-[70%] w-0"
        style={play(won ? 'farmRushDash' : 'farmRushRepelled', 1.5, -0.2)}
      >
        <Fighter url={hero} />
      </div>
      <div
        className="absolute inset-0 z-20 bg-[radial-gradient(45%_55%_at_62%_58%,rgba(255,255,255,0.95),rgba(253,230,138,0.45)_45%,transparent_75%)] opacity-0"
        style={play('farmRushFlash', 0.6, 0.48)}
      />
      <svg
        viewBox="0 0 200 200"
        aria-hidden="true"
        className="absolute top-[58%] left-[62%] z-20 h-[86%] max-w-none overflow-visible opacity-0"
        style={
          {
            '--farm-tilt': `${[-28, 24, -62, 58, -8][n % 5]}deg`,
            ...play('farmRushSlash', 0.8, 0.42),
          } as CSSProperties
        }
      >
        <path
          d="M-10 108 Q100 62 210 96 Q100 84 -10 108Z"
          className={won ? 'fill-white' : 'fill-red-400'}
        />
        <path
          d="M6 118 Q104 88 192 104 Q104 100 6 118Z"
          className={won ? 'fill-primary-light' : 'fill-red-500'}
        />
      </svg>
      {won && (
        <b
          className="absolute top-4 left-5 z-20 font-display text-5xl font-black italic tabular-nums text-white opacity-0 [text-shadow:0_3px_0_rgba(27,23,38,0.55),0_8px_22px_rgba(245,158,11,0.8)] sm:text-6xl"
          style={play(last ? 'farmRushCountLast' : 'farmRushCount', 1, 0.5)}
        >
          ×{n}
        </b>
      )}
    </>
  )
}

/** Personnage détouré, posé sur ses pieds et centré ; à défaut, sa carte. */
function Fighter({ url }: { url: string | null }) {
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
      className={cn(
        'absolute bottom-0 left-0 h-full w-auto max-w-[70cqw] -translate-x-1/2 object-contain object-bottom',
        whole
          ? 'rounded-2xl border-4 border-white shadow-xl'
          : 'drop-shadow-[0_10px_14px_rgba(27,23,38,0.55)]',
      )}
    />
  )
}

/** Personnages sans image détourée, pour ne pas la redemander à chaque farm. */
const missingCutouts = new Set<string>()

function loadFighter(url: string | null): Promise<void> {
  const cut = url ? cutoutUrl(url) : null
  if (!cut) {
    return Promise.resolve()
  }
  const img = new Image()
  img.src = cut
  return img.decode().catch(() => {
    missingCutouts.add(cut)
  })
}

/** Case d'un combat : vide, puis son lot y retombe depuis l'impact. */
function LootSlot({
  loot,
  shift,
  delay,
}: {
  loot: RushLoot
  /** Rang de la case depuis le milieu de la rangée : d'où vient le lot. */
  shift: number
  delay: number | null
}) {
  const skipped = loot.outcome === 'SKIPPED'
  return (
    <li className="relative h-[68px] w-14 rounded-2xl border-[1.5px] border-dashed border-text/20">
      {delay !== null && !skipped && (
        <div
          className="absolute -inset-[1.5px] flex flex-col items-center justify-center gap-1 rounded-2xl border border-border bg-white shadow-md"
          style={
            {
              '--farm-shift': shift,
              animation: `farmRushLoot 420ms linear ${delay}ms both`,
            } as CSSProperties
          }
        >
          <span
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-lg',
              loot.iconClassName,
            )}
            style={loot.iconStyle}
          >
            {loot.icon}
          </span>
          <b className="max-w-full truncate px-1 font-display text-[11px] leading-none tabular-nums text-text">
            {loot.value}
          </b>
        </div>
      )}
    </li>
  )
}
