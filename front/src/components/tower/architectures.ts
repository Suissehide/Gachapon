import type { ThemeId } from '../battle/grid/boardThemes.ts'
import { canopyTower } from './architecture/canopy.ts'
import { forgeTower } from './architecture/forge.ts'
import { harborTower } from './architecture/harbor.ts'
import type { Architecture } from './architecture/kit.ts'
import { monolithTower } from './architecture/monolith.ts'

const TOWERS: Partial<Record<ThemeId, Architecture>> = {
  forge: forgeTower,
  harbor: harborTower,
  canopy: canopyTower,
  monolith: monolithTower,
}

/** L'architecture d'une tour, selon son décor. */
export const architectureOf = (theme: string): Architecture =>
  TOWERS[theme as ThemeId] ?? monolithTower
