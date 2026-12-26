import { type ThemeId, themeOf } from '../battle/grid/boardThemes.ts'

/** Hauteur où la brume du sol a fini de se lever, en unités de la tour. */
const MIST = 9

/** Le ciel de chaque tour, de la fin de la brume jusqu'au sommet. */
const SKIES: Partial<Record<ThemeId, readonly string[]>> = {
  forge: ['#b4553f', '#c9684f', '#8d4a63', '#4e3560'],
  harbor: ['#b9e2f2', '#8ccdf0', '#6fb4ec', '#8fb0f5'],
  canopy: ['#d3efb8', '#b9ead0', '#93dbe6', '#8ccbf2'],
  monolith: ['#f4d9ae', '#f7e2c4', '#e6cfdd', '#b9b4e6'],
}

/**
 * Le dégradé du ciel sur tout le parcours, du bas vers le haut. Le bas est la
 * brume du décor : le sol y fond sans qu'on voie de bord.
 */
export function climbSky(
  theme: string,
  { ground, height, zoom }: { ground: number; height: number; zoom: number },
): string {
  const { id, haze } = themeOf(theme)
  const colors = SKIES[id] ?? [haze]
  const foot = height - ground + 4 * zoom
  const clear = foot + MIST * zoom
  const stops = colors.map(
    (color, i) =>
      `${color} ${Math.round(clear + (i / colors.length) * (height - clear))}px`,
  )
  return `linear-gradient(to top, ${haze} ${Math.round(foot)}px, ${stops.join(', ')})`
}
