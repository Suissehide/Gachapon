import gsap from 'gsap'

import { farmRushTiming, RUSH_SPEED } from './farmRushPace.ts'

/** Taille de la scène dessinée ; elle rétrécit avec la fenêtre. */
const STAGE_WIDTH = 560
const STAGE_HEIGHT = 720

/** D'où jaillissent les combattants, à tour de rôle : héros, adversaire… */
const EXITS = [
  { x: -168, y: -49, tilt: -40 },
  { x: 168, y: -59, tilt: 35 },
  { x: -123, y: -122, tilt: -25 },
  { x: 134, y: -133, tilt: 25 },
  { x: -179, y: 14, tilt: -55 },
  { x: 179, y: 3, tilt: 50 },
  { x: 0, y: -154, tilt: 0 },
  { x: -157, y: -101, tilt: -35 },
  { x: 168, y: -91, tilt: 38 },
  { x: 0, y: -143, tilt: 6 },
]

/** Où claque l'impact de chaque combat, en angle autour du nuage. */
const HIT_ANGLES = [-2.5, -0.6, 2.6, 0.5, -1.57]

const cycle = <T>(list: readonly T[], i: number): T => list[i % list.length]

/**
 * Joue la mêlée de `FarmRush` : `wins` donne l'issue de chaque combat. Rend de
 * quoi tout arrêter et remettre en place.
 */
export function playBrawl(
  root: HTMLElement,
  wins: boolean[],
  onDone: () => void,
): () => void {
  const all = (name: string) =>
    gsap.utils.toArray<HTMLElement>(`[data-brawl="${name}"]`, root)
  const { step, end, total } = farmRushTiming(wins.length)

  const ctx = gsap.context(() => {
    const tl = gsap.timeline().timeScale(RUSH_SPEED)
    // `call` et non `onComplete` : la scène se tient un temps sur le butin.
    tl.call(onDone, undefined, total)
    gsap.set(all('stage'), {
      scale: Math.min(
        1,
        root.offsetWidth / STAGE_WIDTH,
        root.offsetHeight / STAGE_HEIGHT,
      ),
    })
    const shake = (at: number, force: number) =>
      tl.to(
        all('shake'),
        {
          keyframes: [
            { x: force, y: -force * 0.7 },
            { x: -force * 0.8, y: force * 0.5 },
            { x: force * 0.5, y: -force * 0.3 },
            { x: 0, y: 0 },
          ],
          duration: 0.2,
        },
        at,
      )

    addCloud(tl, all, { step, end, runs: wins.length })
    all('hit').forEach((hit, i) => {
      const at = 0.2 + i * step
      addHit(tl, hit, cycle(HIT_ANGLES, i), at, step)
      shake(at, wins[i] ? 6 : 10)
    })
    shake(end, 12)
    addFinale(tl, root, all, end)
  }, root)
  return () => ctx.revert()
}

type Pick = (name: string) => HTMLElement[]

/** Le nuage grossit par à-coups, bouillonne et recrache des combattants. */
function addCloud(
  tl: gsap.core.Timeline,
  all: Pick,
  { step, end, runs }: { step: number; end: number; runs: number },
) {
  const cloud = all('cloud')
  tl.fromTo(
    cloud,
    { scale: 0.1 },
    { scale: 0.56, duration: 0.16, ease: 'back.out(2)' },
    0,
  )
  for (let i = 0; i < runs; i++) {
    const scale = 0.62 + (0.24 * (i + 1)) / runs
    tl.to(cloud, { scale, duration: 0.1, ease: 'back.out(3)' }, 0.2 + i * step)
  }
  tl.to(cloud, { scale: '+=0.05', duration: 0.08 }, end - 0.08)
  tl.to(
    cloud,
    { scale: 2.3, opacity: 0, duration: 0.2, ease: 'power2.out' },
    end,
  )

  all('puff').forEach((puff, k) => {
    const angle = k * 1.7
    tl.to(
      puff,
      {
        x: Math.cos(angle) * 17,
        y: Math.sin(angle) * 17,
        scale: 1.16,
        duration: 0.09 + (k % 4) * 0.02,
        yoyo: true,
        repeat: Math.ceil(end / 0.1),
        ease: 'sine.inOut',
      },
      (k % 5) * 0.03,
    )
  })
  all('brawler').forEach((brawler, k) => {
    const { x, y, tilt } = cycle(EXITS, k)
    const at = 0.1 + (k * step) / 2
    tl.fromTo(
      brawler,
      { opacity: 0, x: x * 0.2, y: 80, rotation: tilt, scale: 0.7 },
      { opacity: 1, x, y, scale: 1, duration: 0.1, ease: 'back.out(2)' },
      at,
    )
    tl.to(brawler, { x: x * 0.2, y: 90, scale: 0.6, duration: 0.1 }, at + 0.2)
    tl.set(brawler, { opacity: 0 }, at + 0.3)
  })
}

function addHit(
  tl: gsap.core.Timeline,
  hit: HTMLElement,
  angle: number,
  at: number,
  step: number,
) {
  gsap.set(hit, { x: Math.cos(angle) * 175, y: 82 + Math.sin(angle) * 110 })
  tl.fromTo(
    hit,
    { opacity: 0, scale: 0.2, rotation: -20 },
    { opacity: 1, scale: 1, rotation: -6, duration: 0.1, ease: 'back.out(3)' },
    at,
  )
  tl.to(hit, { opacity: 0, scale: 1.25, duration: 0.1 }, at + step * 0.9)
  hit.querySelectorAll('[data-brawl="spark"]').forEach((spark, k) => {
    const way = angle + (k - 1) * 0.5
    tl.fromTo(
      spark,
      { opacity: 1, x: 0, y: 0 },
      {
        x: Math.cos(way) * 190,
        y: Math.sin(way) * 190,
        rotation: 300,
        duration: step * 0.95,
        ease: 'power2.out',
        // Sans quoi les étoiles se montreraient dès la première image.
        immediateRender: false,
      },
      at,
    )
  })
}

/** Le nuage éclate : les vainqueurs paraissent et le butin jaillit. */
function addFinale(
  tl: gsap.core.Timeline,
  root: HTMLElement,
  all: Pick,
  end: number,
) {
  tl.to(all('flash'), { opacity: 0.8, duration: 0.03 }, end)
  tl.to(all('flash'), { opacity: 0, duration: 0.2 }, end + 0.03)
  tl.fromTo(
    all('standing'),
    { opacity: 0, scale: 0.4, y: -120 },
    {
      opacity: 1,
      scale: 1,
      y: 0,
      duration: 0.24,
      stagger: 0.02,
      ease: 'back.out(1.8)',
    },
    end + 0.04,
  )

  const loots = all('loot')
  loots.forEach((loot, i) => {
    // Positions de mise en page : la fenêtre, elle, s'ouvre encore en zoomant.
    const slot = loot.parentElement as HTMLElement
    const row = slot.offsetParent as HTMLElement
    const fromCentre = {
      x: root.offsetWidth / 2 - (slot.offsetLeft + slot.offsetWidth / 2),
      y:
        root.offsetHeight / 2 -
        (row.offsetTop + slot.offsetTop + slot.offsetHeight / 2),
    }
    const rank = i - (loots.length - 1) / 2
    tl.fromTo(
      loot,
      { opacity: 0, ...fromCentre, scale: 0.3, rotation: -120 },
      {
        opacity: 1,
        x: rank * 14,
        y: fromCentre.y * 1.75 + Math.abs(rank) * 40,
        scale: 1.15,
        rotation: 0,
        duration: 0.2,
        ease: 'power2.out',
      },
      end + 0.02,
    )
    const fall = end + 0.24 + i * 0.035
    tl.to(
      loot,
      { x: 0, y: 0, scale: 1, duration: 0.22, ease: 'power2.in' },
      fall,
    )
    tl.to(loot, { scaleX: 1.14, scaleY: 0.82, duration: 0.05 }, fall + 0.22)
    tl.to(loot, { scaleX: 1, scaleY: 1, duration: 0.09 }, fall + 0.27)
  })
}
