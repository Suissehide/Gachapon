import type {
  CardBackDefinition,
  CardBackFacts,
  CardBackProgress,
  CardBackUnlock,
} from '../../types/domain/card-backs/card-backs.types'
import { TOWER_ELEMENTS } from '../tower/tower-slots'

/** Avancée vers un dos ; `null` s'il ne se débloque pas en jouant. */
export function cardBackProgress(
  unlock: CardBackUnlock,
  facts: CardBackFacts,
): CardBackProgress | null {
  const toward = (current: number, target: number): CardBackProgress => ({
    current: Math.min(current, target),
    target,
  })
  switch (unlock.kind) {
    case 'TOWER':
      return toward(facts.towerFloors[unlock.element] ?? 0, unlock.floor)
    case 'ALL_TOWERS':
      return toward(
        TOWER_ELEMENTS.filter(
          (element) => (facts.towerFloors[element] ?? 0) >= unlock.floor,
        ).length,
        TOWER_ELEMENTS.length,
      )
    case 'LEGENDARIES':
      return toward(facts.legendaries, unlock.count)
    case 'HOLO_LEGENDARY':
      return toward(facts.holoLegendary ? 1 : 0, 1)
    case 'RAID':
      return toward(facts.raidWins, 1)
    case 'RAID_WINS':
      return toward(facts.raidWins, unlock.count)
    case 'PRESTIGE':
      return toward(facts.prestigeRank, unlock.rank)
    case 'STREAK':
      return toward(facts.bestStreak, unlock.days)
    case 'ORDERS':
      return toward(facts.ordersDelivered, unlock.count)
    case 'ASTRAL_PULL':
      return toward(facts.astralPulled ? 1 : 0, 1)
    case 'FAMILY': {
      const family = facts.families[unlock.family]
      // Une famille sans carte en base n'est pas « complète ».
      return family && family.total > 0
        ? toward(family.owned, family.total)
        : null
    }
    case 'ALL_CARDS':
      return facts.cards.total > 0
        ? toward(facts.cards.owned, facts.cards.total)
        : null
    case 'CHAPTER':
      return toward(facts.chaptersCleared, unlock.chapter)
    case 'FLAWLESS_WEEKS':
      return toward(facts.flawlessWeeks, unlock.count)
    case 'PULLS':
      return toward(facts.pulls, unlock.count)
    default:
      return null
  }
}

/** Codes mérités et pas encore possédés. */
export function earnedCardBacks(
  catalog: readonly CardBackDefinition[],
  owned: ReadonlySet<string>,
  facts: CardBackFacts,
): string[] {
  return catalog
    .filter((back) => {
      const progress = cardBackProgress(back.unlock, facts)
      return (
        !owned.has(back.code) &&
        progress !== null &&
        progress.current >= progress.target
      )
    })
    .map((back) => back.code)
}
