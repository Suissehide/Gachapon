import Boom from '@hapi/boom'

import { errorMessage } from '../../infra/i18n/error-messages'
import { getCurrentLocale } from '../../infra/i18n/locale-context'
import type { IocContainer } from '../../types/application/ioc'
import type { ICardBacksDomain } from '../../types/domain/card-backs/card-backs.domain.interface'
import type {
  CardBackDefinition,
  CardBackFacts,
  CardBacksState,
  CardBackView,
} from '../../types/domain/card-backs/card-backs.types'
import type { PrimaTransactionClient } from '../../types/infra/orm/client'
import type { ICardBackRepository } from '../../types/infra/orm/repositories/card-back.repository.interface'
import { CARD_BACKS, cardBackByCode } from '../content/card-backs.definitions'
import { cardBackProgress, earnedCardBacks } from './card-back-rules'

const SOURCES: Partial<
  Record<CardBackDefinition['unlock']['kind'], CardBackView['source']>
> = { SHOP: 'SHOP', RESERVE: 'RESERVE' }

export class CardBacksDomain implements ICardBacksDomain {
  readonly #cardBackRepository: ICardBackRepository

  constructor({
    cardBackRepository,
  }: Pick<IocContainer, 'cardBackRepository'>) {
    this.#cardBackRepository = cardBackRepository
  }

  async getState(userId: string): Promise<CardBacksState> {
    const [facts, selected] = await Promise.all([
      this.#sync(userId),
      this.#cardBackRepository.findSelected(userId),
    ])
    const owned = await this.#cardBackRepository.findOwned(userId)
    const seenByCode = new Map(owned.map((back) => [back.code, back.seenAt]))
    return {
      selected,
      backs: CARD_BACKS.filter(
        (back) => back.unlock.kind !== 'RESERVE' || seenByCode.has(back.code),
      ).map((back) => this.#toView(back, seenByCode, facts)),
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
      if (!cardBackByCode(code)) {
        throw Boom.notFound(errorMessage('cardBack.notFound'))
      }
      const owned = await this.#cardBackRepository.findOwned(userId)
      if (!owned.some((back) => back.code === code)) {
        throw Boom.forbidden(errorMessage('cardBack.locked'))
      }
    }
    await this.#cardBackRepository.setSelected(userId, code)
    return { selected: code }
  }

  async markSeen(userId: string): Promise<void> {
    await this.#cardBackRepository.markSeen(userId)
  }

  async #sync(
    userId: string,
    tx?: PrimaTransactionClient,
  ): Promise<CardBackFacts> {
    const [owned, facts] = await Promise.all([
      this.#cardBackRepository.findOwned(userId, tx),
      this.#cardBackRepository.loadFacts(userId, tx),
    ])
    const earned = earnedCardBacks(
      CARD_BACKS,
      new Set(owned.map((back) => back.code)),
      facts,
    )
    if (earned.length > 0) {
      await this.#cardBackRepository.grant(userId, earned, { tx })
    }
    return facts
  }

  #toView(
    back: CardBackDefinition,
    seenByCode: ReadonlyMap<string, Date | null>,
    facts: CardBackFacts,
  ): CardBackView {
    const french = getCurrentLocale() === 'FR'
    const owned = seenByCode.has(back.code)
    return {
      code: back.code,
      name: french ? back.nameFr : back.nameEn,
      hint: french ? back.hintFr : back.hintEn,
      source: SOURCES[back.unlock.kind] ?? 'UNLOCK',
      owned,
      isNew: owned && seenByCode.get(back.code) === null,
      progress: owned ? null : cardBackProgress(back.unlock, facts),
    }
  }
}
