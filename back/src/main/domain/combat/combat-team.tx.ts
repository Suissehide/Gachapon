import Boom from '@hapi/boom'

import { Prisma } from '../../../generated/client'
import { errorMessage } from '../../infra/i18n/error-messages'
import type { IocContainer } from '../../types/application/ioc'
import type { CardArchetype } from '../../types/domain/combat/archetype.types'
import type { PrimaTransactionClient } from '../../types/infra/orm/client'
import { CARD_ROSTER } from '../content/card-roster'
import type { Substat } from '../equipment/equipment-progression'
import {
  SET_BONUS_CONFIG_KEYS,
  type SetDefinition,
  type SetKey,
  setBonusesFromConfig,
} from '../equipment/set-bonuses'
import { retryOnSerialization } from '../shared/retry-serialization'
import type { CombatStatsBaseline } from './combat-stats.domain'
import {
  CAMPAIGN_TEAM_KEY,
  COMBAT_TEAM_KEYS,
  type CombatTeamKey,
} from './combat-team-keys'
import { computeEquippedCardStats } from './equipped-card-stats'
import { formationProblem, resolveFormation } from './grid/formation'
import { gridCardStats } from './grid/grid-card-power'
import type { Cell } from './grid/hex'
import { getPassive } from './passives'
import {
  type CombatTeamRow,
  pickTeam,
  type ResolvedTeamIds,
} from './resolve-combat-team'
import { ULTIMATES } from './ultimates'

const MAX_TEAM_SIZE = 5

export interface TeamUnit {
  userCardId: string
  /** Case de la carte sur le plateau : placement enregistré ou par défaut. */
  cell: Cell
  cardId: string
  cardName: string
  cardImageUrl: string | null
  element: string | null
  rarity: string
  /** Vernis affiché (choix du joueur) ; les stats suivent `finishes`. */
  variant: string
  level: number
  palier: number
  passiveKey: string | null
  passiveLabel: string | null
  archetype: CardArchetype
  ultimateLabel: string
  ultimateDescription: string
  stats: { hp: number; atk: number; def: number; spd: number }
}

export class CombatTeamTx {
  readonly #postgresOrm
  readonly #configService

  constructor({ postgresOrm, configService }: IocContainer) {
    this.#postgresOrm = postgresOrm
    this.#configService = configService
  }

  /**
   * Résout l'équipe d'un mode DANS une transaction en cours — même motif que
   * `combatPointsTx.debitInTx`. Les domaines de combat tournent déjà dans
   * leur propre transaction sérialisable ; en ouvrir une seconde ici casserait
   * leur atomicité.
   */
  async resolveIdsInTx(
    tx: PrimaTransactionClient,
    userId: string,
    key: CombatTeamKey,
  ): Promise<ResolvedTeamIds> {
    if (!COMBAT_TEAM_KEYS.includes(key)) {
      throw Boom.badRequest(errorMessage('combatTeam.unknownMode', { key }))
    }
    const rows = await tx.userCombatTeam.findMany({
      where: { userId, key: { in: [key, CAMPAIGN_TEAM_KEY] } },
      select: { key: true, userCardIds: true, cells: true },
    })
    const modeRow = rows.find((r) => r.key === key) ?? null
    const campaignRow = rows.find((r) => r.key === CAMPAIGN_TEAM_KEY) ?? null
    return pickTeam(key, modeRow, campaignRow)
  }

  async getResolved(
    userId: string,
    key: CombatTeamKey,
  ): Promise<{ team: TeamUnit[]; inherited: boolean }> {
    const { baseStats, setDefs } = await this.#loadTeamViewConfig()
    return this.#postgresOrm.executeWithTransactionClient(async (tx) => {
      const { userCardIds, cells, inherited } = await this.resolveIdsInTx(
        tx,
        userId,
        key,
      )
      const team = await this.#buildTeamView(
        tx,
        userId,
        userCardIds,
        cells,
        baseStats,
        setDefs,
      )
      return { team, inherited }
    })
  }

  /**
   * Tous les modes d'un coup — sert la vue d'ensemble du hub des tours. Une
   * seule lecture de toutes les lignes de l'utilisateur, `pickTeam` en
   * mémoire pour chaque clé, puis une vue par jeu d'identifiants DISTINCT :
   * les modes qui héritent tous de la campagne partagent le même tableau,
   * pas la peine de reconstruire plusieurs fois la même équipe.
   */
  async getAllResolved(
    userId: string,
  ): Promise<Record<CombatTeamKey, { team: TeamUnit[]; inherited: boolean }>> {
    const { baseStats, setDefs } = await this.#loadTeamViewConfig()
    return this.#postgresOrm.executeWithTransactionClient(async (tx) => {
      const rows = await tx.userCombatTeam.findMany({
        where: { userId },
        select: { key: true, userCardIds: true, cells: true },
      })
      const rowByKey = new Map<string, CombatTeamRow>(
        rows.map((r) => [
          r.key,
          { userCardIds: r.userCardIds, cells: r.cells },
        ]),
      )
      const campaignRow = rowByKey.get(CAMPAIGN_TEAM_KEY) ?? null

      const viewCache = new Map<string, Promise<TeamUnit[]>>()
      const viewFor = (ids: string[], cells: unknown): Promise<TeamUnit[]> => {
        const cacheKey = `${ids.join(',')}|${JSON.stringify(cells)}`
        let view = viewCache.get(cacheKey)
        if (!view) {
          view = this.#buildTeamView(tx, userId, ids, cells, baseStats, setDefs)
          viewCache.set(cacheKey, view)
        }
        return view
      }

      const entries: [
        CombatTeamKey,
        { team: TeamUnit[]; inherited: boolean },
      ][] = []
      for (const key of COMBAT_TEAM_KEYS) {
        const modeRow = rowByKey.get(key) ?? null
        const { userCardIds, cells, inherited } = pickTeam(
          key,
          modeRow,
          campaignRow,
        )
        entries.push([
          key,
          { team: await viewFor(userCardIds, cells), inherited },
        ])
      }
      return Object.fromEntries(entries) as Record<
        CombatTeamKey,
        { team: TeamUnit[]; inherited: boolean }
      >
    })
  }

  async setForKey(
    userId: string,
    key: CombatTeamKey,
    userCardIds: string[],
    cells?: Cell[],
  ): Promise<{ team: TeamUnit[]; inherited: boolean }> {
    if (!COMBAT_TEAM_KEYS.includes(key)) {
      throw Boom.badRequest(errorMessage('combatTeam.unknownMode', { key }))
    }
    if (userCardIds.length < 1 || userCardIds.length > MAX_TEAM_SIZE) {
      throw Boom.badRequest(
        errorMessage('combatTeam.sizeOutOfRange', {
          max: MAX_TEAM_SIZE,
          got: userCardIds.length,
        }),
      )
    }
    const unique = new Set(userCardIds)
    if (unique.size !== userCardIds.length) {
      throw Boom.badRequest(errorMessage('combatTeam.cardsMustBeDistinct'))
    }

    if (
      cells !== undefined &&
      formationProblem(cells, userCardIds.length) !== null
    ) {
      throw Boom.badRequest(errorMessage('combatTeam.invalidFormation'))
    }
    // Sans placement envoyé, l'ancien ne vaut plus : il était calé sur
    // d'autres cartes, ou sur un autre ordre.
    const savedCells = cells ?? Prisma.DbNull

    // Lue UNE fois, avant les tentatives de la transaction sérialisable — un
    // retry sur P2034 ne doit pas relire Redis/la config à chaque fois.
    const { baseStats, setDefs } = await this.#loadTeamViewConfig()

    return retryOnSerialization(() =>
      this.#postgresOrm.executeWithTransactionClient(
        async (tx) => {
          const owned = await tx.userCard.findMany({
            where: { id: { in: userCardIds }, userId },
            select: { id: true },
          })
          if (owned.length !== userCardIds.length) {
            throw Boom.badRequest(errorMessage('combatTeam.cardsNotOwned'))
          }

          await tx.userCombatTeam.upsert({
            where: { userId_key: { userId, key } },
            create: { userId, key, userCardIds, cells: savedCells },
            update: { userCardIds, cells: savedCells },
          })

          const team = await this.#buildTeamView(
            tx,
            userId,
            userCardIds,
            cells ?? null,
            baseStats,
            setDefs,
          )
          return { team, inherited: false }
        },
        { isolationLevel: 'Serializable' },
      ),
    )
  }

  /**
   * Supprime la ligne d'un mode : il se remet à hériter de la campagne. La
   * campagne elle-même est la racine du repli, elle ne peut hériter de
   * personne — la refuser ici évite un état où plus aucun mode n'a d'équipe.
   */
  async clearForKey(userId: string, key: CombatTeamKey): Promise<void> {
    if (!COMBAT_TEAM_KEYS.includes(key)) {
      throw Boom.badRequest(errorMessage('combatTeam.unknownMode', { key }))
    }
    if (key === CAMPAIGN_TEAM_KEY) {
      throw Boom.badRequest(errorMessage('combatTeam.campaignCannotInherit'))
    }
    await this.#postgresOrm.prisma.userCombatTeam.deleteMany({
      where: { userId, key },
    })
  }

  /**
   * Charge la config de combat AVANT toute transaction. `getMany` peut faire
   * un aller-retour Redis et, cache froid, une requête sur le client NON
   * transactionnel — l'appeler depuis l'intérieur d'un tx consommerait une
   * seconde connexion du pool pendant qu'on en tient déjà une. Même motif
   * que `campaign.domain.ts#attackStage`.
   */
  async #loadTeamViewConfig(): Promise<{
    baseStats: CombatStatsBaseline
    setDefs: Record<SetKey, SetDefinition>
  }> {
    const cfg = await this.#configService.getMany(
      'combat.baseCritRate',
      'combat.baseCritDmg',
      'combat.baseArmorPen',
      'combat.baseLifesteal',
      ...SET_BONUS_CONFIG_KEYS,
    )
    const baseStats: CombatStatsBaseline = {
      critRate: cfg['combat.baseCritRate'],
      critDmg: cfg['combat.baseCritDmg'],
      armorPen: cfg['combat.baseArmorPen'],
      lifesteal: cfg['combat.baseLifesteal'],
    }
    // Bonus de set — une seule reconstruction pour tout l'aperçu d'équipe.
    const setDefs = setBonusesFromConfig(cfg)
    return { baseStats, setDefs }
  }

  async #buildTeamView(
    tx: PrimaTransactionClient,
    userId: string,
    userCardIds: string[],
    cells: unknown,
    baseStats: CombatStatsBaseline,
    setDefs: Record<SetKey, SetDefinition>,
  ): Promise<TeamUnit[]> {
    if (userCardIds.length === 0) {
      return []
    }
    // Include equipped UserEquipment so the preview matches what the campaign
    // simulator actually sees (otherwise the UI underreports gear bonuses).
    const userCards = await tx.userCard.findMany({
      where: { id: { in: userCardIds }, userId },
      include: {
        card: true,
        equipment: { include: { equipment: true } },
      },
    })
    const byId = new Map(userCards.map((uc) => [uc.id, uc]))
    const present = userCardIds
      .map((id) => byId.get(id))
      .filter((uc): uc is NonNullable<typeof uc> => uc != null)
    // Le combat lit l'archétype du roster ; la ligne en base ne vaut que
    // pour une carte hors roster, qui ne combat pas.
    const archetypes = present.map(
      (uc) =>
        (uc.card.code ? CARD_ROSTER[uc.card.code]?.archetype : undefined) ??
        uc.card.archetype,
    )
    // Un placement qui ne colle plus aux cartes présentes retombe sur le défaut.
    const placed = resolveFormation(cells, archetypes)
    return present.map((uc, i) => {
      const worn = {
        level: uc.level,
        palier: uc.palier,
        finishes: uc.finishes,
        pieces: uc.equipment.map((ue) => ({
          bonuses: (ue.equipment.bonuses ?? {}) as Record<string, number>,
          level: ue.level,
          substats: (ue.substats ?? []) as unknown as Substat[],
          baseBoost: ue.baseBoost,
          setKey: ue.equipment.setKey,
        })),
        setDefs,
        baseStats,
      }
      // Les stats de l'unité qui entrera en combat ; hors roster, celles de
      // la ligne en base.
      const stats =
        gridCardStats({ ...worn, code: uc.card.code }) ??
        computeEquippedCardStats({
          ...worn,
          baseHp: uc.card.baseHp,
          baseAtk: uc.card.baseAtk,
          baseDef: uc.card.baseDef,
          baseSpd: uc.card.baseSpd,
        })
      const archetype = archetypes[i] as CardArchetype
      const passive = getPassive(uc.card.passiveKey)
      const ultimate = ULTIMATES[archetype]
      return {
        userCardId: uc.id,
        cell: placed[i] as Cell,
        cardId: uc.cardId,
        cardName: uc.card.name,
        cardImageUrl: uc.card.imageUrl,
        element: uc.card.element,
        rarity: uc.card.rarity,
        variant: uc.displayedFinish,
        level: uc.level,
        palier: uc.palier,
        passiveKey: uc.card.passiveKey,
        passiveLabel: passive?.label ?? null,
        archetype,
        ultimateLabel: ultimate.label,
        ultimateDescription: ultimate.describe(uc.palier),
        stats,
      }
    })
  }
}
