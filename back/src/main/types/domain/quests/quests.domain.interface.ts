import type { AchievementEvent } from '../../../domain/achievements/events.types'
import type { PrimaTransactionClient } from '../../infra/orm/client'

export interface QuestReward {
  tokens: number
  dust: number
  xp: number
  gold: number
}

/** Info allowing the front to claim a completed quest's reward directly. */
export interface QuestClaimInfo {
  /** Id of the pending UserReward to POST /rewards/:id/claim. */
  rewardId: string
  /** True once the reward has been claimed. */
  claimed: boolean
}

export interface QuestStateItem {
  key: string
  name: string
  description: string
  progress: number
  target: number
  completed: boolean
  reward: QuestReward | null
  /** Non-null once the quest is completed and carries a reward to claim. */
  claim: QuestClaimInfo | null
}

export interface QuestState {
  weekly: QuestStateItem[]
  /** True when all 3 weekly quests for the current period are completed AND the bonus reward has been granted. */
  weeklyBonusCompleted: boolean
  /** Non-null once the perfect-week bonus reward exists to claim. */
  weeklyBonusClaim: QuestClaimInfo | null
  oneshot: QuestStateItem[]
}

export interface IQuestsDomain {
  /**
   * Called inside an existing transaction after a business event (pull, combat, etc.).
   *
   * FAIL-SAFE: quest errors are caught and logged — they never propagate to the
   * caller's transaction, EXCEPT Prisma serialization errors (P2034) which are
   * re-thrown so the caller's retry loop can handle them.
   */
  trackInTx(
    tx: PrimaTransactionClient,
    userId: string,
    event: AchievementEvent,
  ): Promise<void>

  /**
   * Returns the current quest state for a user, lazy-initialising missing UserQuest
   * rows for the current week and oneshot quests.
   * Must NOT be called inside a transaction.
   */
  getStateForUser(userId: string): Promise<QuestState>

  /**
   * sourceIds des récompenses QUEST réclamables depuis la page des quêtes
   * pour ce joueur (quêtes de son tirage de la semaine courante, quêtes uniques, bonus hebdomadaire).
   * Une récompense QUEST hors de cette liste n'a plus aucune surface de réclamation.
   */
  claimableSourceIds(userId: string): Promise<string[]>

  /**
   * Crée en base les quêtes de `QUEST_DEFINITIONS` qui manquent, sans jamais
   * toucher à celles déjà présentes. Appelé au démarrage : c'est le seul
   * chemin par lequel une nouvelle quête atteint une base déjà peuplée, le
   * seed Prisma vidant toutes les tables avant d'écrire.
   */
  bootstrap(): Promise<void>
}
