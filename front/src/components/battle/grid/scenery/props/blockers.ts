// Ce qui bloque une case : plusieurs modèles par décor, chacun lisible d'un
// coup d'œil, plus haut qu'une carte et tenu dans l'hexagone.
import type { ThemeId } from '../../boardThemes.ts'
import {
  CYAN,
  cluster,
  giantMushrooms,
  mineCart,
  PINK,
  VIOLET,
} from './blockers/crystal.ts'
import {
  iceSpires,
  logs,
  mossyRock,
  snowman,
  snowyRock,
  stump,
} from './blockers/nature.ts'
import {
  armillary,
  bellShrine,
  bogTotem,
  giantClam,
  hollowTrunk,
  mossGuardian,
  pitcherPlant,
  sacredPine,
  stormCoil,
  sunkenAnchor,
  thunderstone,
  wingedStele,
} from './blockers/realms.ts'
import {
  brokenColumn,
  crypt,
  hauntedTree,
  ruinedWall,
} from './blockers/ruins.ts'
import {
  bellBuoy,
  crystalLens,
  honeyHive,
  hornedAnvil,
  mossSnail,
  runeArch,
  smithHearth,
  titanHand,
} from './blockers/towers.ts'
import {
  brokenObelisk,
  cargo,
  emberRock,
  hoodoo,
  organ,
  reef,
} from './blockers/wild.ts'
import type { PropModel } from './shared.ts'

export const BLOCKERS: Record<ThemeId, () => PropModel[]> = {
  meadow: () => [mossyRock(), stump(), logs()],
  lava: () => [organ(), emberRock()],
  water: () => [reef(), cargo()],
  crystal: () => [cluster(CYAN, PINK, VIOLET), mineCart(), giantMushrooms()],
  snow: () => [iceSpires(), snowman(), snowyRock()],
  sand: () => [hoodoo(), brokenObelisk()],
  stone: () => [brokenColumn(), ruinedWall()],
  shadow: () => [crypt(), hauntedTree()],
  forest: () => [hollowTrunk(), mossGuardian()],
  swamp: () => [pitcherPlant(), bogTotem()],
  abyss: () => [giantClam(), sunkenAnchor()],
  storm: () => [thunderstone(), stormCoil()],
  sanctuary: () => [bellShrine(), sacredPine()],
  throne: () => [armillary(), wingedStele()],
  forge: () => [hornedAnvil(), smithHearth()],
  harbor: () => [bellBuoy(), crystalLens()],
  canopy: () => [honeyHive(), mossSnail()],
  monolith: () => [titanHand(), runeArch()],
}
