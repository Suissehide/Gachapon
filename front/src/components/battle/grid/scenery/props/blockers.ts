// Ce qui bloque une case : plusieurs modèles par décor, chacun lisible d'un
// coup d'œil, plus haut qu'une carte et tenu dans l'hexagone.
import type { ThemeId } from '../../boardThemes.ts'
import {
  iceSpires,
  logs,
  mossyRock,
  snowman,
  snowyRock,
  stump,
} from './blockers/nature.ts'
import {
  brokenColumn,
  crypt,
  hauntedTree,
  ruinedWall,
} from './blockers/ruins.ts'
import {
  brokenObelisk,
  CYAN,
  cargo,
  cluster,
  emberRock,
  geode,
  hoodoo,
  organ,
  PINK,
  reef,
  VIOLET,
} from './blockers/wild.ts'
import type { PropModel } from './shared.ts'

export const BLOCKERS: Record<ThemeId, () => PropModel[]> = {
  meadow: () => [mossyRock(), stump(), logs()],
  lava: () => [organ(), emberRock()],
  water: () => [reef(), cargo()],
  crystal: () => [
    cluster(CYAN, PINK, VIOLET),
    geode(),
    cluster(VIOLET, CYAN, PINK),
  ],
  snow: () => [iceSpires(), snowman(), snowyRock()],
  sand: () => [hoodoo(), brokenObelisk()],
  stone: () => [brokenColumn(), ruinedWall()],
  shadow: () => [crypt(), hauntedTree()],
}
