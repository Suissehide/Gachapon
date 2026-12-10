export function applyPercentDiscount(
  cost: number,
  discountPct: number,
): number {
  const pct = Math.min(100, Math.max(0, discountPct))
  return Math.max(0, Math.round(cost * (1 - pct / 100)))
}

/**
 * Pas d'arrondi d'un prix de boutique : assez fin pour garder l'essentiel de
 * la remise, assez gros pour qu'un prix remisé se lise d'un coup d'œil
 * (328 → 330, 1 312 → 1 300, 36 900 → 36 900).
 */
function shopPriceStep(price: number): number {
  if (price < 100) {
    return 5
  }
  if (price < 1000) {
    return 10
  }
  if (price < 10000) {
    return 50
  }
  return 100
}

/**
 * Prix d'un article de la boutique après remise (compétences « Réduction » /
 * « Marchandeur »), arrondi à un pas lisible. Sert à l'affichage ET au débit,
 * pour que le joueur paie exactement le prix affiché. Ne dépasse jamais le
 * prix de base : une remise ne renchérit pas un article.
 */
export function applyShopDiscount(cost: number, discountPct: number): number {
  const raw = applyPercentDiscount(cost, discountPct)
  if (raw === cost) {
    return cost
  }
  const step = shopPriceStep(raw)
  return Math.min(cost, Math.round(raw / step) * step)
}
