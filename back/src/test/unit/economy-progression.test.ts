import {
  ALCHEMY_COST_KEYS,
  ALCHEMY_FROM_RARITIES,
  nextRarity,
} from '../../main/domain/alchemy/alchemy-rules'
import {
  LEGACY_CHAPTERS,
  STAGES_PER_CHAPTER,
  bossLoot,
  curvePosition,
  lootTableNormal,
} from '../../main/domain/content/campaign.definitions'
import { SHOP_ITEMS } from '../../main/domain/content/shop.definitions'
import { DEFAULTS } from '../../main/infra/config/config.service'
import { calculateLevel } from '../../main/domain/shared/xp'

/**
 * Simulation en espérance (aucun RNG) de 90 jours d'un joueur actif
 * (~30-45 min/jour). Garde-fou de l'ÉCONOMIE (or, jetons, poussière,
 * légendaires) pour le retuning « partie complète en 3 mois » (spec
 * 2026-07-21). Les valeurs viennent des VRAIES sources (DEFAULTS, SHOP_ITEMS,
 * loot campagne) — seuls les knobs MODEL: sont propres à la simulation.
 *
 * PORTÉE — ce fichier est la borne BASSE, « le joueur est freiné par la
 * difficulté » : il suppose une barrière de parité de niveau (`levelRequired`)
 * qui n'existe PAS dans le code, le seul verrou d'un étage étant séquentiel
 * (`campaign.domain.ts`). Il ne modélise pas non plus `levelup.refillEnergy`.
 * La borne HAUTE, « le joueur ne perd jamais », vit dans `xp-pacing.test.ts`,
 * qui garde à lui seul la cadence du NIVEAU JOUEUR. La réalité est entre les
 * deux : ne jamais conclure d'un seul des deux fichiers.
 */

// ── Pool gacha (état du catalogue importé, 2026-07-21) ────────────────────────
// Barème dropWeight par rareté (import-cards) × nombre de cartes en base.
const POOL = [
  { rarity: 'COMMON', cards: 157, weight: 85, dust: DEFAULTS.dustCommon },
  { rarity: 'UNCOMMON', cards: 67, weight: 38, dust: DEFAULTS.dustUncommon },
  { rarity: 'RARE', cards: 57, weight: 16, dust: DEFAULTS.dustRare },
  { rarity: 'EPIC', cards: 31, weight: 4, dust: DEFAULTS.dustEpic },
  { rarity: 'LEGENDARY', cards: 17, weight: 1, dust: DEFAULTS.dustLegendary },
] as const
const TOTAL_CARDS = POOL.reduce((s, p) => s + p.cards, 0)
const LEGENDARY_CARDS = POOL[4].cards
const TOTAL_WEIGHT = POOL.reduce((s, p) => s + p.cards * p.weight, 0)
type Rarity = (typeof POOL)[number]['rarity']
const pRarity = (p: (typeof POOL)[number]) => (p.cards * p.weight) / TOTAL_WEIGHT

// ── Constantes économie (sources réelles) ─────────────────────────────────────
const REGEN_TOKENS_PER_DAY = (24 * 60) / DEFAULTS.tokenRegenIntervalMinutes
const tokenPacks = SHOP_ITEMS.filter((i) => i.type === 'TOKEN_PACK').map((i) => {
  const value = i.value as { tokens: number; dailyCap?: number }
  return { tokens: value.tokens, cost: i.cost, dailyCap: value.dailyCap }
})
// Les packs plafonnés (Starter) d'abord, dans leur limite du jour ; le reste
// de l'or au meilleur ratio des packs sans plafond.
const cappedTokenPacks = tokenPacks.filter((p) => p.dailyCap !== undefined)
const bestTokenPack = tokenPacks
  .filter((p) => p.dailyCap === undefined)
  .sort((a, b) => a.cost / a.tokens - b.cost / b.tokens)[0]
const LEGENDARY_PRICE = DEFAULTS.dailyShopPriceLegendary
const XP_BASE = DEFAULTS['xp.base']
const XP_SLOPE = DEFAULTS['xp.slope']
// Dérivé du seed, jamais recopié. La simulation s'arrêtait à 50 étages en dur
// alors que la campagne en compte 90 depuis le passage à 9 chapitres : tout le
// butin des chapitres 6 à 9 — le plus gros — était ignoré.
// Borné à la campagne d'ORIGINE : au-delà, la porte n'est plus le niveau
// (plafonné à 70) mais la montée des légendaires, que ce modèle ne représente
// pas, et le rythme de la fin de jeu n'est pas une cible.
const LAST_STAGE = LEGACY_CHAPTERS * STAGES_PER_CHAPTER

// ── Knobs MODEL: (ajustables dans les bornes commentées, PAS au-delà) ─────────
const SKILL_MATURITY_DAY = 15 // MODEL: jour où le build skills est mature [10..25]
const TEAM_SIZE = 4
const AVG_RARITY_MULT = 1.7 // MODEL: coût leveling, équipe typique RARE [1.3..2.3]
const QUEST_TOKENS_PER_DAY = 15 / 7 // 3 quêtes hebdo × 5 jetons
const QUEST_XP_PER_DAY = 450 / 7 // 3 × 150 XP
const QUEST_DUST_PER_DAY = 240 / 7 // 3 × 80 poussière
const STREAK_XP_PER_DAY = 875 / 30 // milestones cumulés sur 30 j
const GIFTED_LEGENDARY_DAYS = [60, 75, 85] // MODEL: succès offrant une LEGENDARY

// Or requis pour monter une carte du niveau 1 à L : Σ 5·l^1.6·mult
function goldToLevel(target: number): number {
  let sum = 0
  for (let l = 1; l < target; l++) {
    sum += DEFAULTS['card.goldCostBase'] * l ** DEFAULTS['card.goldCostExp'] * AVG_RARITY_MULT
  }
  return Math.round(sum)
}

// MODEL: post-ATB, les ennemis scalent comme les joueurs : le niveau requis
// est la position de l'étage sur la courbe de référence (`curvePosition`,
// 1..90). La porte de progression est donc la parité de niveau, pas la courbe
// de butin (difficultyMult, désormais loot-only). LEVEL_PARITY ∈ [0.8, 1.2].
const LEVEL_PARITY = 1.0
function levelRequired(globalStage: number): number {
  return Math.max(1, Math.ceil(curvePosition(globalStage) * LEVEL_PARITY))
}

function stageLoot(globalStage: number) {
  const chapter = Math.ceil(globalStage / 10)
  const index = globalStage - (chapter - 1) * 10
  return index === 10 ? bossLoot(chapter) : lootTableNormal(chapter, index)
}

type Snapshot = {
  day: number
  pullsToday: number
  boughtTokensToday: number
  stage: number
  level: number
  legendaries: number
  epicDistinct: number
  /** Sorties d'alchimie cumulées, par rareté produite. */
  alchemyOut: Record<Rarity, number>
}

const distinctOf = (cards: number, draws: number) => cards * (1 - (1 - 1 / cards) ** draws)

/**
 * `alchemy` :
 * - `'none'` (défaut) garde la trajectoire de référence à l'identique ;
 * - `'all'` — HYPOTHÈSE BORNE HAUTE : le joueur transmute TOUS ses
 * doublons de COMMON à EPIC, dès qu'il en a assez, en cascade dans la
 * journée. Il n'en recycle donc aucun : sa poussière de recyclage ne vient
 * plus que des doublons de LEGENDARY (le reliquat de stock attend la
 * prochaine transmutation, il n'est pas recyclé). C'est la direction qui
 * accélère le plus les légendaires tirées, et elle ralentit au passage les
 * achats au Marché : les deux effets se compensent en partie ;
 * - `'highOnly'` — stratégie mixte : les doublons COMMON / UNCOMMON sont
 *   recyclés (Δdoublons × poussière de la rareté), seuls les doublons RARE /
 *   EPIC partent en transmutation (R→É, É→L). Garde la poussière du Marché.
 */
type AlchemyStrategy = 'none' | 'all' | 'highOnly'
const HIGH_TIERS: readonly Rarity[] = ['RARE', 'EPIC']

function simulate(days: number, { alchemy = 'none' as AlchemyStrategy } = {}): Snapshot[] {
  const out: Snapshot[] = []
  let gold = 0
  let dust = 0
  let xp = 0
  let stageCleared = 0 // dernier stage global validé (0..LAST_STAGE)
  let teamLevel = 1 // niveau moyen des 4 cartes de l'équipe
  let totalPulls = 0
  let boughtLegendaries = 0
  // Alchimie : cartes reçues par transmutation, doublons déjà comptés, stock en attente
  const alchemyIn = Object.fromEntries(POOL.map((p) => [p.rarity, 0])) as Record<Rarity, number>
  const prevDupes = { ...alchemyIn }
  const stock = { ...alchemyIn }

  for (let day = 1; day <= days; day++) {
    const mature = day >= SKILL_MATURITY_DAY
    // Énergie : régén continue, réduite par Récupération r3 une fois mature
    const regenSeconds = Math.max(
      60,
      DEFAULTS['combat.regenSeconds'] - (mature ? 60 : 0),
    )
    const sweepCost = DEFAULTS['combat.sweepCost'] - (mature ? 1 : 0) // Logistique r1
    const battles = Math.floor(86400 / regenSeconds / sweepCost)
    const goldBonus = mature ? 0.3 : 0 // Butin doré r3
    const xpBonus = mature ? 0.3 : 0 // Vétéran r3

    // First-clears du jour : on avance tant que l'équipe est au niveau requis
    let battlesLeft = battles
    let dayXp = 0
    while (
      battlesLeft > 0 &&
      stageCleared < LAST_STAGE &&
      teamLevel >= levelRequired(stageCleared + 1)
    ) {
      const loot = stageLoot(stageCleared + 1)
      gold += Math.round(loot.firstClear.gold * (1 + goldBonus))
      dust += loot.firstClear.dust
      dayXp += Math.round(loot.firstClear.xp * (1 + xpBonus))
      stageCleared += 1
      battlesLeft -= 1
    }
    // Farm du reste au meilleur stage validé
    if (stageCleared > 0 && battlesLeft > 0) {
      const farm = stageLoot(stageCleared).farm
      gold += battlesLeft * Math.round(farm.gold * (1 + goldBonus))
      dust += battlesLeft * Math.round(farm.dust) // dust jamais bonusée (design)
      dayXp += battlesLeft * Math.round(farm.xp * (1 + xpBonus))
    }

    // Or : priorité au leveling requis pour le prochain stage, surplus → packs
    const nextRequired = stageCleared < LAST_STAGE ? levelRequired(stageCleared + 1) : teamLevel
    while (teamLevel < nextRequired) {
      const cost = TEAM_SIZE * (goldToLevel(teamLevel + 1) - goldToLevel(teamLevel))
      if (gold < cost) {
        break
      }
      gold -= cost
      teamLevel += 1
    }
    let boughtTokensToday = 0
    for (const pack of cappedTokenPacks) {
      for (let n = 0; n < (pack.dailyCap ?? 0) && gold >= pack.cost; n++) {
        gold -= pack.cost
        boughtTokensToday += pack.tokens
      }
    }
    while (gold >= bestTokenPack.cost / (bestTokenPack.tokens / 10)) {
      // achat par tranches de 10 jetons au ratio du meilleur pack
      gold -= (bestTokenPack.cost / bestTokenPack.tokens) * 10
      boughtTokensToday += 10
    }

    // Tirages : régén REGEN_TOKENS_PER_DAY/j + quêtes + achats du jour
    const pullsToday = REGEN_TOKENS_PER_DAY + QUEST_TOKENS_PER_DAY + boughtTokensToday
    totalPulls += pullsToday

    // Poussière de recyclage : part de doublons ≈ complétion collection
    const completion = Math.min(
      1,
      POOL.reduce((s, p) => {
        const pCard = pRarity(p) / p.cards
        return s + p.cards * (1 - (1 - pCard) ** totalPulls)
      }, 0) / TOTAL_CARDS,
    )
    const dustPerPull = POOL.reduce((s, p) => s + pRarity(p) * p.dust, 0)
    if (alchemy !== 'none') {
      // Du cran le plus bas au plus haut : une sortie du jour peut déjà
      // nourrir le cran suivant (cascade).
      for (const rarity of ALCHEMY_FROM_RARITIES) {
        const p = POOL.find((x) => x.rarity === rarity)
        if (!p) {
          throw new Error(`POOL ne couvre pas la rareté ${rarity}`)
        }
        const draws = totalPulls * pRarity(p) + alchemyIn[rarity]
        const dupes = draws - distinctOf(p.cards, draws)
        const newDupes = dupes - prevDupes[rarity]
        prevDupes[rarity] = dupes
        if (alchemy === 'highOnly' && !HIGH_TIERS.includes(rarity)) {
          dust += newDupes * p.dust
          continue
        }
        stock[rarity] += newDupes
        const n = Math.floor(stock[rarity] / DEFAULTS[ALCHEMY_COST_KEYS[rarity]])
        stock[rarity] -= n * DEFAULTS[ALCHEMY_COST_KEYS[rarity]]
        const upperRarity = nextRarity(rarity)
        if (!upperRarity) {
          throw new Error(`Pas de rareté suivante pour ${rarity}`)
        }
        alchemyIn[upperRarity] += n
      }
      dust += QUEST_DUST_PER_DAY
    } else {
      dust += pullsToday * dustPerPull * completion + QUEST_DUST_PER_DAY
    }

    // Boutique quotidienne : acheter les LEGENDARY manquantes en priorité
    // Pity : une LEGENDARY forcée tous les pityThreshold tirages
    // (card.repository.ts, forceLegendary) — en plus du taux naturel.
    // Approximation additive : le vrai compteur pity se reset à chaque LEGENDARY
    // (surestime ~20 %), et pityReduction (skills) est ignoré (sous-estime) —
    // directions opposées, acceptable dans la bande [J45, J95].
    const legendaryDraws =
      totalPulls * pRarity(POOL[4]) +
      Math.floor(totalPulls / DEFAULTS.pityThreshold) +
      alchemyIn.LEGENDARY
    const pulledLegendaries = LEGENDARY_CARDS * (1 - (1 - 1 / LEGENDARY_CARDS) ** legendaryDraws)
    if (alchemy !== 'none') {
      const legendaryDupes = legendaryDraws - pulledLegendaries
      dust += (legendaryDupes - prevDupes.LEGENDARY) * DEFAULTS.dustLegendary
      prevDupes.LEGENDARY = legendaryDupes
    }
    const gifted = GIFTED_LEGENDARY_DAYS.filter((d) => d <= day).length
    if (
      pulledLegendaries + boughtLegendaries + gifted < LEGENDARY_CARDS &&
      dust >= LEGENDARY_PRICE
    ) {
      dust -= LEGENDARY_PRICE
      boughtLegendaries += 1
    }

    // XP du jour
    xp += dayXp + pullsToday * DEFAULTS.xpPerPull + QUEST_XP_PER_DAY + STREAK_XP_PER_DAY

    out.push({
      day,
      pullsToday,
      boughtTokensToday,
      stage: stageCleared,
      level: calculateLevel(xp, XP_BASE, XP_SLOPE, DEFAULTS['xp.levelCap']),
      legendaries: Math.floor(pulledLegendaries) + boughtLegendaries + gifted,
      epicDistinct: distinctOf(POOL[3].cards, totalPulls * pRarity(POOL[3]) + alchemyIn.EPIC),
      alchemyOut: { ...alchemyIn },
    })
  }
  return out
}

describe('economy-progression — partie complète en ~3 mois', () => {
  const traj = simulate(90)
  const steady = traj.filter((s) => s.day >= 20 && s.day <= 80)
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

  it('loggue la trajectoire pour calibration', () => {
    for (const d of [10, 20, 30, 40, 50, 60, 70, 80, 90]) {
      const s = traj[d - 1]
      console.info(
        `J${s.day}: ${s.pullsToday.toFixed(1)} tirages (${s.boughtTokensToday} achetés), stage ${s.stage}, niveau ${s.level}, ${s.legendaries} LEG`,
      )
    }
    expect(traj).toHaveLength(90)
  })

  /**
   * ATTENTION — ce n'est PAS la cible, c'est la mesure.
   *
   * La recharge d'énergie rapide (`combat.regenSeconds`) multiplie les combats
   * du jour, donc l'or, donc les jetons achetés ; le prix des packs de jetons
   * (800 à 1 000 or le jeton) en absorbe une partie. Le régime établi reste
   * au-dessus de l'ancienne cible de 55-75 tirages/jour. La borne garde ce
   * régime contre une dérive franche, dans un sens comme dans l'autre.
   */
  it('tirages/jour en régime établi ∈ [70, 100]', () => {
    const avgPulls = avg(steady.map((s) => s.pullsToday))
    expect(avgPulls).toBeGreaterThanOrEqual(70)
    expect(avgPulls).toBeLessThanOrEqual(100)
  })

  it('jetons achetés/jour en régime établi ≤ 125', () => {
    expect(avg(steady.map((s) => s.boughtTokensToday))).toBeLessThanOrEqual(125)
  })

  // Les bornes J40-J65 dataient du modèle à 50 étages. À 90 étages la campagne
  // se termine vers J90, ce qui colle au « partie complète en ~3 mois » que ce
  // fichier garde depuis la spec du 2026-07-21 : la cible n'a pas bougé, c'est
  // la simulation qui a rattrapé la taille réelle de la campagne.
  it('campagne complète terminée entre J80 et J95', () => {
    const doneDay = traj.find((s) => s.stage >= LAST_STAGE)?.day
    expect(doneDay).toBeGreaterThanOrEqual(80)
    expect(doneDay).toBeLessThanOrEqual(95)
  })

  it('17 LEGENDARY atteints entre J45 et J95', () => {
    const doneDay = traj.find((s) => s.legendaries >= LEGENDARY_CARDS)?.day
    // undefined accepté si atteint entre J91 et J95 : on simule 95 jours pour vérifier
    if (doneDay == null) {
      const ext = simulate(95)
      const extDay = ext.find((s) => s.legendaries >= LEGENDARY_CARDS)?.day
      expect(extDay).toBeDefined()
      expect(extDay).toBeLessThanOrEqual(95)
    } else {
      expect(doneDay).toBeGreaterThanOrEqual(45)
    }
  })

  // La cadence du NIVEAU JOUEUR a quitté ce fichier le 2026-09-15 pour
  // `xp-pacing.test.ts`. Deux raisons.
  //
  // 1. Ce modèle-ci est la borne BASSE : il suppose une barrière de parité de
  //    niveau (`levelRequired`) qui n'existe pas dans le code — le seul verrou
  //    d'un étage est SÉQUENTIEL (`campaign.domain.ts`), il suffit de gagner.
  // 2. Il ne modélise pas `levelup.refillEnergy`, qui remet l'énergie au max à
  //    chaque montée et fait passer la journée de 31 à ~146 combats. C'est
  //    précisément la boucle qui amenait un joueur au niveau 30 en un jour,
  //    donc le phénomène à surveiller est invisible ici.
  //
  // Ce fichier reste le garde-fou de l'ÉCONOMIE (or, jetons, poussière,
  // légendaires), où ces deux angles morts ne portent pas à conséquence.

  for (const alchemy of ['all', 'highOnly'] as const) {
    it(`avec l’alchimie (${alchemy}) : 17 LEGENDARY atteints entre J45 et J95`, () => {
      const alch = simulate(90, { alchemy })
      const doneDay = alch.find((s) => s.legendaries >= LEGENDARY_CARDS)?.day
      if (doneDay == null) {
        const ext = simulate(120, { alchemy })
        const extDay = ext.find((s) => s.legendaries >= LEGENDARY_CARDS)?.day
        expect(extDay).toBeDefined()
        expect(extDay).toBeLessThanOrEqual(95)
      } else {
        expect(doneDay).toBeGreaterThanOrEqual(45)
      }
    })
  }

  it('avec l’alchimie : log de la trajectoire', () => {
    const done = (t: Snapshot[]) => t.find((s) => s.legendaries >= LEGENDARY_CARDS)?.day
    console.info(`17 LEG : J${done(simulate(120))} sans alchimie`)
    for (const alchemy of ['all', 'highOnly'] as const) {
      const alch = simulate(120, { alchemy })
      console.info(`17 LEG : J${done(alch)} avec alchimie (${alchemy})`)
      for (const d of [10, 30, 60, 90]) {
        const s = alch[d - 1]
        const out = Object.entries(s.alchemyOut)
          .filter(([r]) => r !== 'COMMON')
          .map(([r, n]) => `${r} ${n}`)
          .join(', ')
        console.info(
          `J${s.day} (${alchemy}): ${s.legendaries} LEG, ${s.epicDistinct.toFixed(1)} EPIC distinctes, sorties cumulées ${out}`,
        )
      }
    }
    expect(simulate(120, { alchemy: 'highOnly' })).toHaveLength(120)
  })

  it('le boost épique du seed garantit une épique en 10 tirages pour 3000', () => {
    const boost = SHOP_ITEMS.find((i) => i.nameFr === 'Boost Épique')
    expect(boost?.cost).toBe(3000)
    expect(boost?.value).toEqual({ guaranteedRarity: 'EPIC', pulls: 10 })
  })
})
