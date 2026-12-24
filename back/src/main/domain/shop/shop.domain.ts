import Boom from '@hapi/boom'

import {
  CapsuleType,
  CardRarity,
  type ShopItem,
} from '../../../generated/client'
import { errorMessage } from '../../infra/i18n/error-messages'
import type { PostgresOrm } from '../../infra/orm/postgres-client'
import type { IocContainer } from '../../types/application/ioc'
import type { UserUpgradeEffects } from '../../types/domain/economy/economy.types'
import type {
  BuyShopItemResult,
  IShopDomain,
} from '../../types/domain/shop/shop.domain.interface'
import type { ITeamProgressionDomain } from '../../types/domain/team-progression/team-progression.domain.interface'
import type { ConfigServiceInterface } from '../../types/infra/config/config.service.interface'
import type { PrimaTransactionClient } from '../../types/infra/orm/client'
import type { ICardBackRepository } from '../../types/infra/orm/repositories/card-back.repository.interface'
import type { IMachineRepository } from '../../types/infra/orm/repositories/machine.repository.interface'
import type { IShopItemRepository } from '../../types/infra/orm/repositories/shop-item.repository.interface'
import type { ISkillTreeRepository } from '../../types/infra/orm/repositories/skill-tree.repository.interface'
import type { IUserBoostRepository } from '../../types/infra/orm/repositories/user-boost.repository.interface'
import type { IUserCapsuleRepository } from '../../types/infra/orm/repositories/user-capsule.repository.interface'
import type { AchievementsDomainInterface } from '../achievements/achievements.domain.interface'
import type { UnlockedAchievement } from '../achievements/events.types'
import type { CombatPointsTx } from '../combat-points/combat-points.tx'
import { cardBackByCode } from '../content/card-backs.definitions'
import { machineByCode } from '../content/machines.definitions'
import {
  creditTokensInTx,
  loadTokenCreditCtx,
  type TokenCreditCtx,
} from '../economy/token-credit'
import { isMachineOnSale } from '../machines/machine-rules'
import { applyShopDiscount } from '../shared/discount'
import { retryOnSerialization } from '../shared/retry-serialization'
import { effectiveEnergyDailyCap, itemDailyCap } from './energy-cap'

type BoostValue = {
  multiplier?: number
  rarity?: string
  pulls?: number
  guaranteedRarity?: string
}

type EnergyValue = {
  combatPoints?: number
}

type MachineValue = {
  machineId?: string
}

type CosmeticValue = {
  cardBack?: string
}

type CapsuleValue = {
  capsuleType?: string
  quantity?: number
}

/** Code de la machine vendue par un article, s'il en vend une. */
export const machineOf = (item: {
  type: string
  value: unknown
}): string | undefined =>
  item.type === 'MACHINE'
    ? (item.value as MachineValue | null)?.machineId
    : undefined

/** Code du dos vendu par un article cosmétique, s'il en vend un. */
const cardBackOf = (item: ShopItem): string | undefined =>
  item.type === 'COSMETIC'
    ? (item.value as CosmeticValue | null)?.cardBack
    : undefined

export class ShopDomain implements IShopDomain {
  readonly #shopItemRepository: IShopItemRepository
  readonly #userBoostRepository: IUserBoostRepository
  readonly #userCapsuleRepository: IUserCapsuleRepository
  readonly #machineRepository: IMachineRepository
  readonly #cardBackRepository: ICardBackRepository
  readonly #postgresOrm: PostgresOrm
  readonly #achievementsDomain: AchievementsDomainInterface
  readonly #combatPointsTx: CombatPointsTx
  readonly #skillTreeRepository: ISkillTreeRepository
  readonly #configService: ConfigServiceInterface
  readonly #teamProgressionDomain: ITeamProgressionDomain

  constructor({
    shopItemRepository,
    userBoostRepository,
    userCapsuleRepository,
    machineRepository,
    cardBackRepository,
    postgresOrm,
    achievementsDomain,
    combatPointsTx,
    skillTreeRepository,
    configService,
    teamProgressionDomain,
  }: IocContainer) {
    this.#shopItemRepository = shopItemRepository
    this.#userBoostRepository = userBoostRepository
    this.#userCapsuleRepository = userCapsuleRepository
    this.#machineRepository = machineRepository
    this.#cardBackRepository = cardBackRepository
    this.#postgresOrm = postgresOrm
    this.#achievementsDomain = achievementsDomain
    this.#combatPointsTx = combatPointsTx
    this.#skillTreeRepository = skillTreeRepository
    this.#configService = configService
    this.#teamProgressionDomain = teamProgressionDomain
  }

  async buy(userId: string, shopItemId: string): Promise<BuyShopItemResult> {
    const item = await this.#shopItemRepository.findById(shopItemId)
    if (!item || !item.isActive) {
      throw Boom.notFound(errorMessage('shop.itemNotFound'))
    }

    // Validate shop item structure early (before transaction)
    this.#validateShopItem(item)

    const result = await retryOnSerialization(async () => {
      // PC_VAULT affects the regen settle inside creditInTx; GOLD_SHOP_DISCOUNT
      // and SHOP_DISCOUNT affect the price — all read outside the tx.
      const [effects, cfg, tokenCtx] = await Promise.all([
        this.#skillTreeRepository.getEffectsForUser(userId),
        item.type === 'ENERGY_PACK'
          ? this.#configService.getMany('shop.energyDailyCap')
          : undefined,
        item.type === 'TOKEN_PACK'
          ? loadTokenCreditCtx(
              {
                skillTreeRepository: this.#skillTreeRepository,
                configService: this.#configService,
                teamProgressionDomain: this.#teamProgressionDomain,
              },
              userId,
            )
          : undefined,
      ])
      const effectiveCost = applyShopDiscount(
        item.cost,
        item.currency === 'GOLD'
          ? effects.goldShopDiscount
          : effects.shopDiscount,
      )

      return this.#postgresOrm.executeWithTransactionClient(
        async (tx) => {
          const user = await tx.user.findUniqueOrThrow({
            where: { id: userId },
          })
          const balance = item.currency === 'GOLD' ? user.gold : user.dust
          if (balance < effectiveCost) {
            throw Boom.paymentRequired(
              item.currency === 'GOLD'
                ? errorMessage('economy.notEnoughGold')
                : errorMessage('economy.notEnoughDust'),
            )
          }

          await this.#checkItemConflicts(tx, userId, item)
          await this.#checkEnergyDailyCap(
            tx,
            userId,
            item,
            cfg,
            effects.energyPackCapBonus,
          )
          await this.#checkItemDailyCap(tx, userId, item)

          const purchase = await tx.purchase.create({
            data: {
              userId,
              shopItemId,
              amountSpent: effectiveCost,
              currency: item.currency,
            },
          })

          const updateData = this.#buildUpdateData(item, effectiveCost)
          await this.#applyBoostEffect(tx, userId, item)
          await this.#creditCapsules(tx, userId, item)
          await this.#grantMachine(tx, userId, item)
          await this.#grantCardBack(tx, userId, item)

          const newCombatPoints = await this.#creditPack(
            tx,
            userId,
            item,
            effects,
            tokenCtx,
          )

          const updated = await tx.user.update({
            where: { id: userId },
            data: updateData,
          })

          const allUnlocks = await this.#trackAchievements(
            tx,
            userId,
            item,
            effectiveCost,
          )

          return {
            purchase,
            effectiveCost,
            newDustTotal: updated.dust,
            newGoldTotal: updated.gold,
            newTokenTotal: updated.tokens,
            newCombatPoints,
            unlockedAchievements: allUnlocks,
          }
        },
        { isolationLevel: 'Serializable', maxWait: 5000, timeout: 10000 },
      )
    })

    return {
      purchaseId: result.purchase.id,
      currency: item.currency,
      amountSpent: result.effectiveCost,
      newDustTotal: result.newDustTotal,
      newGoldTotal: result.newGoldTotal,
      newTokenTotal: result.newTokenTotal,
      newCombatPoints: result.newCombatPoints,
      unlockedAchievements: result.unlockedAchievements,
      item: {
        id: item.id,
        name: item.name,
        type: item.type,
        value: item.value,
      },
    }
  }

  async #checkItemConflicts(
    tx: PrimaTransactionClient,
    userId: string,
    item: ShopItem,
  ): Promise<void> {
    const machineCode = machineOf(item)
    if (machineCode) {
      const owned = await this.#machineRepository.findOwned(userId, tx)
      if (owned.some((machine) => machine.code === machineCode)) {
        throw Boom.conflict(errorMessage('shop.machineAlreadyOwned'))
      }
    }
    const backCode = cardBackOf(item)
    if (backCode) {
      const owned = await this.#cardBackRepository.findOwned(userId, tx)
      if (owned.some((back) => back.code === backCode)) {
        throw Boom.conflict(errorMessage('shop.cardBackAlreadyOwned'))
      }
    }
  }

  async #checkEnergyDailyCap(
    tx: PrimaTransactionClient,
    userId: string,
    item: ShopItem,
    cfg: Record<'shop.energyDailyCap', number> | undefined,
    capBonus: number,
  ): Promise<void> {
    if (item.type !== 'ENERGY_PACK' || !cfg) {
      return
    }
    const startOfDayUtc = new Date()
    startOfDayUtc.setUTCHours(0, 0, 0, 0)
    const usedToday = await tx.purchase.count({
      where: {
        userId,
        purchasedAt: { gte: startOfDayUtc },
        shopItem: { type: 'ENERGY_PACK' },
      },
    })
    if (
      usedToday >= effectiveEnergyDailyCap(cfg['shop.energyDailyCap'], capBonus)
    ) {
      throw Boom.tooManyRequests(errorMessage('shop.energyDailyCapReached'))
    }
  }

  async #checkItemDailyCap(
    tx: PrimaTransactionClient,
    userId: string,
    item: ShopItem,
  ): Promise<void> {
    const cap = itemDailyCap(item.value)
    if (cap === null) {
      return
    }
    const startOfDayUtc = new Date()
    startOfDayUtc.setUTCHours(0, 0, 0, 0)
    const usedToday = await tx.purchase.count({
      where: {
        userId,
        shopItemId: item.id,
        purchasedAt: { gte: startOfDayUtc },
      },
    })
    if (usedToday >= cap) {
      throw Boom.tooManyRequests(errorMessage('shop.itemDailyCapReached'))
    }
  }

  /**
   * Crédite le contenu d'un pack d'énergie ou de jetons. Les jetons passent
   * par creditTokensInTx pour régler la régénération en attente avant le
   * crédit (REGEN, TOKEN_VAULT, MULTI_TOKEN_CHANCE, TOKEN_OVERFLOW_DUST).
   * Renvoie les points de combat après crédit pour un pack d'énergie.
   */
  async #creditPack(
    tx: PrimaTransactionClient,
    userId: string,
    item: ShopItem,
    effects: UserUpgradeEffects,
    tokenCtx: TokenCreditCtx | undefined,
  ): Promise<number | undefined> {
    if (item.type === 'ENERGY_PACK') {
      const energyValue = item.value as EnergyValue
      const credit = await this.#combatPointsTx.creditInTx(
        tx,
        userId,
        energyValue.combatPoints as number,
        effects,
      )
      return credit.combatPointsAfter
    }
    if (item.type === 'TOKEN_PACK' && tokenCtx) {
      const value = item.value as { tokens: number }
      await creditTokensInTx(tx, userId, value.tokens, tokenCtx)
    }
    return undefined
  }

  #buildUpdateData(
    item: ShopItem,
    effectiveCost: number,
  ): Record<string, unknown> {
    return item.currency === 'GOLD'
      ? { gold: { decrement: effectiveCost } }
      : { dust: { decrement: effectiveCost } }
  }

  async #applyBoostEffect(
    tx: PrimaTransactionClient,
    userId: string,
    item: ShopItem,
  ): Promise<void> {
    if (item.type !== 'BOOST') {
      return
    }
    const boostValue = item.value as BoostValue

    // Guard: ensure at least one boost type is specified
    if (boostValue.multiplier == null && boostValue.guaranteedRarity == null) {
      throw Boom.internal(errorMessage('shop.boostMissingEffect'))
    }

    // Guard: ensure pulls count is positive
    const pulls = boostValue.pulls ?? 0
    if (pulls <= 0) {
      throw Boom.internal(errorMessage('shop.boostMissingPulls'))
    }

    const activeBoosts = await this.#userBoostRepository.findActiveByUserInTx(
      tx,
      userId,
    )

    if (boostValue.multiplier != null) {
      // Validate rarity for weight boost
      this.#validateRarity(boostValue.rarity)
      const sameRarity = activeBoosts.find(
        (b) =>
          b.weightMultiplier != null && b.weightRarity === boostValue.rarity,
      )
      if (sameRarity) {
        // Même article racheté → on prolonge. Multiplicateur différent sur la
        // même rareté : ambigu (lequel appliquer ?), on refuse.
        if (sameRarity.weightMultiplier !== boostValue.multiplier) {
          throw Boom.conflict(errorMessage('shop.boostRarityConflict'))
        }
        await this.#userBoostRepository.extendInTx(tx, sameRarity.id, pulls)
        return
      }
      await this.#userBoostRepository.createInTx(tx, {
        userId,
        weightMultiplier: boostValue.multiplier,
        weightRarity: boostValue.rarity as CardRarity,
        pullsRemaining: pulls,
      })
    } else if (boostValue.guaranteedRarity != null) {
      // Validate rarity for guaranteed boost
      this.#validateRarity(boostValue.guaranteedRarity)
      // Une garantie en attente par rareté : la racheter en cours ne peut pas
      // la prolonger sans fausser sa promesse (« dans tes 10 prochains
      // tirages »). Une garantie déjà tenue ne bloque plus le rachat.
      const hasGuarantee = activeBoosts.some(
        (b) =>
          b.guaranteedRarity === boostValue.guaranteedRarity && !b.satisfied,
      )
      if (hasGuarantee) {
        throw Boom.conflict(errorMessage('shop.boostGuaranteeConflict'))
      }
      await this.#userBoostRepository.createInTx(tx, {
        userId,
        guaranteedRarity: boostValue.guaranteedRarity as CardRarity,
        pullsRemaining: pulls,
      })
    }
  }

  async #creditCapsules(
    tx: PrimaTransactionClient,
    userId: string,
    item: ShopItem,
  ): Promise<void> {
    if (item.type !== 'CAPSULE') {
      return
    }
    const value = item.value as CapsuleValue
    await this.#userCapsuleRepository.creditInTx(
      tx,
      userId,
      value.capsuleType as CapsuleType,
      value.quantity as number,
    )
  }

  async #grantMachine(
    tx: PrimaTransactionClient,
    userId: string,
    item: ShopItem,
  ): Promise<void> {
    const code = machineOf(item)
    if (code) {
      // Achetée, donc déjà vue : pas de pastille « nouveau ».
      await this.#machineRepository.grant(userId, [code], { tx, seen: true })
    }
  }

  async #grantCardBack(
    tx: PrimaTransactionClient,
    userId: string,
    item: ShopItem,
  ): Promise<void> {
    const code = cardBackOf(item)
    if (code) {
      // Acheté, donc déjà vu : pas de pastille « nouveau ».
      await this.#cardBackRepository.grant(userId, [code], { tx, seen: true })
    }
  }

  #validateRarity(rarity?: string): void {
    const validRarities = Object.values(CardRarity)
    if (rarity && !validRarities.includes(rarity as CardRarity)) {
      throw Boom.internal(errorMessage('shop.boostInvalidRarity', { rarity }))
    }
  }

  #validateShopItem(item: ShopItem): void {
    if (item.type === 'BOOST') {
      const boostValue = item.value as BoostValue
      // Validate that at least one boost type is specified
      if (
        boostValue.multiplier == null &&
        boostValue.guaranteedRarity == null
      ) {
        throw Boom.internal(errorMessage('shop.boostMissingEffect'))
      }
      // Validate that pulls count is positive
      if ((boostValue.pulls ?? 0) <= 0) {
        throw Boom.internal(errorMessage('shop.boostMissingPulls'))
      }
    }
    if (item.type === 'ENERGY_PACK') {
      const energyValue = item.value as EnergyValue
      const pc = energyValue.combatPoints
      if (pc == null || !Number.isInteger(pc) || pc <= 0) {
        throw Boom.internal(errorMessage('shop.energyPackMissingCombatPoints'))
      }
    }
    if (item.type === 'CAPSULE') {
      this.#validateCapsuleValue(item.value as CapsuleValue)
    }
    if (item.type === 'MACHINE') {
      this.#validateMachine(machineOf(item))
    }
    const code = cardBackOf(item)
    if (code && !cardBackByCode(code)) {
      throw Boom.internal(errorMessage('shop.cardBackUnknown', { code }))
    }
  }

  #validateMachine(code?: string): void {
    const machine = code ? machineByCode(code) : undefined
    if (!machine) {
      throw Boom.internal(
        errorMessage('shop.machineUnknown', { code: `${code}` }),
      )
    }
    if (!isMachineOnSale(machine.unlock, new Date())) {
      throw Boom.conflict(errorMessage('shop.machineOutOfSeason'))
    }
  }

  #validateCapsuleValue(capsuleValue: CapsuleValue): void {
    const validTypes = Object.values(CapsuleType)
    if (
      !capsuleValue.capsuleType ||
      !validTypes.includes(capsuleValue.capsuleType as CapsuleType)
    ) {
      throw Boom.internal(errorMessage('shop.capsuleInvalidType'))
    }
    const qty = capsuleValue.quantity
    if (qty == null || !Number.isInteger(qty) || qty <= 0) {
      throw Boom.internal(errorMessage('shop.capsuleMissingQuantity'))
    }
  }

  async #trackAchievements(
    tx: PrimaTransactionClient,
    userId: string,
    item: ShopItem,
    effectiveCost: number,
  ): Promise<UnlockedAchievement[]> {
    const events = []
    if (item.type === 'MACHINE') {
      const value = item.value as { machineId: string }
      events.push({
        kind: 'MACHINE_PURCHASED' as const,
        machineId: value.machineId,
      })
    }
    events.push(
      item.currency === 'GOLD'
        ? { kind: 'GOLD_SPENT' as const, amount: effectiveCost }
        : { kind: 'DUST_SPENT' as const, amount: effectiveCost },
    )
    const allUnlocks: UnlockedAchievement[] = []
    for (const e of events) {
      const unlocks = await this.#achievementsDomain.track(tx, userId, e)
      allUnlocks.push(...unlocks)
    }
    return allUnlocks
  }
}
