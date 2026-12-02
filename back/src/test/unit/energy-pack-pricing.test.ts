import { describe, expect, it } from '@jest/globals'

import {
  CHAPTER_COUNT,
  STAGES_PER_CHAPTER,
  bossLoot,
  lootTableNormal,
} from '../../main/domain/content/campaign.definitions'
import { victoryDropPreview } from '../../main/domain/combat/equipment-drop.domain'
import { SHOP_ITEMS } from '../../main/domain/content/shop.definitions'
import { applyPercentDiscount } from '../../main/domain/shared/discount'
import { DEFAULTS } from '../../main/infra/config/config.service'
import { collectSkillTree } from '../helpers/skill-tree-seed'

/**
 * Garde-fou du PRIX des packs d'énergie, ancré sur la courbe de butin réelle.
 *
 * Un pack d'énergie s'achète en poussière et rend des points de combat, qui
 * rendent eux-mêmes de la poussière en farmant. Si le prix au point d'énergie
 * descend sous le rendement du meilleur étage, acheter de l'énergie RAPPORTE
 * de la poussière : la boucle s'auto-finance et le plafond journalier devient
 * le seul frein du jeu. C'est l'état mesuré le 2026-09-21 — la Grande recharge
 * coûtait 18 poussière/énergie pour un rendement de 21,6 au boss 9-10, soit
 * 120 % remboursés.
 *
 * Le test lit les DEUX sources réelles (SHOP_ITEMS, butin de campagne) plutôt
 * que des constantes recopiées : rebuffer le butin de farm sans retoucher les
 * packs le fera échouer, ce qui est exactement le but.
 */

/**
 * Poussière par POINT D'ÉNERGIE au meilleur étage de toute la campagne, en
 * espérance sur le lot unique de farm : la poussière ne tombe qu'une victoire
 * sur `dustPct` (multipliée), et l'énergie qui tombe à la place rembourse une
 * part du coût du combat.
 */
async function meilleurRendementParEnergie(): Promise<number> {
  let meilleur = 0
  for (let chapitre = 1; chapitre <= CHAPTER_COUNT; chapitre++) {
    for (let etage = 1; etage <= STAGES_PER_CHAPTER; etage++) {
      const loot =
        etage === STAGES_PER_CHAPTER
          ? bossLoot(chapitre).farm
          : lootTableNormal(chapitre, etage).farm
      meilleur = Math.max(meilleur, loot.dust)
    }
  }
  const lot = victoryDropPreview(meilleur, DEFAULTS)
  const poussiere = (lot.dustPct / 100) * lot.dustAmount
  const coutNet =
    DEFAULTS['combat.battleCost'] - (lot.energyPct / 100) * lot.energyAmount
  return (poussiere / coutNet) * (await pireMultiplicateurSkills())
}

/** Dernier niveau d'un nœud, lu dans prisma/seed/skills.ts. */
async function niveauMax(effectType: string) {
  const { nodes } = await collectSkillTree()
  const node = nodes.find((n) => n.effectType === effectType)
  const level = node?.levels.find((l) => l.level === node.maxLevel)
  if (!level) {
    throw new Error(`Aucun nœud ${effectType} dans le seed`)
  }
  return level
}

/**
 * Pire cas des skills de farm, aux niveaux max du seed : Prospection
 * (FARM_DUST_BONUS) seule, ou avec Endurant (TRADE_ENDURANCE), dont le combat
 * offert divise le coût par (1 − chance) au prix d'un malus de poussière.
 */
async function pireMultiplicateurSkills() {
  const prospectionPct = (await niveauMax('FARM_DUST_BONUS')).effect
  const endurant = await niveauMax('TRADE_ENDURANCE')
  const malusPct = endurant.malus ?? 0
  return Math.max(
    1 + prospectionPct / 100,
    (1 + (prospectionPct - malusPct) / 100) / (1 - endurant.effect / 100),
  )
}

const packs = SHOP_ITEMS.filter((item) => item.type === 'ENERGY_PACK')

/**
 * Les packs sont payés en poussière : la compétence « Réduction »
 * (SHOP_DISCOUNT, niveau max dans prisma/seed/skills.ts) s'y applique. Le
 * garde-fou porte sur le prix le plus bas qu'un joueur puisse payer.
 */
const REMISE_MAX_PCT = 18
const prixPaye = (cost: number) => applyPercentDiscount(cost, REMISE_MAX_PCT)

describe("prix des packs d'énergie", () => {
  it('loggue la marge de chaque pack', async () => {
    const rendement = await meilleurRendementParEnergie()
    for (const pack of packs) {
      const points = (pack.value as { combatPoints: number }).combatPoints
      console.info(
        `${pack.nameFr}: ${(prixPaye(pack.cost) / points / rendement).toFixed(2)}× le farm`,
      )
    }
    expect(rendement).toBeGreaterThan(0)
  })

  it('trouve bien des packs à contrôler', () => {
    expect(packs.length).toBeGreaterThan(0)
  })

  it("ne laisse aucun pack rapporter plus de poussière qu'il n'en coûte", async () => {
    const rendement = await meilleurRendementParEnergie()
    for (const pack of packs) {
      const points = (pack.value as { combatPoints?: number }).combatPoints
      expect(points).toBeGreaterThan(0)
      const prixParEnergie = prixPaye(pack.cost) / (points as number)
      expect(prixParEnergie).toBeGreaterThan(rendement)
    }
  })

  it('garde une marge d’au moins 2× sur le meilleur rendement de farm', async () => {
    // Cible de calibrage : ×2,5. Le seuil du test est à ×2 pour laisser
    // respirer un ajustement de butin sans devenir un test de tautologie.
    const rendement = await meilleurRendementParEnergie()
    for (const pack of packs) {
      const points = (pack.value as { combatPoints: number }).combatPoints
      expect(prixPaye(pack.cost) / points).toBeGreaterThanOrEqual(
        2 * rendement,
      )
    }
  })
})
