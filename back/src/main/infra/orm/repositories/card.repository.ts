import Boom from '@hapi/boom'

import {
  rosterCodeOf,
  rosterOverrides,
} from '../../../domain/content/roster-code'
import {
  ASTRAL_POOL_WHERE,
  DRAWABLE_WHERE,
  NORMAL_POOL_WHERE,
} from '../../../domain/gacha/card-pools'
import type { IocContainer } from '../../../types/application/ioc'
import type { CardArchetype } from '../../../types/domain/combat/archetype.types'
import type {
  CardElement,
  CardRarity,
  CardSetEntity,
  CardWithSet,
} from '../../../types/domain/gacha/gacha.types'
import type { PrimaTransactionClient } from '../../../types/infra/orm/client'
import type { ICardRepository } from '../../../types/infra/orm/repositories/card.repository.interface'
import { errorMessage } from '../../i18n/error-messages'
import { localizedNameOrder } from '../../i18n/locale-order'
import type { PostgresPrismaClient } from '../postgres-client'

const WITH_SET = { set: true } as const

export class CardRepository implements ICardRepository {
  readonly #prisma: PostgresPrismaClient

  constructor({ postgresOrm }: IocContainer) {
    this.#prisma = postgresOrm.prisma
  }

  findById(id: string): Promise<CardWithSet | null> {
    return this.#prisma.card.findUnique({
      where: { id },
      include: WITH_SET,
    }) as Promise<CardWithSet | null>
  }

  findAllActive(): Promise<CardWithSet[]> {
    return this.#prisma.card.findMany({
      where: { set: { isActive: true } },
      include: WITH_SET,
    }) as Promise<CardWithSet[]>
  }

  findAll(filter?: {
    setId?: string
    rarity?: CardRarity
  }): Promise<CardWithSet[]> {
    return this.#prisma.card.findMany({
      where: {
        ...(filter?.setId ? { setId: filter.setId } : {}),
        ...(filter?.rarity ? { rarity: filter.rarity } : {}),
      },
      include: WITH_SET,
      orderBy: [{ rarity: 'desc' }, localizedNameOrder()],
    }) as Promise<CardWithSet[]>
  }

  findActiveSets(): Promise<CardSetEntity[]> {
    return this.#prisma.cardSet.findMany({
      where: { isActive: true },
      orderBy: localizedNameOrder(),
    })
  }

  findAllSets(): Promise<CardSetEntity[]> {
    return this.#prisma.cardSet.findMany({ orderBy: localizedNameOrder() })
  }

  findSetById(id: string): Promise<CardSetEntity | null> {
    return this.#prisma.cardSet.findUnique({ where: { id } })
  }

  findActiveForPullInTx(
    tx: PrimaTransactionClient,
    forceLegendary: boolean,
  ): Promise<CardWithSet[]> {
    return tx.card.findMany({
      where: {
        ...NORMAL_POOL_WHERE,
        ...(forceLegendary ? { rarity: 'LEGENDARY' } : {}),
      },
      include: { set: true },
    }) as Promise<CardWithSet[]>
  }

  findActiveByRarityInTx(
    tx: PrimaTransactionClient,
    rarity: CardRarity,
  ): Promise<CardWithSet[]> {
    return tx.card.findMany({
      where: { ...DRAWABLE_WHERE, rarity },
      include: { set: true },
    }) as Promise<CardWithSet[]>
  }

  findActiveNormal(): Promise<CardWithSet[]> {
    return this.#prisma.card.findMany({
      where: NORMAL_POOL_WHERE,
      include: WITH_SET,
    }) as Promise<CardWithSet[]>
  }

  findActiveAstralInTx(tx: PrimaTransactionClient): Promise<CardWithSet[]> {
    return tx.card.findMany({
      where: ASTRAL_POOL_WHERE,
      include: { set: true },
    }) as Promise<CardWithSet[]>
  }

  /** Deux cartes ne partagent pas un code : la seconde est refusée. */
  async #assertCodeFree(code: string | null, exceptId?: string) {
    if (code === null) {
      return
    }
    const holder = await this.#prisma.card.findUnique({
      where: { code },
      select: { id: true },
    })
    if (holder && holder.id !== exceptId) {
      throw Boom.conflict(errorMessage('cards.codeAlreadyUsed', { code }))
    }
  }

  async create(data: {
    nameFr: string
    nameEn: string
    setId: string
    rarity: CardRarity
    dropWeight: number
    imageUrl: string
    element?: CardElement | null
    archetype: CardArchetype
  }): Promise<CardWithSet> {
    const code = rosterCodeOf(data.imageUrl)
    await this.#assertCodeFree(code)
    return this.#prisma.card.create({
      data: { ...data, ...rosterOverrides(code, data.rarity), code },
      include: WITH_SET,
    }) as Promise<CardWithSet>
  }

  async update(
    id: string,
    data: Partial<{
      nameFr: string
      nameEn: string
      rarity: CardRarity
      dropWeight: number
      setId: string
      imageUrl: string | null
      element: CardElement | null
      archetype: CardArchetype
    }>,
  ): Promise<CardWithSet> {
    // Le code est l'identité de la carte dans le roster : une nouvelle image
    // peut le poser, jamais l'effacer (une illustration remplacée par un
    // fichier au nom libre ne doit pas priver la carte de son sort).
    const code = rosterCodeOf(data.imageUrl ?? null)
    await this.#assertCodeFree(code, id)
    // Le roster fait foi : la carte garde l'identité de son code, celui que
    // pose la nouvelle image ou celui qu'elle porte déjà.
    const current =
      code ??
      (
        await this.#prisma.card.findUnique({
          where: { id },
          select: { code: true },
        })
      )?.code ??
      null
    return this.#prisma.card.update({
      where: { id },
      data: {
        ...data,
        ...rosterOverrides(current, data.rarity),
        ...(code !== null && { code }),
      },
      include: WITH_SET,
    }) as Promise<CardWithSet>
  }

  async delete(id: string): Promise<void> {
    await this.#prisma.card.delete({ where: { id } })
  }

  createSet(data: {
    nameFr: string
    nameEn: string
    descriptionFr?: string
    descriptionEn?: string
    isActive?: boolean
  }): Promise<CardSetEntity> {
    return this.#prisma.cardSet.create({ data })
  }

  updateSet(
    id: string,
    data: Partial<{
      nameFr: string
      nameEn: string
      descriptionFr: string
      descriptionEn: string
      isActive: boolean
    }>,
  ): Promise<CardSetEntity> {
    return this.#prisma.cardSet.update({ where: { id }, data })
  }

  async deleteSet(id: string): Promise<void> {
    await this.#prisma.cardSet.delete({ where: { id } })
  }

  findAllSetsWithCount(): Promise<
    (CardSetEntity & { _count: { cards: number } })[]
  > {
    return this.#prisma.cardSet.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { cards: true } } },
    }) as Promise<(CardSetEntity & { _count: { cards: number } })[]>
  }

  findAllForMedia(): Promise<
    { imageUrl: string | null; id: string; name: string; rarity: CardRarity }[]
  > {
    return this.#prisma.card.findMany({
      select: { imageUrl: true, id: true, name: true, rarity: true },
    }) as Promise<
      {
        imageUrl: string | null
        id: string
        name: string
        rarity: CardRarity
      }[]
    >
  }

  findByImageUrls(
    urls: string[],
  ): Promise<{ name: string; imageUrl: string | null }[]> {
    return this.#prisma.card.findMany({
      where: { imageUrl: { in: urls } },
      select: { name: true, imageUrl: true },
    })
  }

  async updateManyImageUrl(oldUrl: string, newUrl: string): Promise<void> {
    await this.#prisma.card.updateMany({
      where: { imageUrl: oldUrl },
      data: { imageUrl: newUrl },
    })
  }
}
