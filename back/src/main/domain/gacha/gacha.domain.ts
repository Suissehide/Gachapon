import Boom from '@hapi/boom'

import type { CapsuleType, PullSource } from '../../../generated/client'
import { errorMessage } from '../../infra/i18n/error-messages'
import type { IocContainer } from '../../types/application/ioc'
import type { UserUpgradeEffects } from '../../types/domain/economy/economy.types'
import type {
  CapsulePullResult,
  GachaDomainInterface,
} from '../../types/domain/gacha/gacha.domain.interface'
import type {
  CardRarity,
  CardVariant,
  CardWithSet,
  PullBatchResult,
  PullResult,
} from '../../types/domain/gacha/gacha.types'
import type { ITeamProgressionDomain } from '../../types/domain/team-progression/team-progression.domain.interface'
import type { ConfigServiceInterface } from '../../types/infra/config/config.service.interface'
import type {
  PostgresORMInterface,
  PrimaTransactionClient,
} from '../../types/infra/orm/client'
import type { ICardRepository } from '../../types/infra/orm/repositories/card.repository.interface'
import type { IGachaPullRepository } from '../../types/infra/orm/repositories/gacha-pull.repository.interface'
import type { ISkillTreeRepository } from '../../types/infra/orm/repositories/skill-tree.repository.interface'
import type { UserRepositoryInterface } from '../../types/infra/orm/repositories/user.repository.interface'
import type { IUserBoostRepository } from '../../types/infra/orm/repositories/user-boost.repository.interface'
import type { IUserCapsuleRepository } from '../../types/infra/orm/repositories/user-capsule.repository.interface'
import type { IUserCardRepository } from '../../types/infra/orm/repositories/user-card.repository.interface'
import type { UserRewardRepositoryInterface } from '../../types/infra/orm/repositories/user-reward.repository.interface'
import type { AchievementsDomainInterface } from '../achievements/achievements.domain.interface'
import {
  calculateTokens,
  effectiveRegenInterval,
  overflowDust,
} from '../economy/economy.domain'
import {
  milestoneSourceId,
  milestonesCrossed,
  skillPointsGained,
} from '../shared/level-rewards'
import { levelAfterXpGain } from '../shared/xp'
import { pickCapsuleCard } from './capsule-pick'
import { capsulePoolOf } from './card-pools'

// ---------------------------------------------------------------------------
// Boost weight helper (exported for unit tests)
// ---------------------------------------------------------------------------

/**
 * Computes the effective draw weight for a card, applying luck and boost multipliers.
 *
 * Formula: dropWeight × (RARE+? luckMultiplier : 1) × Π(weightMultiplier des boosts dont la rareté matche)
 *
 * Null weightRarity is silently ignored (no multiplication, no crash).
 */
/**
 * « Vœu exaucé » (`WISHLIST_PULL_CHANCE`) : réoriente un tirage vers une carte
 * souhaitée — à rareté CONSTANTE.
 *
 * C'est tout l'intérêt de la mécanique : la rareté tirée n'est jamais
 * modifiée, seule l'identité de la carte l'est. Souhaiter une légendaire ne
 * fait donc pas fuiter du légendaire, il faut toujours en tirer une d'abord.
 * Aucun taux de l'économie ne bouge, quel que soit le niveau du nœud.
 *
 * Fonction pure — le rng est injecté.
 */
export function applyWishlistRedirect<T extends { id: string; rarity: string }>(
  card: T,
  wishedCards: readonly T[],
  chancePct: number,
  rng: () => number = Math.random,
): T {
  if (chancePct <= 0) {
    return card
  }
  const candidates = wishedCards.filter(
    (w) => w.rarity === card.rarity && w.id !== card.id,
  )
  if (candidates.length === 0) {
    return card
  }
  if (rng() >= chancePct / 100) {
    return card
  }
  return candidates[Math.floor(rng() * candidates.length)] ?? card
}

export function weightFor(
  card: CardWithSet,
  luckMultiplier: number,
  weightBoosts?: Array<{
    weightMultiplier: number
    weightRarity: CardRarity | null
  }>,
): number {
  const LUCK_RARITIES = new Set(['RARE', 'EPIC', 'LEGENDARY'])
  let weight = LUCK_RARITIES.has(card.rarity)
    ? card.dropWeight * luckMultiplier
    : card.dropWeight
  for (const boost of weightBoosts ?? []) {
    if (
      boost.weightRarity != null &&
      card.rarity === (boost.weightRarity as string)
    ) {
      weight *= boost.weightMultiplier
    }
  }
  return weight
}

export function pickWeightedRandom(
  cards: CardWithSet[],
  weightBoosts?: Array<{
    weightMultiplier: number
    weightRarity: CardRarity | null
  }>,
  luckMultiplier = 1.0,
): CardWithSet {
  if (cards.length === 0) {
    throw new Error('No cards to pick from')
  }
  const total = cards.reduce(
    (sum, c) => sum + weightFor(c, luckMultiplier, weightBoosts),
    0,
  )
  if (total === 0) {
    throw new Error('All cards have zero weight')
  }
  let roll = Math.random() * total
  for (const card of cards) {
    roll -= weightFor(card, luckMultiplier, weightBoosts)
    if (roll <= 0) {
      return card
    }
  }
  const last = cards.at(-1)
  if (!last) {
    throw new Error('No cards to pick from')
  }
  return last
}

export function pickWeightedRandomWithLuck(
  cards: CardWithSet[],
  luckMultiplier: number,
  weightBoosts?: Array<{
    weightMultiplier: number
    weightRarity: CardRarity | null
  }>,
): CardWithSet {
  if (cards.length === 0) {
    throw new Error('No cards to pick from')
  }
  const weighted = cards.map((card) => ({
    card,
    weight: weightFor(card, luckMultiplier, weightBoosts),
  }))
  const total = weighted.reduce((sum, { weight }) => sum + weight, 0)
  if (total === 0) {
    throw new Error('All cards have zero weight')
  }
  let roll = Math.random() * total
  for (const { card, weight } of weighted) {
    roll -= weight
    if (roll <= 0) {
      return card
    }
  }
  const last = weighted.at(-1)
  if (!last) {
    throw new Error('No cards to pick from')
  }
  return last.card
}

export type VariantRates = {
  brilliantRateRare: number
  brilliantRateEpic: number
  brilliantRateLegendary: number
  holoRateRare: number
  holoRateEpic: number
  holoRateLegendary: number
}

const VARIANT_ELIGIBLE = ['RARE', 'EPIC', 'LEGENDARY'] as const
type VariantEligibleRarity = (typeof VARIANT_ELIGIBLE)[number]

function rarityKey(
  rarity: VariantEligibleRarity,
): 'Rare' | 'Epic' | 'Legendary' {
  const map = { RARE: 'Rare', EPIC: 'Epic', LEGENDARY: 'Legendary' } as const
  return map[rarity]
}

export function pickVariant(
  rarity: string,
  rates: VariantRates,
  variantLuckMultiplier = 1,
): CardVariant {
  if (!(VARIANT_ELIGIBLE as readonly string[]).includes(rarity)) {
    return 'NORMAL' as CardVariant
  }
  const key = rarityKey(rarity as VariantEligibleRarity)
  const brilliantRate =
    (rates[`brilliantRate${key}`] ?? 0) * variantLuckMultiplier
  const holoRate = (rates[`holoRate${key}`] ?? 0) * variantLuckMultiplier
  // Note: multiplied rates are not capped; combined brilliant+holo > 100 makes NORMAL unreachable by design
  // (les taux réels du jeu sont ≤ 5 % × 2 max, donc ce cas ne survient pas en pratique)
  const roll = Math.random() * 100
  if (roll < brilliantRate) {
    return 'BRILLIANT' as CardVariant
  }
  if (roll < brilliantRate + holoRate) {
    return 'HOLOGRAPHIC' as CardVariant
  }
  return 'NORMAL' as CardVariant
}

/** Seuil de pity effectif pour un utilisateur (réduction skill tree, plancher 10). */
export function effectivePityThreshold(
  pityThreshold: number,
  pityReduction = 0,
): number {
  return Math.max(10, pityThreshold - pityReduction)
}

function isPrismaSerializationError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code: string }).code === 'P2034'
  )
}

type PullCfg = {
  tokenRegenIntervalMinutes: number
  tokenMaxStock: number
  pityThreshold: number
  astralPityThreshold: number
  cometPityThreshold: number
  dustByRarity: Record<string, number>
  variantRates: VariantRates
  upgrades: UserUpgradeEffects
  xpPerPull: number
  pullTokenCost: number
  xpCurve: { base: number; slope: number; levelCap: number }
  refillEnergyOnLevelUp: boolean
  /** Effet appliqué du bonus d'équipe `loot` (points de pourcentage), résolu
   *  UNE fois avant la transaction — même motif que `upgrades`. */
  teamLootBonusPct: number
  /** Cartes souhaitées, résolues UNE fois avant la transaction. Cible de la
   *  redirection « Vœu exaucé » (cf. `applyWishlistRedirect`). */
  wishedCardIds: readonly string[]
}

// ---------------------------------------------------------------------------
// In-memory boost tracking (shared across steps in a batch)
// ---------------------------------------------------------------------------

type BoostState = {
  id: string
  weightMultiplier: number | null
  weightRarity: string | null
  guaranteedRarity: string | null
  pullsRemaining: number
  satisfied: boolean
  /** Number of pulls consumed so far — used to persist a single bulk decrement. */
  pullsConsumed: number
}

const RARITY_ORDER: Record<string, number> = {
  COMMON: 0,
  UNCOMMON: 1,
  RARE: 2,
  EPIC: 3,
  LEGENDARY: 4,
}

function rarityGte(a: string, b: string): boolean {
  return (RARITY_ORDER[a] ?? -1) >= (RARITY_ORDER[b] ?? -1)
}

const GOLDEN_RARITIES = new Set(['RARE', 'EPIC', 'LEGENDARY'])

/**
 * Restreint le pool d'un tirage hors pitié. Précédence : garantie > boule d'or.
 * La garantie ne se déclenche qu'au DERNIER tirage du boost (pullsRemaining
 * === 1) s'il n'est pas encore satisfait, et restreint le pool à SA rareté ou
 * mieux. Deux garanties échues au même tirage : la plus haute l'emporte (elle
 * satisfait aussi l'autre). Pool filtré vide → pool d'origine.
 */
function narrowPool(
  cards: CardWithSet[],
  boosts: readonly BoostState[],
  isGolden: boolean,
): { cards: CardWithSet[]; wasBoostGuarantee: boolean } {
  const guaranteed = boosts
    .filter(
      (b) =>
        b.guaranteedRarity != null && !b.satisfied && b.pullsRemaining === 1,
    )
    .map((b) => b.guaranteedRarity as string)
    .sort((a, b) => (RARITY_ORDER[b] ?? -1) - (RARITY_ORDER[a] ?? -1))[0]
  if (guaranteed) {
    const filtered = cards.filter((c) => rarityGte(c.rarity, guaranteed))
    return filtered.length > 0
      ? { cards: filtered, wasBoostGuarantee: true }
      : { cards, wasBoostGuarantee: false }
  }
  if (isGolden) {
    const filtered = cards.filter((c) => GOLDEN_RARITIES.has(c.rarity))
    if (filtered.length > 0) {
      return { cards: filtered, wasBoostGuarantee: false }
    }
  }
  return { cards, wasBoostGuarantee: false }
}

/** Boosts de poids actifs (rareté nulle ignorée), ou undefined s'il n'y en a aucun. */
function activeWeightBoosts(
  boosts: readonly BoostState[],
):
  | Array<{ weightMultiplier: number; weightRarity: CardRarity | null }>
  | undefined {
  const args = boosts.flatMap((b) =>
    b.weightMultiplier != null && b.weightRarity != null && b.pullsRemaining > 0
      ? [
          {
            weightMultiplier: b.weightMultiplier,
            weightRarity: b.weightRarity as CardRarity,
          },
        ]
      : [],
  )
  return args.length > 0 ? args : undefined
}

/** Décrémente en mémoire chaque boost actif et marque satisfaite la garantie
 *  atteinte par la carte tirée. */
function consumeBoosts(boosts: BoostState[], card: CardWithSet): void {
  for (const boost of boosts) {
    if (boost.pullsRemaining <= 0) {
      continue
    }
    boost.pullsRemaining -= 1
    boost.pullsConsumed += 1
    if (
      boost.guaranteedRarity != null &&
      !boost.satisfied &&
      rarityGte(card.rarity, boost.guaranteedRarity)
    ) {
      boost.satisfied = true
    }
  }
}

function toBoostState(b: {
  id: string
  weightMultiplier: number | null
  weightRarity: string | null
  guaranteedRarity: string | null
  pullsRemaining: number
  satisfied: boolean
}): BoostState {
  return {
    id: b.id,
    weightMultiplier: b.weightMultiplier,
    weightRarity: b.weightRarity,
    guaranteedRarity: b.guaranteedRarity,
    pullsRemaining: b.pullsRemaining,
    satisfied: b.satisfied,
    pullsConsumed: 0,
  }
}

/** Plage de niveaux couverte par les montées d'un batch, ou undefined. */
function mergeLevelUps(
  levelUps: ReadonlyArray<{ from: number; to: number } | undefined>,
): { from: number; to: number } | undefined {
  const ups = levelUps.filter(
    (l): l is { from: number; to: number } => l !== undefined,
  )
  if (ups.length === 0) {
    return undefined
  }
  return {
    from: Math.min(...ups.map((l) => l.from)),
    to: Math.max(...ups.map((l) => l.to)),
  }
}

/** Une carte de capsule : pitié de la capsule au seuil → légendaire ; sinon
 *  boule d'or tirée comme au tirage normal, qui restreint à RARE+. Chance,
 *  boule d'or, pitié réduite et « Vœu exaucé » s'appliquent comme aux jetons. */
function drawCapsule(
  cfg: PullCfg,
  normalPool: CardWithSet[],
  capsulePool: CardWithSet[],
  capsulePity: number,
  pityThreshold: number,
): { card: CardWithSet; isGolden: boolean } {
  const isPityForced =
    capsulePity >=
    effectivePityThreshold(pityThreshold, cfg.upgrades.pityReduction ?? 0)
  const isGolden =
    !isPityForced && Math.random() < (cfg.upgrades.goldenBallChance ?? 0) / 100
  const drawn = pickCapsuleCard(normalPool, capsulePool, {
    luckMultiplier: cfg.upgrades.luckMultiplier,
    forceLegendary: isPityForced,
    minRarity: isGolden ? 'RARE' : undefined,
  })
  // « Vœu exaucé » : vœux pris dans la capsule, pour ne jamais en sortir.
  const card = applyWishlistRedirect(
    drawn,
    capsulePool.filter((c) => cfg.wishedCardIds.includes(c.id)),
    cfg.upgrades.wishlistPullChance ?? 0,
  )
  return { card, isGolden }
}

/** Seuil de garantie d'une capsule. Chaque type a son compteur (colonne de
 *  la ligne d'inventaire) ; les élémentaires prennent le seuil des jetons. */
function capsulePityThreshold(type: CapsuleType, cfg: PullCfg) {
  if (type === 'ASTRAL') {
    return cfg.astralPityThreshold
  }
  if (type === 'COMET') {
    return cfg.cometPityThreshold
  }
  return cfg.pityThreshold
}

/** Source enregistrée sur le tirage. Aucune capsule n'entre dans la fenêtre
 *  des paris (wager.repository#countedPullsWindow) : toutes ont leur garantie. */
function capsulePullSource(type: CapsuleType): PullSource {
  if (type === 'ASTRAL' || type === 'COMET') {
    return type
  }
  return 'CAPSULE'
}

type Unlocks = Awaited<ReturnType<AchievementsDomainInterface['track']>>

type StepOutcome = {
  pull: Awaited<ReturnType<IGachaPullRepository['createInTx']>>
  card: CardWithSet
  wasDuplicate: boolean
  newFinish: boolean
  dustEarned: number
  unlockedAchievements: Awaited<
    ReturnType<AchievementsDomainInterface['track']>
  >
  nextPity: number
  wasGoldenBall: boolean
  wasBoostGuarantee: boolean
}

export class GachaDomain implements GachaDomainInterface {
  readonly #postgresOrm: PostgresORMInterface
  readonly #configService: ConfigServiceInterface
  readonly #userRepository: UserRepositoryInterface
  readonly #cardRepository: ICardRepository
  readonly #userCardRepository: IUserCardRepository
  readonly #gachaPullRepository: IGachaPullRepository
  readonly #skillTreeRepository: ISkillTreeRepository
  readonly #achievementsDomain: AchievementsDomainInterface
  readonly #userRewardRepository: UserRewardRepositoryInterface
  readonly #userBoostRepository: IUserBoostRepository
  readonly #combatPointsTx: IocContainer['combatPointsTx']
  readonly #teamProgressionDomain: ITeamProgressionDomain
  readonly #userCapsuleRepository: IUserCapsuleRepository

  constructor({
    postgresOrm,
    configService,
    userRepository,
    cardRepository,
    userCardRepository,
    gachaPullRepository,
    skillTreeRepository,
    achievementsDomain,
    userRewardRepository,
    userBoostRepository,
    combatPointsTx,
    teamProgressionDomain,
    userCapsuleRepository,
  }: IocContainer) {
    this.#postgresOrm = postgresOrm
    this.#configService = configService
    this.#userRepository = userRepository
    this.#cardRepository = cardRepository
    this.#userCardRepository = userCardRepository
    this.#gachaPullRepository = gachaPullRepository
    this.#skillTreeRepository = skillTreeRepository
    this.#achievementsDomain = achievementsDomain
    this.#userRewardRepository = userRewardRepository
    this.#userBoostRepository = userBoostRepository
    this.#combatPointsTx = combatPointsTx
    this.#teamProgressionDomain = teamProgressionDomain
    this.#userCapsuleRepository = userCapsuleRepository
  }

  async #loadUserAndInitialState(
    tx: PrimaTransactionClient,
    userId: string,
    cfg: PullCfg,
  ): Promise<{
    user: Awaited<ReturnType<UserRepositoryInterface['findByIdOrThrowInTx']>>
    state: {
      currentTokens: number
      currentPity: number
      newLastTokenAt: Date | null
      /** Poussière due au débordement de jetons, à ajouter au gain du tirage. */
      overflowDustGained: number
    }
  }> {
    const user = await this.#userRepository.findByIdOrThrowInTx(tx, userId)
    const effectiveInterval = effectiveRegenInterval({
      intervalMinutes: cfg.tokenRegenIntervalMinutes,
      reductionMinutes: cfg.upgrades.regenReductionMinutes,
      lootBonusPct: cfg.teamLootBonusPct,
    })
    const effectiveMaxStock = cfg.tokenMaxStock + cfg.upgrades.tokenVaultBonus
    const { tokens, newLastTokenAt, overflow } = calculateTokens(
      user.lastTokenAt,
      user.tokens,
      effectiveInterval,
      effectiveMaxStock,
      cfg.upgrades.multiTokenChance,
    )
    return {
      user,
      state: {
        currentTokens: tokens,
        currentPity: user.pityCurrent,
        newLastTokenAt,
        overflowDustGained: overflowDust(
          overflow,
          cfg.upgrades.tokenOverflowDust,
        ),
      },
    }
  }

  /** Cartes souhaitées du joueur, cible de « Vœu exaucé ». */
  async #wishedCardIds(userId: string): Promise<string[]> {
    const rows = await this.#postgresOrm.prisma.userWishlistCard.findMany({
      where: { userId },
      select: { cardId: true },
    })
    return rows.map((row) => row.cardId)
  }

  /** Variante, ajout à la collection, ligne `GachaPull` et `PULL_COMPLETED`
   *  d'une carte tirée — commun aux tirages normal et de capsule. */
  async #recordPullInTx(
    tx: PrimaTransactionClient,
    userId: string,
    cfg: PullCfg,
    card: CardWithSet,
    source: PullSource,
  ): Promise<{
    pull: StepOutcome['pull']
    wasDuplicate: boolean
    newFinish: boolean
    unlockedAchievements: Unlocks
  }> {
    const variant = pickVariant(
      card.rarity,
      cfg.variantRates,
      cfg.upgrades.variantLuckMultiplier ?? 1,
    )
    const { wasDuplicate, newFinish } =
      await this.#userCardRepository.upsertInTx(tx, userId, card.id, variant)
    // « Écho » : une copie de plus, sans vernis, pour l'ascension.
    if (
      wasDuplicate &&
      Math.random() < (cfg.upgrades.duplicateEchoChance ?? 0) / 100
    ) {
      await this.#userCardRepository.upsertInTx(tx, userId, card.id, 'NORMAL')
    }
    const pull = await this.#gachaPullRepository.createInTx(tx, {
      userId,
      cardId: card.id,
      variant,
      wasDuplicate,
      dustEarned: 0,
      source,
    })
    const unlockedAchievements = await this.#achievementsDomain.track(
      tx,
      userId,
      {
        kind: 'PULL_COMPLETED',
        cardId: card.id,
        rarity: card.rarity,
        variant,
        wasDuplicate,
      },
    )
    return { pull, wasDuplicate, newFinish, unlockedAchievements }
  }

  async #executeSinglePullStep(
    tx: PrimaTransactionClient,
    userId: string,
    cfg: PullCfg,
    stepState: { currentTokens: number; currentPity: number },
    boosts: BoostState[],
  ): Promise<StepOutcome> {
    const pityThreshold = effectivePityThreshold(
      cfg.pityThreshold,
      cfg.upgrades.pityReduction ?? 0,
    )
    const isPityForced = stepState.currentPity >= pityThreshold
    const pool = await this.#cardRepository.findActiveForPullInTx(
      tx,
      isPityForced,
    )
    if (pool.length === 0) {
      throw Boom.internal(errorMessage('gacha.noActiveCards'))
    }

    const goldenBallChance = cfg.upgrades.goldenBallChance ?? 0
    // Roll golden ball before guarantee check (short-circuit: not rolled when pity fires)
    const isGolden = !isPityForced && Math.random() < goldenBallChance / 100

    const { cards: activeCards, wasBoostGuarantee } = isPityForced
      ? { cards: pool, wasBoostGuarantee: false }
      : narrowPool(pool, boosts, isGolden)

    // Weight boosts: apply every active boost to its rarity (null ignored defensively)
    const weightBoostArg = activeWeightBoosts(boosts)

    const drawn =
      cfg.upgrades.luckMultiplier === 1.0
        ? pickWeightedRandom(activeCards, weightBoostArg)
        : pickWeightedRandomWithLuck(
            activeCards,
            cfg.upgrades.luckMultiplier,
            weightBoostArg,
          )

    // « Vœu exaucé » : réoriente vers un vœu de MÊME rareté. Les candidats se
    // prennent dans `activeCards` — déjà filtré par la pitié, la garantie ou la
    // boule d'or — pour ne jamais faire sortir une carte hors du pool du tirage.
    const card = applyWishlistRedirect(
      drawn,
      activeCards.filter((c) => cfg.wishedCardIds.includes(c.id)),
      cfg.upgrades.wishlistPullChance ?? 0,
    )

    consumeBoosts(boosts, card)

    const { pull, wasDuplicate, newFinish, unlockedAchievements } =
      await this.#recordPullInTx(tx, userId, cfg, card, 'TOKEN')
    const dustEarned = 0
    const isLegendary = card.rarity === 'LEGENDARY'
    const nextPity = isLegendary ? 0 : stepState.currentPity + 1
    return {
      pull,
      card,
      wasDuplicate,
      newFinish,
      dustEarned,
      unlockedAchievements,
      nextPity,
      wasGoldenBall: isGolden,
      wasBoostGuarantee,
    }
  }

  async #writeFinalUserUpdate(
    tx: PrimaTransactionClient,
    userId: string,
    finalTokens: number,
    totalDust: number,
    totalXp: number,
    newLevel: number,
    finalPity: number,
    newLastTokenAt: Date | null,
    skillPointsIncrement?: number,
  ): Promise<void> {
    await this.#userRepository.updateAfterPullInTx(tx, userId, {
      tokens: finalTokens,
      dustIncrement: totalDust,
      xpIncrement: totalXp,
      newLevel,
      pityCurrent: finalPity,
      lastTokenAt: newLastTokenAt,
      skillPointsIncrement,
    })
  }

  async #persistBoostDecrements(
    tx: PrimaTransactionClient,
    boosts: BoostState[],
  ): Promise<void> {
    for (const boost of boosts) {
      if (boost.pullsConsumed > 0) {
        await this.#userBoostRepository.decrementInTx(tx, boost.id, {
          by: boost.pullsConsumed,
          ...(boost.satisfied ? { satisfied: true } : {}),
        })
      }
    }
  }

  async #loadBoostsInTx(
    tx: PrimaTransactionClient,
    userId: string,
  ): Promise<BoostState[]> {
    const rawBoosts = await this.#userBoostRepository.findActiveByUserInTx(
      tx,
      userId,
    )
    return rawBoosts.map(toBoostState)
  }

  /** Succès de dépense de jetons et de montée de niveau, suivis en parallèle. */
  #trackSpendAndLevel(
    tx: PrimaTransactionClient,
    userId: string,
    spentAmount: number,
    oldLevel: number,
    newLevel: number,
  ): Promise<[Unlocks, Unlocks]> {
    return Promise.all([
      spentAmount > 0
        ? this.#achievementsDomain.track(tx, userId, {
            kind: 'TOKENS_SPENT',
            amount: spentAmount,
          })
        : Promise.resolve([] as Unlocks),
      newLevel > oldLevel
        ? this.#achievementsDomain.track(tx, userId, {
            kind: 'LEVEL_UP',
            newLevel,
          })
        : Promise.resolve([] as Unlocks),
    ])
  }

  /** Packs de palier franchis + recharge d'énergie. Rien sans montée de niveau. */
  async #grantLevelUpRewards(
    tx: PrimaTransactionClient,
    userId: string,
    cfg: PullCfg,
    oldLevel: number,
    newLevel: number,
  ): Promise<void> {
    if (newLevel <= oldLevel) {
      return
    }
    const { prestigeRank } = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { prestigeRank: true },
    })
    for (const pack of milestonesCrossed(
      oldLevel,
      newLevel,
      cfg.upgrades.milestoneBonus,
    )) {
      const milestoneReward = await tx.reward.create({
        data: { tokens: pack.tokens, dust: pack.dust, xp: 0 },
      })
      await this.#userRewardRepository.upsertInTx(tx, {
        userId,
        rewardId: milestoneReward.id,
        source: 'LEVEL_UP',
        sourceId: milestoneSourceId(pack.level, prestigeRank),
      })
    }
    if (cfg.refillEnergyOnLevelUp) {
      await this.#combatPointsTx.refillToMaxInTx(tx, userId, cfg.upgrades)
    }
  }

  async #executePullTx(
    tx: PrimaTransactionClient,
    userId: string,
    cfg: PullCfg,
  ): Promise<PullResult> {
    const { user, state } = await this.#loadUserAndInitialState(tx, userId, cfg)
    const isFreePull = Math.random() < (cfg.upgrades.freePullChance ?? 0) / 100
    if (!isFreePull && state.currentTokens < cfg.pullTokenCost) {
      throw Boom.paymentRequired(errorMessage('gacha.notEnoughTokens'))
    }

    // Load boosts in TX at step start (single-pull path)
    const boosts = await this.#loadBoostsInTx(tx, userId)

    const step = await this.#executeSinglePullStep(
      tx,
      userId,
      cfg,
      state,
      boosts,
    )

    // Persist boost decrements immediately after the single pull
    await this.#persistBoostDecrements(tx, boosts)

    const totalXp = Math.round(
      cfg.xpPerPull * (1 + (cfg.upgrades.pullXpBonus ?? 0) / 100),
    )
    const oldLevel = levelAfterXpGain(
      user.level,
      user.xp,
      cfg.xpCurve.base,
      cfg.xpCurve.slope,
      cfg.xpCurve.levelCap,
    )
    const newLevel = levelAfterXpGain(
      user.level,
      user.xp + totalXp,
      cfg.xpCurve.base,
      cfg.xpCurve.slope,
      cfg.xpCurve.levelCap,
    )
    const finalTokens =
      state.currentTokens - (isFreePull ? 0 : cfg.pullTokenCost)
    const gained = skillPointsGained(oldLevel, newLevel)
    await this.#writeFinalUserUpdate(
      tx,
      userId,
      finalTokens,
      step.dustEarned + state.overflowDustGained,
      totalXp,
      newLevel,
      step.nextPity,
      state.newLastTokenAt,
      gained > 0 ? gained : undefined,
    )
    const spentAmount = isFreePull ? 0 : cfg.pullTokenCost
    const [spentUnlocks, levelUnlocks] = await this.#trackSpendAndLevel(
      tx,
      userId,
      spentAmount,
      oldLevel,
      newLevel,
    )
    await this.#grantLevelUpRewards(tx, userId, cfg, oldLevel, newLevel)
    return {
      pull: step.pull,
      card: step.card,
      wasDuplicate: step.wasDuplicate,
      newFinish: step.newFinish,
      dustEarned: step.dustEarned,
      tokensRemaining: finalTokens,
      pityCurrent: step.nextPity,
      xpGained: totalXp,
      unlockedAchievements: [
        ...step.unlockedAchievements,
        ...spentUnlocks,
        ...levelUnlocks,
      ],
      wasFreePull: isFreePull,
      wasGoldenBall: step.wasGoldenBall,
      wasBoostGuarantee: step.wasBoostGuarantee,
      leveledUp:
        newLevel > oldLevel ? { from: oldLevel, to: newLevel } : undefined,
    }
  }

  async #executePullBatchTx(
    tx: PrimaTransactionClient,
    userId: string,
    cfg: PullCfg,
    count: number,
  ): Promise<PullBatchResult> {
    const { user, state } = await this.#loadUserAndInitialState(tx, userId, cfg)

    // Load boosts ONCE at batch start; track in memory across steps
    const boosts = await this.#loadBoostsInTx(tx, userId)

    // Pre-roll free-pull outcomes for all pulls BEFORE the token guard so that
    // users with freePullChance > 0 get identical parity to the single-pull path.
    const preRolledFree = Array.from(
      { length: count },
      () => Math.random() < (cfg.upgrades.freePullChance ?? 0) / 100,
    )
    const paidCount = preRolledFree.filter((f) => !f).length
    if (state.currentTokens < paidCount * cfg.pullTokenCost) {
      throw Boom.paymentRequired(errorMessage('gacha.notEnoughTokens'))
    }
    const levelAt = (xp: number) =>
      levelAfterXpGain(
        user.level,
        xp,
        cfg.xpCurve.base,
        cfg.xpCurve.slope,
        cfg.xpCurve.levelCap,
      )
    const oldLevel = levelAt(user.xp)
    const stepResults: StepOutcome[] = []
    const stepFreePulls: boolean[] = []
    let currentPity = state.currentPity
    let totalDust = 0
    let totalActualCost = 0
    const xpPerPullBonused = Math.round(
      cfg.xpPerPull * (1 + (cfg.upgrades.pullXpBonus ?? 0) / 100),
    )
    const totalXp = xpPerPullBonused * count
    const stepLeveledUp: Array<{ from: number; to: number } | undefined> = []
    let runningXp = user.xp
    for (let i = 0; i < count; i++) {
      const isFreePull = preRolledFree[i] ?? false
      stepFreePulls.push(isFreePull)
      totalActualCost += isFreePull ? 0 : cfg.pullTokenCost
      const step = await this.#executeSinglePullStep(
        tx,
        userId,
        cfg,
        {
          currentTokens: state.currentTokens - totalActualCost,
          currentPity,
        },
        boosts,
      )
      const levelBefore = levelAt(runningXp)
      runningXp += xpPerPullBonused
      const levelAfter = levelAt(runningXp)
      stepLeveledUp.push(
        levelAfter > levelBefore
          ? { from: levelBefore, to: levelAfter }
          : undefined,
      )
      stepResults.push(step)
      currentPity = step.nextPity
      totalDust += step.dustEarned
    }

    // Persist boost decrements ONCE at batch end (bulk decrement per boost)
    await this.#persistBoostDecrements(tx, boosts)

    const finalTokens = state.currentTokens - totalActualCost
    const newLevel = levelAt(user.xp + totalXp)
    const batchGained = skillPointsGained(oldLevel, newLevel)
    await this.#writeFinalUserUpdate(
      tx,
      userId,
      finalTokens,
      totalDust + state.overflowDustGained,
      totalXp,
      newLevel,
      currentPity,
      state.newLastTokenAt,
      batchGained > 0 ? batchGained : undefined,
    )
    const [spentUnlocks, levelUnlocks] = await this.#trackSpendAndLevel(
      tx,
      userId,
      totalActualCost,
      oldLevel,
      newLevel,
    )
    await this.#grantLevelUpRewards(tx, userId, cfg, oldLevel, newLevel)
    // Top-level = uniquement les succès NON liés à une carte (dépense de
    // jetons, montée de niveau). Les succès PULL_COMPLETED sont rattachés
    // à leur carte ci-dessous. Dédupliqués par clé par sécurité.
    const batchAchievements = [
      ...new Map(
        [...spentUnlocks, ...levelUnlocks].map((a) => [a.key, a]),
      ).values(),
    ]
    return {
      pulls: stepResults.map((s, idx) => ({
        pull: s.pull,
        card: s.card,
        wasDuplicate: s.wasDuplicate,
        newFinish: s.newFinish,
        dustEarned: s.dustEarned,
        pityCurrent: s.nextPity,
        wasFreePull: stepFreePulls[idx] ?? false,
        wasGoldenBall: s.wasGoldenBall,
        wasBoostGuarantee: s.wasBoostGuarantee,
        unlockedAchievements: s.unlockedAchievements,
        leveledUp: stepLeveledUp[idx],
      })),
      tokensRemaining: finalTokens,
      xpGained: totalXp,
      unlockedAchievements: batchAchievements,
      leveledUp: mergeLevelUps(stepLeveledUp),
    }
  }

  async #executeCapsuleBatchTx(
    tx: PrimaTransactionClient,
    userId: string,
    cfg: PullCfg,
    type: CapsuleType,
    count: number,
  ): Promise<CapsulePullResult> {
    // Contrôle précoce ; la garde qui fait foi est le décrément conditionnel
    // de `consumeInTx` en fin de transaction.
    const capsule = await this.#userCapsuleRepository.findInTx(tx, userId, type)
    const stock = capsule?.quantity ?? 0
    // Un tirage gratuit (skill freePullChance) ne consomme pas de capsule.
    const preRolledFree = Array.from(
      { length: count },
      () => Math.random() < (cfg.upgrades.freePullChance ?? 0) / 100,
    )
    const paidCount = preRolledFree.filter((f) => !f).length
    if (stock < paidCount) {
      throw Boom.paymentRequired(errorMessage('gacha.notEnoughCapsules'))
    }
    const { user, state } = await this.#loadUserAndInitialState(tx, userId, cfg)
    const normalPool = await this.#cardRepository.findActiveForPullInTx(
      tx,
      false,
    )
    const capsulePool = await this.#capsulePoolInTx(tx, type, normalPool)
    const levelAt = (xp: number) =>
      levelAfterXpGain(
        user.level,
        xp,
        cfg.xpCurve.base,
        cfg.xpCurve.slope,
        cfg.xpCurve.levelCap,
      )
    const xpPerPullBonused = Math.round(
      cfg.xpPerPull * (1 + (cfg.upgrades.pullXpBonus ?? 0) / 100),
    )
    const totalXp = xpPerPullBonused * count
    const oldLevel = levelAt(user.xp)
    let runningXp = user.xp
    const pityThreshold = capsulePityThreshold(type, cfg)
    let capsulePity = capsule?.pityCurrent ?? 0
    const pulls: PullBatchResult['pulls'] = []
    for (let i = 0; i < count; i++) {
      const { card, isGolden } = drawCapsule(
        cfg,
        normalPool,
        capsulePool,
        capsulePity,
        pityThreshold,
      )
      const { pull, wasDuplicate, newFinish, unlockedAchievements } =
        await this.#recordPullInTx(
          tx,
          userId,
          cfg,
          card,
          capsulePullSource(type),
        )
      capsulePity = card.rarity === 'LEGENDARY' ? 0 : capsulePity + 1
      const levelBefore = levelAt(runningXp)
      runningXp += xpPerPullBonused
      const levelAfter = levelAt(runningXp)
      pulls.push({
        pull,
        card,
        wasDuplicate,
        newFinish,
        dustEarned: 0,
        pityCurrent: capsulePity,
        wasFreePull: preRolledFree[i] ?? false,
        wasGoldenBall: isGolden,
        wasBoostGuarantee: false,
        unlockedAchievements,
        leveledUp:
          levelAfter > levelBefore
            ? { from: levelBefore, to: levelAfter }
            : undefined,
      })
    }

    await this.#userCapsuleRepository.consumeInTx(
      tx,
      userId,
      type,
      paidCount,
      capsulePity,
    )
    const newLevel = levelAt(user.xp + totalXp)
    const gained = skillPointsGained(oldLevel, newLevel)
    // Jetons : seule la régénération est réglée, aucun n'est dépensé.
    await this.#writeFinalUserUpdate(
      tx,
      userId,
      state.currentTokens,
      state.overflowDustGained,
      totalXp,
      newLevel,
      user.pityCurrent,
      state.newLastTokenAt,
      gained > 0 ? gained : undefined,
    )
    const [, levelUnlocks] = await this.#trackSpendAndLevel(
      tx,
      userId,
      0,
      oldLevel,
      newLevel,
    )
    await this.#grantLevelUpRewards(tx, userId, cfg, oldLevel, newLevel)
    return {
      pulls,
      tokensRemaining: state.currentTokens,
      xpGained: totalXp,
      unlockedAchievements: levelUnlocks,
      leveledUp: mergeLevelUps(pulls.map((p) => p.leveledUp)),
      capsulesRemaining: stock - paidCount,
      capsulePityCurrent: capsulePity,
    }
  }

  /** Cartes d'une capsule : LIGHT/DARK pour l'astrale (hors pool normal),
   *  sinon prises dans le pool normal. */
  async #capsulePoolInTx(
    tx: PrimaTransactionClient,
    type: CapsuleType,
    normalPool: CardWithSet[],
  ): Promise<CardWithSet[]> {
    const pool =
      type === 'ASTRAL'
        ? await this.#cardRepository.findActiveAstralInTx(tx)
        : capsulePoolOf(type, normalPool, new Date())
    if (pool.length === 0) {
      throw Boom.internal(errorMessage('gacha.noActiveCards'))
    }
    return pool
  }

  /** Config du tirage, lue AVANT la transaction (pas d'I/O async hors
   *  requêtes dans le tx sérialisable). */
  async #loadPullCfg(userId: string): Promise<PullCfg> {
    const [c, upgrades, teamEffects, wishedCardIds] = await Promise.all([
      this.#configService.getMany(
        'tokenRegenIntervalMinutes',
        'tokenMaxStock',
        'pityThreshold',
        'astral.pityThreshold',
        'comet.pityThreshold',
        'dustCommon',
        'dustUncommon',
        'dustRare',
        'dustEpic',
        'dustLegendary',
        'brilliantRateRare',
        'brilliantRateEpic',
        'brilliantRateLegendary',
        'holoRateRare',
        'holoRateEpic',
        'holoRateLegendary',
        'xpPerPull',
        'xp.gainMult',
        'gacha.pullTokenCost',
        'xp.base',
        'xp.slope',
        'xp.levelCap',
        'levelup.refillEnergy',
      ),
      this.#skillTreeRepository.getEffectsForUser(userId),
      this.#teamProgressionDomain.effectsForUser(userId),
      this.#wishedCardIds(userId),
    ])
    return {
      tokenRegenIntervalMinutes: c.tokenRegenIntervalMinutes,
      tokenMaxStock: c.tokenMaxStock,
      pityThreshold: c.pityThreshold,
      astralPityThreshold: c['astral.pityThreshold'],
      cometPityThreshold: c['comet.pityThreshold'],
      dustByRarity: {
        COMMON: c.dustCommon,
        UNCOMMON: c.dustUncommon,
        RARE: c.dustRare,
        EPIC: c.dustEpic,
        LEGENDARY: c.dustLegendary,
      },
      variantRates: {
        brilliantRateRare: c.brilliantRateRare,
        brilliantRateEpic: c.brilliantRateEpic,
        brilliantRateLegendary: c.brilliantRateLegendary,
        holoRateRare: c.holoRateRare,
        holoRateEpic: c.holoRateEpic,
        holoRateLegendary: c.holoRateLegendary,
      },
      xpPerPull: c.xpPerPull * c['xp.gainMult'],
      pullTokenCost: c['gacha.pullTokenCost'],
      xpCurve: {
        base: c['xp.base'],
        slope: c['xp.slope'],
        levelCap: c['xp.levelCap'],
      },
      upgrades,
      refillEnergyOnLevelUp: c['levelup.refillEnergy'] === 1,
      teamLootBonusPct: teamEffects.loot,
      wishedCardIds,
    }
  }

  /** Transaction sérialisable relancée sur conflit de sérialisation (P2034).
   *  La config est relue à chaque tentative. */
  #runSerializable<T>(
    userId: string,
    fn: (tx: PrimaTransactionClient, cfg: PullCfg) => Promise<T>,
  ): Promise<T> {
    const attempt = async (): Promise<T> => {
      const cfg = await this.#loadPullCfg(userId)
      return this.#postgresOrm.executeWithTransactionClient(
        (tx) => fn(tx, cfg),
        { isolationLevel: 'Serializable', maxWait: 5000, timeout: 10000 },
      )
    }
    const MAX_RETRIES = 3
    const run = async (retriesLeft: number): Promise<T> => {
      try {
        return await attempt()
      } catch (err: unknown) {
        if (retriesLeft > 0 && isPrismaSerializationError(err)) {
          return run(retriesLeft - 1)
        }
        throw err
      }
    }
    return run(MAX_RETRIES)
  }

  pull(userId: string): Promise<PullResult> {
    return this.#runSerializable(userId, (tx, cfg) =>
      this.#executePullTx(tx, userId, cfg),
    )
  }

  pullBatch(userId: string, count: number): Promise<PullBatchResult> {
    return this.#runSerializable(userId, (tx, cfg) =>
      this.#executePullBatchTx(tx, userId, cfg, count),
    )
  }

  /** Ouvre `count` capsules du type donné : aucun jeton dépensé, pitié propre
   *  à la capsule, boosts achetés ni appliqués ni consommés. */
  pullCapsule(
    userId: string,
    type: CapsuleType,
    count: number,
  ): Promise<CapsulePullResult> {
    return this.#runSerializable(userId, (tx, cfg) =>
      this.#executeCapsuleBatchTx(tx, userId, cfg, type, count),
    )
  }
}
