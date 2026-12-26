export type { TokenState } from '../../types/domain/economy/economy.types'

import type { TokenState } from '../../types/domain/economy/economy.types'

/**
 * Intervalle de régénération EFFECTIF, en minutes. Trois ingrédients dans un
 * ORDRE qui est l'invariant que ce helper existe pour garder : soustraire la
 * réduction du skill tree, diviser par le bonus d'équipe `loot`
 * (multiplicatif, donc APRÈS la soustraction), puis plancher à 1 minute en
 * dernier — jamais avant, sinon un gros bonus pourrait repartir d'un
 * intervalle déjà tronqué à 1 au lieu du vrai écart.
 *
 * Cinq appelants calculaient cette arithmétique en double avant cette
 * extraction (task 5, refonte équipe : `rewards.domain.ts` × 2,
 * `gacha.domain.ts#pull`/`#pullBatch`, `routes/gacha/index.ts` × 2) — un
 * grep cherchant la soustraction étalée sur deux lignes n'en avait trouvé
 * que deux, les trois autres l'écrivant sur une seule. Un sixième appelant
 * ne peut plus diverger : il importe cette fonction, il ne réécrit rien.
 */
export type EffectiveRegenIntervalInput = {
  intervalMinutes: number
  reductionMinutes: number
  lootBonusPct: number
}

/**
 * Objet plutôt que trois nombres positionnels : `intervalMinutes` et
 * `reductionMinutes` sont tous deux des minutes, rien ne les distingue au
 * type-checking si un appel les inverse — seuls les tests e2e à réduction
 * nulle empêchaient une transposition de se voir, et par accident, pas par
 * garde. Nommer chaque champ à l'appel rend l'inversion visible à la
 * lecture, et impossible à laisser passer le compilateur par erreur de
 * position.
 */
export function effectiveRegenInterval({
  intervalMinutes,
  reductionMinutes,
  lootBonusPct,
}: EffectiveRegenIntervalInput): number {
  return Math.max(
    1,
    (intervalMinutes - reductionMinutes) / (1 + lootBonusPct / 100),
  )
}

/**
 * Poussière rendue par la compétence Trop-plein pour un débordement donné.
 * `dustPerToken` est l'effet cumulé du nœud (0 = compétence non montée, donc
 * comportement historique : le débordement est perdu sec).
 */
export function overflowDust(overflow: number, dustPerToken: number): number {
  return Math.max(0, overflow) * Math.max(0, dustPerToken)
}

/** Nombre dans [0, 1[ fixé par l'instant donné (mélange final de Murmur3). */
function tokenRoll(producedAtMs: number): number {
  const ms = Math.round(producedAtMs)
  let h = (ms >>> 0) ^ Math.floor(ms / 2 ** 32)
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32
}

/**
 * Calcul lazy des tokens accumulés depuis lastTokenAt.
 * Si lastTokenAt est null : on initialise le clock à maintenant (0 tokens gagnés, regen commence).
 * Ne fait aucun IO — pur calcul.
 */
export function calculateTokens(
  lastTokenAt: Date | null,
  currentTokens: number,
  regenIntervalMinutes: number,
  maxStock: number,
  multiTokenChance = 0,
  // Le sort d'un jeton dépend de l'instant où il est produit, pas du moment
  // où on le lit : un tirage refusé n'enregistre rien, et réessayer relançait
  // les jetons bonus jusqu'au meilleur résultat.
  roll: (producedAtMs: number) => number = tokenRoll,
): TokenState {
  // Déjà au max (ou au-dessus) → pas de regen, pas de nextTokenAt
  // On reset lastTokenAt à maintenant pour que le clock de regen reparte
  // de zéro si un token est ensuite consommé (sinon le calcul lazy
  // re-crédite immédiatement le token perdu à cause du elapsed stale).
  if (currentTokens >= maxStock) {
    // Le débordement se compte ICI AUSSI, sinon le joueur qui s'absente
    // réserve pleine ne récupérerait jamais rien : c'est justement son cas.
    // Pas de double-compte possible — le clock est remis à maintenant à
    // chaque passage, donc `elapsed` ne couvre jamais deux fois le même
    // intervalle.
    const elapsedAtCap = lastTokenAt ? Date.now() - lastTokenAt.getTime() : 0
    return {
      tokens: currentTokens,
      newLastTokenAt: new Date(),
      nextTokenAt: null,
      overflow: Math.max(
        0,
        Math.floor(elapsedAtCap / (regenIntervalMinutes * 60 * 1000)),
      ),
    }
  }

  // Null = premier accès, on démarre le clock maintenant
  const ref = lastTokenAt ?? new Date()
  if (!lastTokenAt) {
    const nextTokenAt = new Date(
      ref.getTime() + regenIntervalMinutes * 60 * 1000,
    )
    return {
      tokens: currentTokens,
      newLastTokenAt: ref,
      nextTokenAt,
      overflow: 0,
    }
  }

  const now = Date.now()
  const msPerToken = regenIntervalMinutes * 60 * 1000
  const elapsed = now - ref.getTime()
  const gained = Math.floor(elapsed / msPerToken)

  if (gained <= 0) {
    const nextTokenAt = new Date(ref.getTime() + msPerToken)
    return {
      tokens: currentTokens,
      newLastTokenAt: ref,
      nextTokenAt,
      overflow: 0,
    }
  }

  // Bonus tokens: MULTI_TOKEN_CHANCE — each time-gained token has a chance to grant a free extra.
  // Bonus tokens do NOT advance the regen clock (they cost no regen time).
  let bonus = 0
  if (gained > 0 && multiTokenChance > 0) {
    for (let i = 0; i < gained; i++) {
      if (roll(ref.getTime() + (i + 1) * msPerToken) < multiTokenChance / 100) {
        bonus++
      }
    }
  }

  const newTokens = Math.min(currentTokens + gained + bonus, maxStock)
  // actualGainedFromTime: time-based tokens that fit in stock (bonus excluded).
  // Used to advance the regen clock — bonus tokens don't consume regen time.
  const actualGainedFromTime = Math.min(gained, maxStock - currentTokens)
  // Si la regen amène au max, reset le clock à maintenant pour éviter
  // qu'un elapsed résiduel ne régénère instantanément un futur token consommé.
  const newLastTokenAt =
    newTokens >= maxStock
      ? new Date()
      : new Date(ref.getTime() + actualGainedFromTime * msPerToken)

  const nextTokenAt =
    newTokens >= maxStock
      ? null
      : new Date(newLastTokenAt.getTime() + msPerToken)

  // Tout ce qui a été produit moins ce qui a trouvé place. Les jetons bonus
  // comptent : perdus au plafond, ils sont perdus pareil.
  const overflow = gained + bonus - (newTokens - currentTokens)

  return { tokens: newTokens, newLastTokenAt, nextTokenAt, overflow }
}
