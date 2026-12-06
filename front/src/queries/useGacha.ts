import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { GachaApi } from '../api/gacha.api.ts'
import { TOAST_SEVERITY } from '../constants/ui.constant.ts'
import { useDataFetching } from '../hooks/useDataFetching.ts'
import { useToast } from '../hooks/useToast.ts'
import i18n from '../i18n/index.ts'
import { useAchievementUnlockStore } from '../stores/achievementUnlock.store.ts'
import { useAuthStore } from '../stores/auth.store.ts'
import { useLevelUpStore } from '../stores/levelUp.store.ts'
import { computeLevel } from '../utils/level.ts'
import { levelUpReward } from '../utils/levelRewards.ts'
import { DEFAULT_ECONOMY, useEconomyConfig } from './useEconomyConfig.ts'

export type {
  Capsule,
  CapsulePullResult,
  CapsuleType,
  CometCapsule,
  DropRate,
  PullBatchEntry,
  PullBatchResult,
  PullHistory,
  PullResult,
  TokenBalance,
} from '../api/gacha.api.ts'

import type { CapsuleType, PullBatchResult } from '../api/gacha.api.ts'

export const useTokenBalance = () => {
  const query = useQuery({
    queryKey: ['tokens', 'balance'],
    queryFn: () => GachaApi.getTokenBalance(),
    refetchInterval: 60_000,
  })

  useDataFetching({
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
  })

  return query
}

export const usePull = () => {
  const qc = useQueryClient()
  const { toast } = useToast()
  const setUser = useAuthStore((s) => s.setUser)
  const user = useAuthStore((s) => s.user)
  const username = useAuthStore((s) => s.user?.username ?? '')
  const triggerLevelUp = useLevelUpStore((s) => s.triggerLevelUp)
  const enqueueAchievementUnlock = useAchievementUnlockStore((s) => s.enqueue)
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()
  return useMutation({
    mutationFn: () => GachaApi.pull(),
    onSuccess: (result) => {
      // Level-up detection
      const cached = qc.getQueryData<{ xp?: number }>(['profile', username])
      const oldXp = cached?.xp ?? 0
      const oldLevel = computeLevel(oldXp, economy.xp)
      const newLevel = computeLevel(oldXp + result.xpGained, economy.xp)
      if (newLevel > oldLevel) {
        triggerLevelUp(newLevel, levelUpReward(oldLevel, newLevel, economy.xp))
      }

      if (user) {
        setUser({
          ...user,
          tokens: result.tokensRemaining,
          dust: user.dust + result.dustEarned,
        })
      }
      qc.invalidateQueries({ queryKey: ['tokens', 'balance'] })
      qc.invalidateQueries({ queryKey: ['collection'] })
      qc.invalidateQueries({ queryKey: ['profile'] })
      // Belt-and-braces: the WebSocket pushes 'feed:pull' to the recent-pulls
      // panel (RecentsPanel) for instant updates, but if the socket is
      // reconnecting or the event is dropped we still want the rare pull to
      // land in the panel — invalidate the query so it refetches from the server.
      qc.invalidateQueries({ queryKey: ['pulls', 'recent'] })
      // Keep active-boost pullsRemaining in sync on the shop page.
      qc.invalidateQueries({ queryKey: ['shop'] })
      qc.invalidateQueries({ queryKey: ['quests'] })
      // Progress bars advance on every pull, not only on unlock — refresh.
      qc.invalidateQueries({ queryKey: ['achievements'] })
      // A pull can mint a new pending reward (achievement unlock or level
      // milestone pack) — refresh the topbar badge count from /auth/me.
      if (result.unlockedAchievements?.length || newLevel > oldLevel) {
        void useAuthStore.getState().fetchMe()
      }
      if (result.unlockedAchievements?.length) {
        enqueueAchievementUnlock(result.unlockedAchievements)
      }
    },
    onError: (error) => {
      toast({
        title: i18n.t('gacha:toasts.pullErrorTitle'),
        message: error.message,
        severity: TOAST_SEVERITY.ERROR,
      })
    },
  })
}

// Synchronise le cache après un tirage. Les célébrations (montée de niveau +
// succès) ne sont PAS déclenchées ici : la page de tirage (play.tsx) les joue
// au bon moment, succès au flip de la carte concernée, niveau une fois toutes
// les cartes révélées, pour ne rien spoiler.
function usePullSync() {
  const qc = useQueryClient()
  const setUser = useAuthStore((s) => s.setUser)
  const user = useAuthStore((s) => s.user)
  const username = useAuthStore((s) => s.user?.username ?? '')
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()
  return (result: PullBatchResult) => {
    const cached = qc.getQueryData<{ xp?: number }>(['profile', username])
    const oldXp = cached?.xp ?? 0
    const oldLevel = computeLevel(oldXp, economy.xp)
    const newLevel = computeLevel(oldXp + result.xpGained, economy.xp)
    if (user) {
      setUser({
        ...user,
        tokens: result.tokensRemaining,
        dust: user.dust + result.pulls.reduce((s, p) => s + p.dustEarned, 0),
      })
    }
    qc.invalidateQueries({ queryKey: ['tokens', 'balance'] })
    qc.invalidateQueries({ queryKey: ['collection'] })
    qc.invalidateQueries({ queryKey: ['profile'] })
    qc.invalidateQueries({ queryKey: ['pulls', 'recent'] })
    // Keep active-boost pullsRemaining in sync on the shop page.
    qc.invalidateQueries({ queryKey: ['shop'] })
    qc.invalidateQueries({ queryKey: ['quests'] })
    // Progress bars advance on every pull, not only on unlock — refresh.
    qc.invalidateQueries({ queryKey: ['achievements'] })
    qc.invalidateQueries({ queryKey: ['capsules'] })
    const hasUnlocks =
      !!result.unlockedAchievements?.length ||
      result.pulls.some((p) => p.unlockedAchievements?.length)
    // A pull can mint a new pending reward (achievement unlock or level
    // milestone pack) — refresh the topbar badge count from /auth/me.
    if (hasUnlocks || newLevel > oldLevel) {
      void useAuthStore.getState().fetchMe()
    }
  }
}

function usePullErrorToast() {
  const { toast } = useToast()
  return (error: Error) => {
    toast({
      title: i18n.t('gacha:toasts.pullErrorTitle'),
      message: error.message,
      severity: TOAST_SEVERITY.ERROR,
    })
  }
}

export const usePullBatch = () => {
  const onSuccess = usePullSync()
  const onError = usePullErrorToast()
  return useMutation({
    mutationFn: (count: number) => GachaApi.pullBatch(count),
    onSuccess,
    onError,
  })
}

export const useCapsules = () => {
  const query = useQuery({
    queryKey: ['capsules'],
    queryFn: () => GachaApi.getCapsules(),
  })

  useDataFetching({
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
  })

  return query
}

export const useCometCapsule = () => {
  const query = useQuery({
    queryKey: ['capsules', 'comet'],
    queryFn: () => GachaApi.getCometCapsule(),
  })

  useDataFetching({
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
  })

  return query
}

export const usePullCapsule = () => {
  const onSuccess = usePullSync()
  const onError = usePullErrorToast()
  return useMutation({
    mutationFn: ({ type, count }: { type: CapsuleType; count: number }) =>
      GachaApi.pullCapsule(type, count),
    onSuccess,
    onError,
  })
}

export const BULK_PULL_CHUNK = 10

export type BulkPullResult = PullBatchResult & {
  capsulesRemaining?: number
  // Un lot a échoué en route : le résultat ne porte que les lots versés.
  interrupted: boolean
}

// Tirage en masse : enchaîne des lots de 10 (le maximum d'un appel) et ne
// synchronise le cache qu'une fois à la fin, pour ne pas relancer toutes les
// requêtes de la page à chaque lot. Un lot qui échoue arrête la boucle sans
// perdre les lots déjà versés.
export const usePullBulk = () => {
  const onSync = usePullSync()
  const onError = usePullErrorToast()
  return useMutation({
    mutationFn: async ({
      type,
      total,
      onProgress,
    }: {
      type?: CapsuleType
      total: number
      /** Appelé après chaque lot versé, avec la part déjà tirée (0..1). */
      onProgress?: (progress: number) => void
    }): Promise<BulkPullResult> => {
      const merged: BulkPullResult = {
        pulls: [],
        tokensRemaining: 0,
        xpGained: 0,
        unlockedAchievements: [],
        interrupted: false,
      }
      while (merged.pulls.length < total) {
        const count = Math.min(BULK_PULL_CHUNK, total - merged.pulls.length)
        try {
          let r: PullBatchResult
          if (type) {
            const c = await GachaApi.pullCapsule(type, count)
            merged.capsulesRemaining = c.capsulesRemaining
            r = c
          } else {
            r = await GachaApi.pullBatch(count)
          }
          merged.pulls.push(...r.pulls)
          merged.tokensRemaining = r.tokensRemaining
          merged.xpGained += r.xpGained
          merged.unlockedAchievements?.push(...(r.unlockedAchievements ?? []))
          onProgress?.(merged.pulls.length / total)
        } catch (error) {
          if (merged.pulls.length === 0) {
            throw error
          }
          onError(error as Error)
          merged.interrupted = true
          break
        }
      }
      return merged
    },
    onSuccess: onSync,
    onError,
  })
}

export const usePullHistory = (page = 1) => {
  const query = useQuery({
    queryKey: ['pulls', 'history', page],
    queryFn: () => GachaApi.getPullHistory(page),
  })

  useDataFetching({
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
  })

  return query
}

export const useDropRates = () => {
  return useQuery({
    queryKey: ['pulls', 'rates'],
    queryFn: () => GachaApi.getDropRates(),
    staleTime: 10 * 60_000,
  })
}
