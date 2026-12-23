import type {
  MachineDefinition,
  MachineFacts,
  MachineProgress,
  MachineUnlock,
} from '../../types/domain/machines/machines.types'

/** Avancée vers une machine ; `null` si elle ne se débloque pas en jouant. */
export function machineProgress(
  unlock: MachineUnlock,
  facts: MachineFacts,
): MachineProgress | null {
  const toward = (current: number, target: number): MachineProgress => ({
    current: Math.min(current, target),
    target,
  })
  switch (unlock.kind) {
    case 'CARDS':
      return toward(facts.cards, unlock.count)
    case 'CHAPTER':
      return toward(facts.chaptersCleared, unlock.chapter)
    case 'PRESTIGE':
      return toward(facts.prestigeRank, unlock.rank)
    default:
      return null
  }
}

/** Codes mérités et pas encore possédés. */
export function earnedMachines(
  catalog: readonly MachineDefinition[],
  owned: ReadonlySet<string>,
  facts: MachineFacts,
): string[] {
  return catalog
    .filter((machine) => {
      const progress = machineProgress(machine.unlock, facts)
      return (
        !owned.has(machine.code) &&
        progress !== null &&
        progress.current >= progress.target
      )
    })
    .map((machine) => machine.code)
}

/** Vendable à cette date ? Une saison peut enjamber le nouvel an. */
export function isMachineOnSale(unlock: MachineUnlock, now: Date): boolean {
  if (unlock.kind !== 'SHOP') {
    return false
  }
  if (!unlock.season) {
    return true
  }
  const { from, to } = unlock.season
  const day = now.toISOString().slice(5, 10)
  return from <= to ? from <= day && day <= to : day >= from || day <= to
}
