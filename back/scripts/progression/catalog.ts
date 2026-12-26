/** Le catalogue du jeu, rangé pour des millions de tirages. */

import { CARD_ROSTER } from '../../src/main/domain/content/card-roster'
import { buildEquipmentCatalog } from '../../src/main/domain/content/equipment.definitions'
import { RARITY_DROP_WEIGHT } from '../../src/main/domain/content/roster-code'
import { isAstralElement } from '../../src/main/domain/gacha/card-pools'
import type { CardArchetype } from '../../src/main/types/domain/combat/archetype.types'

export const RARITIES = [
  'COMMON',
  'UNCOMMON',
  'RARE',
  'EPIC',
  'LEGENDARY',
] as const
export type Rarity = (typeof RARITIES)[number]
export type ByRarity<T> = Record<Rarity, T>

export const byRarity = <T>(of: (rarity: Rarity) => T): ByRarity<T> =>
  Object.fromEntries(RARITIES.map((r) => [r, of(r)])) as ByRarity<T>

export type CatalogCard = {
  id: string
  rarity: Rarity
  element: string
  archetype: CardArchetype
  setId: string
  dropWeight: number
}

/** Les cartes du jeu ; le « set » d'une carte est sa famille. */
export const CARDS: readonly CatalogCard[] = Object.entries(CARD_ROSTER).map(
  ([id, c]) => ({
    id,
    rarity: c.rarity,
    element: c.element,
    archetype: c.archetype,
    setId: c.family,
    dropWeight: RARITY_DROP_WEIGHT[c.rarity],
  }),
)
export const CARD_BY_ID = new Map(CARDS.map((c) => [c.id, c]))

export type Pool = {
  cards: readonly CatalogCard[]
  of: ByRarity<CatalogCard[]>
}
const poolOf = (cards: readonly CatalogCard[]): Pool => ({
  cards,
  of: byRarity((r) => cards.filter((c) => c.rarity === r)),
})
export const NORMAL_POOL = poolOf(
  CARDS.filter((c) => !isAstralElement(c.element)),
)
export const ASTRAL_POOL = poolOf(
  CARDS.filter((c) => isAstralElement(c.element)),
)
export const ELEMENT_POOLS = Object.fromEntries(
  ['FIRE', 'WATER', 'NATURE', 'EARTH'].map((e) => [
    e,
    poolOf(NORMAL_POOL.cards.filter((c) => c.element === e)),
  ]),
) as Record<string, Pool>
export const poolFrom = poolOf

export const FAMILIES = [...new Set(CARDS.map((c) => c.setId))]

export const EQUIPMENT = buildEquipmentCatalog().map((row, i) => ({
  ...row,
  id: String(i),
}))
export type CatalogPiece = (typeof EQUIPMENT)[number]
/** Pièces par emplacement, set et rareté : un tirage n'en parcourt que 2 à 4. */
const pieceIndex = new Map<string, CatalogPiece[]>()
for (const piece of EQUIPMENT) {
  const key = `${piece.slot}/${piece.setKey}/${piece.rarity}`
  pieceIndex.set(key, [...(pieceIndex.get(key) ?? []), piece])
}
export const pick = <T>(list: readonly T[]): T =>
  list[Math.floor(Math.random() * list.length)] as T
export const pieceFor = (slot: string, setKey: string, rarity: string) =>
  pick(pieceIndex.get(`${slot}/${setKey}/${rarity}`) ?? [])
