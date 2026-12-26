/** Un scénario : ce qu'on change au jeu, et rien d'autre. */

import type { SkillEffectType } from '../../src/generated/client'
import { SHOP_ITEMS } from '../../src/main/domain/content/shop.definitions'
import { DEFAULTS } from '../../src/main/infra/config/config.service'

type Rarity = 'COMMON' | 'UNCOMMON' | 'RARE' | 'EPIC' | 'LEGENDARY'

export type Tuning = {
  config: Partial<Record<keyof typeof DEFAULTS, number>>
  /** Prix de boutique remplacés, par nom français. */
  shopCosts?: Record<string, number>
  /** Achète par la liste de vœux les doublons qui manquent à son équipe. */
  buysCopies?: boolean
  /** Prix d'un doublon qui manque pour monter d'un palier. */
  copyPrice?: Partial<Record<Rarity, number>>
  /** Multiplie les poids de tirage d'une rareté. */
  dropWeight?: Partial<Record<Rarity, number>>
  /** Multiplie l'échelle des ennemis de campagne, par chapitre (1 à 20). */
  enemyScale?: (chapter: number, index: number) => number
  /** Effets de l'arbre remplacés. */
  skills?: Partial<Record<SkillEffectType, readonly number[]>>
}

export const BASE: Tuning = { config: {} }

export const configOf = (tuning: Tuning) => ({ ...DEFAULTS, ...tuning.config })

export function shopCost(tuning: Tuning, nameFr: string): number {
  const item = SHOP_ITEMS.find((i) => i.nameFr === nameFr)
  if (!item) {
    throw new Error(`Article de boutique inconnu : ${nameFr}`)
  }
  return tuning.shopCosts?.[nameFr] ?? item.cost
}
