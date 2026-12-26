import { create } from 'zustand'

import type { UnlockedAchievement } from '../constants/achievements.constant.ts'
import { api } from '../lib/api.js'
import { queryClient } from '../lib/queryClient.ts'
import { useAchievementUnlockStore } from './achievementUnlock.store.ts'

/** Coffre « Bon retour » en attente : `days` réels, `cappedDays` pour le « ×n ». */
export type ReturnChest = {
  days: number
  cappedDays: number
  tokens: number
  energy: number
}

export type AuthUser = {
  id: string
  username: string
  email: string | null
  pendingEmail: string | null
  role: 'USER' | 'SUPER_ADMIN' | 'GUEST'
  tokens: number
  dust: number
  gold: number
  avatar: string | null
  banner: string | null
  /** Dos de carte choisi ; `null` : le dos de base. */
  cardBack: string | null
  skillPoints: number
  prestigeRank: number
  /** Machine de tirage choisie ; `null` : celle de base. */
  machine: string | null
  pendingRewardsCount: number
  skillTreeResetNoticePending: boolean
  prestigeGiftNoticePending: boolean
  prestigeCorrectionNoticePending: boolean
  returnChest: ReturnChest | null
}

type MeResponse = AuthUser & {
  unlockedAchievements?: UnlockedAchievement[]
}

export type AuthState = {
  user: AuthUser | null
  isLoading: boolean
  isAuthenticated: boolean
  fetchMe: () => Promise<void>
  logout: () => Promise<void>
  setUser: (user: AuthUser) => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  isAuthenticated: false,

  fetchMe: async () => {
    set({ isLoading: true })
    try {
      const response = await api.get<MeResponse>('/auth/me')
      const { unlockedAchievements, ...user } = response
      set({ user, isAuthenticated: true, isLoading: false })
      if (unlockedAchievements?.length) {
        useAchievementUnlockStore.getState().enqueue(unlockedAchievements)
      }
    } catch {
      set({ user: null, isAuthenticated: false, isLoading: false })
    }
  },

  logout: async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      /* ignore */
    }
    // Wipe every cached query so the next account never sees the previous
    // user's collection / shop / combat / etc. data on first paint.
    queryClient.clear()
    set({ user: null, isAuthenticated: false })
  },

  setUser: (user) => set({ user, isAuthenticated: true, isLoading: false }),
}))

export const selectIsGuest = (s: AuthState) => s.user?.role === 'GUEST'

/** Vrai pour un compte invité (joue sans email, pas de fonctions sociales). */
export const useIsGuest = () => useAuthStore(selectIsGuest)
