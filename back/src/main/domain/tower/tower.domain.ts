import Boom from '@hapi/boom'

import type { Prisma } from '../../../generated/client'
import type {
  CardRarity,
  EquipmentSet,
  EquipmentSlot,
} from '../../../generated/enums'
import { errorMessage } from '../../infra/i18n/error-messages'
import { getCurrentLocale } from '../../infra/i18n/locale-context'
import type { IocContainer } from '../../types/application/ioc'
import type { PrimaTransactionClient } from '../../types/infra/orm/client'
import type { ISkillTreeRepository } from '../../types/infra/orm/repositories/skill-tree.repository.interface'
import type { ITowerRepository } from '../../types/infra/orm/repositories/tower.repository.interface'
import type { UserRewardRepositoryInterface } from '../../types/infra/orm/repositories/user-reward.repository.interface'
import {
  applyCombatBonuses,
  withFirstClearBonus,
} from '../campaign/campaign.domain'
import { resolveEnemyImageUrl } from '../campaign/enemy-appearance'
import type { CombatStatsBaseline } from '../combat/combat-stats.domain'
import type { CombatTeamTx } from '../combat/combat-team.tx'
import { towerTeamKey } from '../combat/combat-team-keys'
import {
  boostRarityWeights,
  type FirstClearLoot,
  pickEquipmentForRarity,
  rarityShares,
  rollVictoryDrop,
  type SweepRunLot,
  VICTORY_DROP_CONFIG_KEYS,
  type VictoryDropPreview,
  victoryDropPreview,
} from '../combat/equipment-drop.domain'
import { battleRefund, freeRuns, withPct } from '../combat/free-battle'
import type { Board } from '../combat/grid/board'
import { seatUnits } from '../combat/grid/formation'
import { gridFlawless } from '../combat/grid/grid-clear-flags'
import { gridUnitPower } from '../combat/grid/grid-power'
import {
  type GridLogEntry,
  type GridUnit,
  simulateGridBattle,
} from '../combat/grid/grid-simulator'
import { buildPlayerGridUnits } from '../combat/grid/player-units'
import { effectiveSweepCost } from '../combat-points/combat-points.tx'
import {
  type BoardTheme,
  type BoardView,
  boardView,
  towerBoard,
  towerBoardId,
  towerTheme,
} from '../content/monsters/encounter-boards'
import { nameEncounter } from '../content/monsters/encounter-names'
import { encounterPower, towerEncounter } from '../content/monsters/encounters'
import { withSpellLines } from '../content/spells/describe-spell'
import {
  INITIAL_SUBSTATS_BY_RARITY,
  rollInitialSubstats,
  SUBSTAT_RANGE_CONFIG_KEYS,
  type SubstatRanges,
  substatRangesFromConfig,
} from '../equipment/equipment-progression'
import {
  SET_BONUS_CONFIG_KEYS,
  setBonusesFromConfig,
} from '../equipment/set-bonuses'
import {
  milestoneSourceId,
  milestonesCrossed,
  skillPointsGained,
} from '../shared/level-rewards'
import { retryOnSerialization } from '../shared/retry-serialization'
import { levelAfterXpGain } from '../shared/xp'
import { rollTowerDrop, rollTowerFirstClearDrop } from './tower-drop'
import {
  TOWER_ELEMENTS,
  TOWER_FLOOR_COUNT,
  type TowerElement,
  towerName,
} from './tower-slots'

type Rarity = 'COMMON' | 'UNCOMMON' | 'RARE' | 'EPIC' | 'LEGENDARY'

// lootTable JSON d'un TowerFloor (prisma/seed/tower.ts:towerFloorLoot).
// `equipmentDropChance`/`cardChance` existent dans le JSON seedé mais ne
// pilotent rien ici : en farm, le lot (pièce, poussière ou énergie) est tiré
// par `rollVictoryDrop`, et la tour ne drope jamais de carte.
// `firstClear.guaranteedEquipment` PILOTE en revanche le tirage du premier
// passage : c'est le plancher de rareté consommé par rollTowerFirstClearDrop
// — d'où la réutilisation du type FirstClearLoot de equipment-drop.domain.ts.
interface TowerFarmLoot {
  gold: number
  dust: number
  xp: number
  equipmentWeights: Record<string, number>
}
interface TowerLootTable {
  firstClear: FirstClearLoot
  farm: TowerFarmLoot
}

/**
 * Pièce obtenue dans une tour, telle que la reçoit le front. Une seule forme
 * pour le combat unique et le balayage : les deux la produisent par le même
 * chemin (#grantEquipmentDrop), donc elles ne peuvent plus diverger.
 */
export interface TowerEquipmentDrop {
  userEquipmentId: string
  equipmentId: string
  name: string
  rarity: Rarity
  slot: EquipmentSlot
  setKey: EquipmentSet
  level: number
  bonuses: Record<string, number>
  substats: { key: string; value: number }[]
  baseBoost: number
}

export interface TowerBattleRewards {
  gold: number
  dust: number
  xp: number
  xpBefore: number
  levelBefore: number
  isFirstClear: boolean
  /** Énergie gagnée quand le lot de la victoire est l'énergie, sinon 0. */
  energy: number
  /** `null` quand le lot du farm est la poussière ou l'énergie. */
  equipmentDrop: TowerEquipmentDrop | null
}

/** Résultat d'un balayage : les totaux, et les pièces tombées. */
export interface TowerSweepResult {
  runs: number
  totalGold: number
  totalDust: number
  totalXp: number
  totalEnergy: number
  dustDrops: number[]
  energyDrops: number[]
  // État du joueur AVANT que l'XP du balayage ne soit créditée — de quoi
  // laisser le front détecter la montée de niveau et jouer la célébration,
  // exactement comme `TowerBattleRewards` le permet au combat unique.
  xpBefore: number
  levelBefore: number
  equipmentDrops: TowerEquipmentDrop[]
  /** Un lot par passage, dans l'ordre. */
  runLots: SweepRunLot[]
  /** Énergie débitée pour l'ensemble du balayage. */
  energySpent: number
  /** Énergie rendue pour les passages non joués (arrêt sur défaites). */
  energyRefunded: number
}

export interface TowerFloorView {
  index: number
  label: string
  isBoss: boolean
  status: 'cleared' | 'current' | 'locked'
  recommendedPower: number
  /** Plateau du combat : voir `encounter-boards.ts`. */
  boardId: string
  /**
   * Butin annoncé avant le combat, comme la campagne le fait pour ses étapes.
   * Le premier passage et le farm n'ont ni les mêmes montants ni la même
   * promesse : le premier garantit une rareté plancher, le farm tire dans les
   * poids de l'étage — c'est là que se lit la progression, puisque la
   * difficulté, elle, est désormais linéaire.
   */
  rewardPreview: {
    gold: number
    dust: number
    xp: number
    /** Premier passage seulement : rareté minimale garantie. */
    guaranteedMinRarity: string | null
    /** Farm seulement : poids de rareté de l'étage, en points de pourcentage. */
    rarityWeights: Record<string, number>
    /** Farm seulement : le lot unique d'une victoire, `null` au premier passage. */
    farmDrop: VictoryDropPreview | null
  }
  enemies: {
    id: string
    imageUrl: string | null
    power: number
    element: string | null
  }[]
}

export interface TowerView {
  element: TowerElement
  name: string
  /** Le décor de ses combats, voir `encounter-boards.ts`. */
  theme: BoardTheme
  highestFloor: number
  floors: TowerFloorView[]
}

export interface TowerSummary {
  element: TowerElement
  name: string
  /** Le décor de ses combats, voir `encounter-boards.ts`. */
  theme: BoardTheme
  highestFloor: number
  totalFloors: number
}

/** Plafond de passages par balayage — même limite que la campagne. */
const SWEEP_MAX_RUNS = 10

const BASE_STAT_CONFIG_KEYS = [
  'combat.baseCritRate',
  'combat.baseCritDmg',
  'combat.baseArmorPen',
  'combat.baseLifesteal',
] as const

export class TowerDomain {
  readonly #postgresOrm
  readonly #combatPointsTx
  readonly #combatTeamTx: CombatTeamTx
  readonly #configService
  readonly #config
  readonly #achievementsDomain
  readonly #storageClient
  readonly #userRewardRepository: UserRewardRepositoryInterface
  readonly #skillTreeRepository: ISkillTreeRepository
  readonly #towerRepository: ITowerRepository

  constructor({
    postgresOrm,
    combatPointsTx,
    combatTeamTx,
    configService,
    config,
    achievementsDomain,
    storageClient,
    userRewardRepository,
    skillTreeRepository,
    towerRepository,
  }: IocContainer) {
    this.#postgresOrm = postgresOrm
    this.#combatPointsTx = combatPointsTx
    this.#combatTeamTx = combatTeamTx
    this.#configService = configService
    this.#config = config
    this.#achievementsDomain = achievementsDomain
    this.#storageClient = storageClient
    this.#userRewardRepository = userRewardRepository
    this.#skillTreeRepository = skillTreeRepository
    this.#towerRepository = towerRepository
  }

  /**
   * Les quatre tours, avec la progression du joueur sur chacune.
   */
  async listTowers(userId: string): Promise<TowerSummary[]> {
    const progressRows = await this.#towerRepository.getProgress(userId)
    const byElement = new Map(
      progressRows.map((p) => [p.element, p.highestFloor]),
    )
    return TOWER_ELEMENTS.map((element) => ({
      element,
      name: towerName(element),
      theme: towerTheme(element),
      highestFloor: byElement.get(element) ?? 0,
      totalFloors: TOWER_FLOOR_COUNT,
    }))
  }

  /**
   * Détail d'une tour : ses étages avec leur statut pour ce joueur.
   */
  async getTower(userId: string, element: TowerElement): Promise<TowerView> {
    const [floors, progressRows, effects, dropCfg] = await Promise.all([
      this.#towerRepository.listFloors(element),
      this.#towerRepository.getProgress(userId),
      this.#combatEffects(userId),
      this.#configService.getMany(...VICTORY_DROP_CONFIG_KEYS),
    ])
    const highestFloor =
      progressRows.find((p) => p.element === element)?.highestFloor ?? 0

    const floorViews: TowerFloorView[] = floors.map((f) => {
      let status: TowerFloorView['status']
      if (f.index <= highestFloor) {
        status = 'cleared'
      } else if (f.index === highestFloor + 1) {
        status = 'current'
      } else {
        status = 'locked'
      }
      const enemyTeam = towerEncounter(element, f.index)
      const loot = f.lootTable as unknown as TowerLootTable
      // Un étage déjà franchi se refarme : c'est le butin de farm qui compte.
      const isFirstClear = status !== 'cleared'
      const raw = isFirstClear ? loot.firstClear : loot.farm
      // Même bonus d'arbre que le combat et le balayage : l'aperçu annonce
      // ce qui sera crédité.
      const bonused = applyCombatBonuses(
        { gold: raw.gold, xp: raw.xp, equipmentDropChance: 1, cardChance: 0 },
        isFirstClear ? withFirstClearBonus(effects) : effects,
      )
      return {
        index: f.index,
        label: f.label,
        isBoss: false,
        status,
        recommendedPower: encounterPower(enemyTeam),
        boardId: towerBoardId(element, f.index),
        rewardPreview: {
          gold: isFirstClear
            ? bonused.gold
            : withPct(bonused.gold, effects.farmGoldPct),
          dust: isFirstClear
            ? raw.dust
            : withPct(raw.dust, effects.farmDustPct),
          xp: bonused.xp,
          guaranteedMinRarity: isFirstClear
            ? (loot.firstClear.guaranteedEquipment?.minRarity ?? null)
            : null,
          rarityWeights: isFirstClear
            ? {}
            : rarityShares(
                boostRarityWeights(
                  loot.farm.equipmentWeights,
                  effects.dropBonus,
                ),
              ),
          farmDrop: isFirstClear
            ? null
            : victoryDropPreview(loot.farm.dust, dropCfg, effects.farmDustPct),
        },
        enemies: enemyTeam.map((e) => ({
          id: e.id,
          imageUrl: this.#resolveEnemyImage(e.imageUrl),
          power: gridUnitPower(e),
          element: e.element ?? null,
        })),
      }
    })

    return {
      element,
      name: towerName(element),
      theme: towerTheme(element),
      highestFloor,
      floors: floorViews,
    }
  }

  /**
   * Ce que le joueur voit avant de lancer un étage : le plateau et les deux
   * équipes posées. Ne débite rien et ne joue rien.
   */
  async prepare(
    userId: string,
    element: TowerElement,
    floor: number,
  ): Promise<{ board: BoardView; teamA: GridUnit[]; teamB: GridUnit[] }> {
    const cfg = await this.#configService.getMany(
      ...BASE_STAT_CONFIG_KEYS,
      ...SET_BONUS_CONFIG_KEYS,
    )
    return this.#postgresOrm.executeWithTransactionClient(async (tx) => {
      const battle = await this.#battleInTx(tx, userId, element, floor, cfg)
      const locale = getCurrentLocale() === 'EN' ? 'en' : 'fr'
      return {
        board: boardView(battle.board, towerTheme(element)),
        teamA: withSpellLines(battle.teamA, locale),
        teamB: withSpellLines(battle.teamB, locale),
      }
    })
  }

  /** Les deux équipes d'un étage, assises sur son plateau. */
  /**
   * Effets de l'arbre, plus `xp.gainMult` (GlobalConfig) sous la clé
   * `combatXpMult` que lit `applyCombatBonuses` : aperçus et gains passent
   * par les mêmes effets, l'XP annoncée reste celle créditée.
   */
  async #combatEffects(userId: string) {
    const [effects, c] = await Promise.all([
      this.#skillTreeRepository.getEffectsForUser(userId),
      this.#configService.getMany('xp.gainMult'),
    ])
    return { ...effects, combatXpMult: c['xp.gainMult'] }
  }

  async #battleInTx(
    tx: PrimaTransactionClient,
    userId: string,
    element: TowerElement,
    floor: number,
    cfg: Record<
      | (typeof BASE_STAT_CONFIG_KEYS)[number]
      | (typeof SET_BONUS_CONFIG_KEYS)[number],
      number
    >,
  ): Promise<{ board: Board; teamA: GridUnit[]; teamB: GridUnit[] }> {
    if (
      !(Number.isInteger(floor) && floor >= 1 && floor <= TOWER_FLOOR_COUNT)
    ) {
      throw Boom.notFound(errorMessage('tower.floorNotFound'))
    }
    const teamUnits = await this.#buildPlayerTeam(tx, userId, element, {
      baseStats: {
        critRate: cfg['combat.baseCritRate'],
        critDmg: cfg['combat.baseCritDmg'],
        armorPen: cfg['combat.baseArmorPen'],
        lifesteal: cfg['combat.baseLifesteal'],
      },
      setDefs: setBonusesFromConfig(cfg),
    })
    const enemyUnits = nameEncounter(
      towerEncounter(element, floor),
      getCurrentLocale(),
    ).map((unit) => ({
      ...unit,
      imageUrl: this.#resolveEnemyImage(unit.imageUrl),
    }))
    const board = towerBoard(element, floor)
    return {
      board,
      teamA: seatUnits(teamUnits, board.deployA),
      teamB: seatUnits(enemyUnits, board.deployB),
    }
  }

  /**
   * Combat de tour : débite les points de combat, simule le combat, et en
   * cas de victoire crédite les gains + la pièce garantie, atomiquement.
   */
  fight(
    userId: string,
    element: TowerElement,
    floor: number,
  ): Promise<{
    won: boolean
    board: BoardView
    durationMs: number
    log: GridLogEntry[]
    rewards: TowerBattleRewards | null
    teamA: GridUnit[]
    teamB: GridUnit[]
  }> {
    return retryOnSerialization(async () => {
      // Lire la config ET les effets AVANT la transaction (évite les I/O
      // async dans un tx Serializable) — même motif que campaign.domain.
      const [battleCfg, effects, substatRanges] = await Promise.all([
        this.#configService.getMany(
          'combat.battleCost',
          ...BASE_STAT_CONFIG_KEYS,
          'xp.base',
          'xp.slope',
          'xp.levelCap',
          'levelup.refillEnergy',
          ...VICTORY_DROP_CONFIG_KEYS,
          ...SET_BONUS_CONFIG_KEYS,
        ),
        this.#combatEffects(userId),
        this.#getSubstatRanges(),
      ])

      return this.#postgresOrm.executeWithTransactionClient(
        async (tx) => {
          const towerFloor = await tx.towerFloor.findUnique({
            where: { element_index: { element, index: floor } },
          })
          if (!towerFloor) {
            throw Boom.notFound(errorMessage('tower.floorNotFound'))
          }

          // Débit des points de combat (coût GlobalConfig). Pas d'énergie
          // dédiée : la tour puise dans le même stock que la campagne.
          const battleCost = battleCfg['combat.battleCost']
          await this.#combatPointsTx.debitInTx(tx, userId, battleCost, effects)

          const progress = await tx.userTowerProgress.findUnique({
            where: { userId_element: { userId, element } },
          })
          const currentHighest = progress?.highestFloor ?? 0
          if (floor > currentHighest + 1) {
            throw Boom.badRequest(errorMessage('tower.floorLocked'))
          }

          const { board, teamA, teamB } = await this.#battleInTx(
            tx,
            userId,
            element,
            floor,
            battleCfg,
          )
          const teamUnits = teamA
          const enemyUnits = teamB
          const seed = `${userId}:tower:${element}:${floor}:${Date.now()}`
          // Règles par défaut du moteur : celles du réglage du contenu.
          const sim = simulateGridBattle({ board, teamA, teamB, seed })

          // Un combat fini au temps n'est pas une victoire.
          const won = sim.won === 'A'
          const rewards: TowerBattleRewards | null = won
            ? await this.#claimVictory(tx, {
                userId,
                element,
                floor,
                loot: towerFloor.lootTable as unknown as TowerLootTable,
                currentHighest,
                effects,
                substatRanges,
                battleCfg,
                log: sim.log,
                teamUnits,
              })
            : null

          // Endurant : un combat de farm (étage déjà franchi) peut être
          // remboursé, quelle que soit l'issue. Sinon Retraite rend une part
          // de l'énergie d'une défaite.
          const refund = battleRefund(
            battleCost,
            won,
            floor <= currentHighest &&
              freeRuns(1, effects.freeBattleChance, Math.random) === 1,
            effects.retreatEnergyPct,
          )
          await this.#combatPointsTx.creditInTx(tx, userId, refund, effects)

          await tx.battleResult.create({
            data: {
              userId,
              seed,
              won,
              log: sim.log as unknown as object,
            },
          })

          return {
            won,
            board: boardView(board, towerTheme(element)),
            durationMs: sim.durationMs,
            log: sim.log,
            rewards,
            teamA: teamUnits,
            teamB: enemyUnits,
          }
        },
        { isolationLevel: 'Serializable' },
      )
    })
  }

  /**
   * Balaye un étage DÉJÀ franchi, N fois, en une transaction.
   *
   * Le pendant tour de `campaign.domain#sweepStage`, à trois différences
   * près, toutes dictées par ce qu'est une tour :
   *  - le butin est toujours celui de FARM, jamais celui du premier passage
   *    (on ne balaye que ce qu'on a déjà battu) ;
   *  - la pièce est GARANTIE à chaque passage, pas tirée à la chance : N
   *    passages donnent N pièces, jamais moins ;
   *  - aucune carte ne tombe, la tour n'en droppe pas.
   *
   * Le prix est celui du balayage de campagne (`combat.sweepCost`, remise de
   * l'arbre comprise) : les deux modes puisent dans le même stock de points
   * de combat, ils paient le même tarif.
   */
  sweepFloor(
    userId: string,
    element: TowerElement,
    floor: number,
    runs: number,
  ): Promise<TowerSweepResult> {
    if (runs < 1 || runs > SWEEP_MAX_RUNS) {
      throw Boom.badRequest(
        errorMessage('tower.sweepRunsOutOfRange', { max: SWEEP_MAX_RUNS }),
      )
    }

    return retryOnSerialization(async () => {
      // Config et effets lus AVANT la transaction (pas d'I/O async dans un
      // tx Serializable) — même motif que `fight` et campaign.domain.
      const [sweepCfg, effects, substatRanges] = await Promise.all([
        this.#configService.getMany(
          'combat.sweepCost',
          'xp.sweepMult',
          'xp.base',
          'xp.slope',
          'xp.levelCap',
          'levelup.refillEnergy',
          ...VICTORY_DROP_CONFIG_KEYS,
        ),
        this.#combatEffects(userId),
        this.#getSubstatRanges(),
      ])

      return this.#postgresOrm.executeWithTransactionClient(
        async (tx) => {
          const towerFloor = await tx.towerFloor.findUnique({
            where: { element_index: { element, index: floor } },
          })
          if (!towerFloor) {
            throw Boom.notFound(errorMessage('tower.floorNotFound'))
          }

          // Éligibilité AVANT le débit : un étage qu'on n'a pas le droit de
          // balayer ne doit pas commencer par regarder le porte-monnaie, sinon
          // un joueur à sec reçoit « pas assez de points » là où le vrai
          // refus est « étage pas encore franchi ».
          const progress = await tx.userTowerProgress.findUnique({
            where: { userId_element: { userId, element } },
          })
          if (floor > (progress?.highestFloor ?? 0)) {
            throw Boom.forbidden(errorMessage('tower.floorNotClearedYet'))
          }

          const sweepCostPerRun = effectiveSweepCost(
            sweepCfg['combat.sweepCost'],
            effects.sweepCostReduction,
          )
          await this.#combatPointsTx.debitInTx(
            tx,
            userId,
            sweepCostPerRun * runs,
            effects,
          )

          const farm = (towerFloor.lootTable as unknown as TowerLootTable).farm
          // Bonus d'arbre sur or/xp — poussière exclue par design (parité
          // campagne). `dropBonus` relève la rareté des pièces
          // (`boostRarityWeights`) : les deux champs de chance sont passés en
          // valeurs neutres et ne sont pas relus.
          const bonused = applyCombatBonuses(
            {
              gold: farm.gold,
              xp: farm.xp,
              equipmentDropChance: 1,
              cardChance: 0,
            },
            effects,
          )

          const {
            totalDust,
            totalEnergy,
            dustDrops,
            energyDrops,
            equipmentDrops,
            runLots,
          } = await this.#rollSweepRuns(tx, userId, {
            element,
            farm,
            runs,
            rollDrop: (dust) =>
              rollVictoryDrop(dust, sweepCfg, Math.random, effects.farmDustPct),
            effects,
            substatRanges,
          })

          const totalGold = withPct(bonused.gold, effects.farmGoldPct) * runs
          // Un balayage rapporte moins d'XP qu'un combat joué (`xp.sweepMult`).
          const totalXp =
            Math.round(bonused.xp * sweepCfg['xp.sweepMult']) * runs
          const { xpBefore, levelBefore } = await this.#applyRewards(
            tx,
            userId,
            totalGold,
            totalDust,
            totalXp,
            sweepCfg['xp.base'],
            sweepCfg['xp.slope'],
            sweepCfg['xp.levelCap'],
            sweepCfg['levelup.refillEnergy'],
            effects,
          )
          // Endurant : chaque passage peut être remboursé.
          const energyRefunded =
            sweepCostPerRun *
            freeRuns(runs, effects.freeBattleChance, Math.random)
          await this.#combatPointsTx.creditInTx(
            tx,
            userId,
            totalEnergy + energyRefunded,
            effects,
          )

          return {
            runs,
            totalGold,
            totalDust,
            totalXp,
            totalEnergy,
            dustDrops: dustDrops.filter((amount) => amount > 0),
            energyDrops: energyDrops.filter((amount) => amount > 0),
            xpBefore,
            levelBefore,
            equipmentDrops,
            runLots,
            energySpent: sweepCostPerRun * runs,
            energyRefunded,
          }
        },
        { isolationLevel: 'Serializable' },
      )
    })
  }

  /**
   * Équipe du joueur pour la tour `element`, prête pour la simulation.
   * Refuse une équipe vide ou dont aucune carte n'appartient au joueur.
   */
  async #buildPlayerTeam(
    tx: PrimaTransactionClient,
    userId: string,
    element: TowerElement,
    opts: {
      baseStats: CombatStatsBaseline
      setDefs: ReturnType<typeof setBonusesFromConfig>
    },
  ): Promise<GridUnit[]> {
    const { userCardIds, cells } = await this.#combatTeamTx.resolveIdsInTx(
      tx,
      userId,
      towerTeamKey(element),
    )
    if (userCardIds.length === 0) {
      throw Boom.badRequest(errorMessage('combat.noTeamComposed'))
    }
    const teamUnits = await buildPlayerGridUnits(tx, {
      userId,
      userCardIds,
      cells,
      ...opts,
      publicUrl: (key) => this.#storageClient.publicUrl(key),
    })
    if (teamUnits.length === 0) {
      throw Boom.badRequest(errorMessage('combat.cardsNotOwnedByPlayer'))
    }
    return teamUnits
  }

  /**
   * Victoire de `fight` : butin (premier passage ou farm), pièce garantie,
   * quêtes, progression puis gains — dans cet ordre, dans la transaction
   * de l'appelant.
   */
  async #claimVictory(
    tx: PrimaTransactionClient,
    {
      userId,
      element,
      floor,
      loot,
      currentHighest,
      effects,
      substatRanges,
      battleCfg,
      log,
      teamUnits,
    }: {
      userId: string
      element: TowerElement
      floor: number
      loot: TowerLootTable
      currentHighest: number
      effects: Awaited<ReturnType<ISkillTreeRepository['getEffectsForUser']>>
      substatRanges: SubstatRanges
      battleCfg: Record<
        'xp.base' | 'xp.slope' | 'xp.levelCap' | 'levelup.refillEnergy',
        number
      > &
        Parameters<typeof rollVictoryDrop>[1]
      log: readonly GridLogEntry[]
      teamUnits: GridUnit[]
    },
  ): Promise<TowerBattleRewards> {
    const isFirstClear = floor > currentHighest
    const rawLoot = isFirstClear ? loot.firstClear : loot.farm
    // Bonus de skill tree sur or/xp — dust exclu par design (parité
    // campagne). dropBonus relève la rareté des pièces
    // (`boostRarityWeights`) : équipementDropChance/cardChance sont passés en
    // valeurs neutres, non réutilisées.
    const bonused = applyCombatBonuses(
      {
        gold: rawLoot.gold,
        xp: rawLoot.xp,
        equipmentDropChance: 1,
        cardChance: 0,
      },
      isFirstClear ? withFirstClearBonus(effects) : effects,
    )

    // Premier passage : pièce garantie. Farm : UN lot parmi pièce,
    // poussière et énergie (`rollVictoryDrop`).
    const farmDrop = isFirstClear
      ? null
      : rollVictoryDrop(
          loot.farm.dust,
          battleCfg,
          Math.random,
          effects.farmDustPct,
        )
    const dust = farmDrop ? farmDrop.dust : rawLoot.dust
    // Malus d'or de farm des nœuds à compromis, jamais au premier passage.
    const gold = isFirstClear
      ? bonused.gold
      : withPct(bonused.gold, effects.farmGoldPct)
    // Deux chemins de pièce, un seul contrat PRNG (set d'abord, rareté
    // ensuite — voir tower-drop.ts) :
    //  - premier passage : rollTowerFirstClearDrop, rareté avec
    //    PLANCHER (firstClear.guaranteedEquipment.minRarity, motif
    //    de la campagne) — ne JAMAIS utiliser farm.equipmentWeights
    //    ici, sinon le plancher ne se déclenche jamais.
    //  - farm (déjà nettoyé) : rollTowerDrop, rareté pondérée par
    //    farm.equipmentWeights, propre à l'étage.
    const drop = isFirstClear
      ? rollTowerFirstClearDrop({
          element,
          firstClear: loot.firstClear,
          prng: Math.random,
        })
      : rollTowerDrop({
          element,
          weights: boostRarityWeights(
            loot.farm.equipmentWeights,
            effects.dropBonus,
          ),
          prng: Math.random,
        })
    // Un (slot, set, rareté) porte désormais PLUSIEURS pièces, une
    // par stat principale possible de l'emplacement — d'où un
    // findMany suivi d'un tirage pondéré là où un findUnique
    // suffisait. Le `dropWeight` du seed est déjà divisé par la
    // taille du pool, donc la probabilité du triplet est inchangée :
    // seule la stat principale est tirée au sort ici.
    const equipmentDrop =
      !farmDrop || farmDrop.equipment
        ? await this.#grantEquipmentDrop(tx, userId, drop, substatRanges)
        : null

    // Alimente les quêtes (STAGE_CLEARED, filtrées sur le seul
    // `kind` — quest-matching.ts) sans faire progresser les succès
    // de campagne (G2, relecture finale) : `source: 'TOWER'` fait
    // renvoyer 0 à stageClearedDelta pour STAGES_CLEARED_COUNT et
    // BOSS_DEFEATS_COUNT, cf. counter-dispatcher.ts.
    // `flawless` et `understaffed` sont tous deux calculables ici.
    // Ce qui n'a pas d'équivalent tour, c'est seulement l'EXEMPTION
    // de gridClearFlags (`chapter === 1 && index <= 2`), qui épargne
    // le joueur des tout premiers étages de campagne avant qu'il ait
    // trois cartes. Une tour n'est jamais dans ce cas, donc la mesure
    // s'applique telle quelle.
    await this.#achievementsDomain.track(tx, userId, {
      kind: 'STAGE_CLEARED',
      source: 'TOWER',
      isBoss: false,
      viaSweep: false,
      flawless: gridFlawless(
        log,
        teamUnits.map((u) => u.id),
      ),
      understaffed: teamUnits.length < 5,
    })

    // Progression : n'avance qu'en cas de victoire, jamais en arrière.
    const newHighest = Math.max(currentHighest, floor)
    if (newHighest !== currentHighest) {
      await tx.userTowerProgress.upsert({
        where: { userId_element: { userId, element } },
        create: { userId, element, highestFloor: newHighest },
        update: { highestFloor: newHighest },
      })
    }

    const { xpBefore, levelBefore } = await this.#applyRewards(
      tx,
      userId,
      gold,
      dust,
      bonused.xp,
      battleCfg['xp.base'],
      battleCfg['xp.slope'],
      battleCfg['xp.levelCap'],
      battleCfg['levelup.refillEnergy'],
      effects,
    )
    // Après le plein éventuel de la montée de niveau, par-dessus le plafond.
    const energy = farmDrop?.energy ?? 0
    await this.#combatPointsTx.creditInTx(tx, userId, energy, effects)

    return {
      gold,
      dust,
      xp: bonused.xp,
      xpBefore,
      levelBefore,
      isFirstClear,
      energy,
      equipmentDrop,
    }
  }

  /**
   * Matérialise une pièce tirée : choisit la variante (stat principale),
   * la crée chez le joueur, alimente les succès, et renvoie la charge utile
   * que le front affiche. Chemin unique du combat unique ET du balayage.
   */
  /**
   * Joue les passages d'un balayage : un lot par passage (poussière, énergie
   * ou pièce garantie), dans l'ordre, et le suivi de quête de chacun.
   */
  async #rollSweepRuns(
    tx: PrimaTransactionClient,
    userId: string,
    opts: {
      element: TowerElement
      farm: TowerLootTable['farm']
      runs: number
      rollDrop: (baseDust: number) => ReturnType<typeof rollVictoryDrop>
      effects: Awaited<ReturnType<ISkillTreeRepository['getEffectsForUser']>>
      substatRanges: SubstatRanges
    },
  ): Promise<{
    totalDust: number
    totalEnergy: number
    dustDrops: number[]
    energyDrops: number[]
    equipmentDrops: TowerEquipmentDrop[]
    runLots: SweepRunLot[]
  }> {
    const { element, farm, runs, rollDrop, effects, substatRanges } = opts
    const equipmentDrops: TowerEquipmentDrop[] = []
    let totalDust = 0
    let totalEnergy = 0
    const dustDrops: number[] = []
    const energyDrops: number[] = []
    const runLots: SweepRunLot[] = []
    for (let i = 0; i < runs; i++) {
      const farmDrop = rollDrop(farm.dust)
      totalDust += farmDrop.dust
      totalEnergy += farmDrop.energy
      dustDrops.push(farmDrop.dust)
      energyDrops.push(farmDrop.energy)
      runLots.push({
        outcome: 'WIN',
        dust: farmDrop.dust,
        energy: farmDrop.energy,
        equipmentIndex: farmDrop.equipment ? equipmentDrops.length : null,
        cardIndex: null,
      })
      if (farmDrop.equipment) {
        equipmentDrops.push(
          await this.#grantEquipmentDrop(
            tx,
            userId,
            rollTowerDrop({
              element,
              weights: boostRarityWeights(
                farm.equipmentWeights,
                effects.dropBonus,
              ),
              prng: Math.random,
            }),
            substatRanges,
          ),
        )
      }
      // Un passage balayé reste un étage franchi pour les quêtes, sans
      // toucher aux compteurs de campagne (`source: 'TOWER'`). Pas de
      // simulation ici, donc ni sans-faute ni sous-effectif à déduire.
      await this.#achievementsDomain.track(tx, userId, {
        kind: 'STAGE_CLEARED',
        source: 'TOWER',
        isBoss: false,
        viaSweep: true,
        flawless: false,
        understaffed: false,
      })
    }
    return {
      totalDust,
      totalEnergy,
      dustDrops,
      energyDrops,
      equipmentDrops,
      runLots,
    }
  }

  async #grantEquipmentDrop(
    tx: PrimaTransactionClient,
    userId: string,
    drop: { slot: string; setKey: EquipmentSet; rarity: string },
    substatRanges: SubstatRanges,
  ): Promise<TowerEquipmentDrop> {
    // Un (slot, set, rareté) porte PLUSIEURS pièces, une par stat principale
    // possible de l'emplacement — d'où un findMany suivi d'un tirage pondéré
    // là où un findUnique suffisait. Le `dropWeight` du seed est déjà divisé
    // par la taille du pool, donc la probabilité du triplet est inchangée :
    // seule la stat principale est tirée au sort ici.
    const variants = await tx.equipment.findMany({
      where: {
        slot: drop.slot as EquipmentSlot,
        setKey: drop.setKey,
        rarity: drop.rarity as CardRarity,
      },
    })
    const equipment = pickEquipmentForRarity(
      variants,
      drop.rarity as CardRarity,
      Math.random,
    )
    if (!equipment) {
      // Ne doit jamais arriver : la contrainte d'unicité et le catalogue
      // généré couvrent toutes les combinaisons (slot, setKey, rarity). Si ça
      // arrive, le catalogue est incomplet — on le signale plutôt que de
      // l'avaler silencieusement.
      throw new Error(
        `Pièce de tour introuvable pour ${drop.slot}/${drop.setKey}/${drop.rarity} — catalogue incomplet`,
      )
    }
    const ue = await tx.userEquipment.create({
      data: {
        userId,
        equipmentId: equipment.id,
        substats: rollInitialSubstats(
          INITIAL_SUBSTATS_BY_RARITY[
            drop.rarity as keyof typeof INITIAL_SUBSTATS_BY_RARITY
          ],
          substatRanges,
          Math.random,
        ) as unknown as Prisma.InputJsonValue,
      },
    })

    await this.#achievementsDomain.track(tx, userId, {
      kind: 'EQUIPMENT_OBTAINED',
      equipmentId: equipment.id,
      rarity: equipment.rarity,
    })

    return {
      userEquipmentId: ue.id,
      equipmentId: equipment.id,
      name: equipment.name,
      rarity: drop.rarity as Rarity,
      slot: equipment.slot,
      setKey: equipment.setKey,
      level: ue.level,
      bonuses: (equipment.bonuses ?? {}) as Record<string, number>,
      substats: (ue.substats ?? []) as { key: string; value: number }[],
      baseBoost: ue.baseBoost,
    }
  }

  async #getSubstatRanges(): Promise<SubstatRanges> {
    const c = await this.#configService.getMany(...SUBSTAT_RANGE_CONFIG_KEYS)
    return substatRangesFromConfig(c)
  }

  /**
   * Applique gold/dust/xp, recalcule le niveau, octroie les points de skill
   * et les récompenses de palier franchi. Même motif que
   * campaign.domain#applyRewards (partie XP/niveau), sans le tirage
   * carte/équipement puisque la tour gère sa propre pièce garantie.
   */
  async #applyRewards(
    tx: PrimaTransactionClient,
    userId: string,
    gold: number,
    dust: number,
    xp: number,
    xpBase: number,
    xpSlope: number,
    xpLevelCap: number,
    refillEnergy: number,
    effects: Awaited<ReturnType<ISkillTreeRepository['getEffectsForUser']>>,
  ): Promise<{ xpBefore: number; levelBefore: number }> {
    const userBefore = await tx.user.findUnique({
      where: { id: userId },
      select: { xp: true, level: true, prestigeRank: true },
    })
    const oldLevel = userBefore?.level ?? 1
    const newXp = (userBefore?.xp ?? 0) + xp
    const newLevel = levelAfterXpGain(
      oldLevel,
      newXp,
      xpBase,
      xpSlope,
      xpLevelCap,
    )
    const gained = skillPointsGained(oldLevel, newLevel)
    await tx.user.update({
      where: { id: userId },
      data: {
        gold: { increment: gold },
        dust: { increment: dust },
        dustGenerated: { increment: dust },
        xp: newXp,
        level: newLevel,
        ...(gained > 0 ? { skillPoints: { increment: gained } } : {}),
      },
    })
    if (newLevel > oldLevel) {
      await this.#achievementsDomain.track(tx, userId, {
        kind: 'LEVEL_UP',
        newLevel,
      })
      for (const pack of milestonesCrossed(
        oldLevel,
        newLevel,
        effects.milestoneBonus,
      )) {
        const milestoneReward = await tx.reward.create({
          data: { tokens: pack.tokens, dust: pack.dust, xp: 0 },
        })
        await this.#userRewardRepository.upsertInTx(tx, {
          userId,
          rewardId: milestoneReward.id,
          source: 'LEVEL_UP',
          sourceId: milestoneSourceId(
            pack.level,
            userBefore?.prestigeRank ?? 0,
          ),
        })
      }
      if (refillEnergy === 1) {
        await this.#combatPointsTx.refillToMaxInTx(tx, userId, effects)
      }
    }
    return { xpBefore: userBefore?.xp ?? 0, levelBefore: oldLevel }
  }

  #resolveEnemyImage(appearance: string | null | undefined): string | null {
    return resolveEnemyImageUrl(
      appearance,
      (key) => this.#storageClient.publicUrl(key),
      this.#config.isDevelopment ? 'staging/' : '',
    )
  }
}
