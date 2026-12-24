import Boom from '@hapi/boom'

import { errorMessage } from '../../infra/i18n/error-messages'
import { getCurrentLocale } from '../../infra/i18n/locale-context'
import type { IocContainer } from '../../types/application/ioc'
import type { IMachinesDomain } from '../../types/domain/machines/machines.domain.interface'
import type {
  MachineDefinition,
  MachineFacts,
  MachinesState,
  MachineView,
} from '../../types/domain/machines/machines.types'
import type { PrimaTransactionClient } from '../../types/infra/orm/client'
import type { IMachineRepository } from '../../types/infra/orm/repositories/machine.repository.interface'
import { MACHINES, machineByCode } from '../content/machines.definitions'
import {
  earnedMachines,
  isMachineOnSale,
  machineProgress,
} from './machine-rules'

export class MachinesDomain implements IMachinesDomain {
  readonly #machineRepository: IMachineRepository

  constructor({ machineRepository }: Pick<IocContainer, 'machineRepository'>) {
    this.#machineRepository = machineRepository
  }

  async getState(userId: string): Promise<MachinesState> {
    const [facts, selected] = await Promise.all([
      this.#sync(userId),
      this.#machineRepository.findSelected(userId),
    ])
    const owned = await this.#machineRepository.findOwned(userId)
    const seenByCode = new Map(owned.map((m) => [m.code, m.seenAt]))
    return {
      selected,
      machines: MACHINES.map((m) => this.#toView(m, seenByCode, facts)),
    }
  }

  async syncInTx(tx: PrimaTransactionClient, userId: string): Promise<void> {
    await this.#sync(userId, tx)
  }

  async select(
    userId: string,
    code: string | null,
  ): Promise<{ selected: string | null }> {
    if (code !== null) {
      if (!machineByCode(code)) {
        throw Boom.notFound(errorMessage('machine.notFound'))
      }
      const owned = await this.#machineRepository.findOwned(userId)
      if (!owned.some((machine) => machine.code === code)) {
        throw Boom.forbidden(errorMessage('machine.locked'))
      }
    }
    await this.#machineRepository.setSelected(userId, code)
    return { selected: code }
  }

  async markSeen(userId: string): Promise<void> {
    await this.#machineRepository.markSeen(userId)
  }

  async #sync(
    userId: string,
    tx?: PrimaTransactionClient,
  ): Promise<MachineFacts> {
    const [owned, facts] = await Promise.all([
      this.#machineRepository.findOwned(userId, tx),
      this.#machineRepository.loadFacts(userId, tx),
    ])
    const earned = earnedMachines(
      MACHINES,
      new Set(owned.map((machine) => machine.code)),
      facts,
    )
    if (earned.length > 0) {
      await this.#machineRepository.grant(userId, earned, { tx })
    }
    return facts
  }

  #toView(
    machine: MachineDefinition,
    seenByCode: ReadonlyMap<string, Date | null>,
    facts: MachineFacts,
  ): MachineView {
    const french = getCurrentLocale() === 'FR'
    const owned = seenByCode.has(machine.code)
    return {
      code: machine.code,
      name: french ? machine.nameFr : machine.nameEn,
      hint: french ? machine.hintFr : machine.hintEn,
      source: machine.unlock.kind === 'SHOP' ? 'SHOP' : 'UNLOCK',
      onSale: isMachineOnSale(machine.unlock, new Date()),
      owned,
      isNew: owned && seenByCode.get(machine.code) === null,
      progress: owned ? null : machineProgress(machine.unlock, facts),
    }
  }
}
