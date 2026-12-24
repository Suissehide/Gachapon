import { z } from 'zod/v4'

import { unlockedAchievementSchema } from './achievements.schemas'
import { returnChestSchema } from './return-bonus.schema'

export const registerBodySchema = z.object({
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/),
  email: z.email(),
  password: z.string().min(8).max(100),
})

export const loginBodySchema = z.object({
  email: z.email(),
  password: z.string(),
})

export const userResponseSchema = z.object({
  id: z.string(),
  username: z.string(),
  email: z.string().nullable(),
  pendingEmail: z.string().nullable(),
  role: z.string(),
  tokens: z.number(),
  dust: z.number(),
  gold: z.number(),
  avatar: z.string().nullable(),
  banner: z.string().nullable(),
  cardBack: z.string().nullable(),
  createdAt: z.date(),
  skillPoints: z.number().int().nonnegative(),
  prestigeRank: z.number().int().nonnegative(),
  machine: z.string().nullable(),
  pendingRewardsCount: z.number().int().nonnegative(),
  skillTreeResetNoticePending: z.boolean(),
  prestigeGiftNoticePending: z.boolean(),
  prestigeCorrectionNoticePending: z.boolean(),
  returnChest: returnChestSchema.nullable().default(null),
  unlockedAchievements: z.array(unlockedAchievementSchema).default([]),
})

// ── Routes with single query/body fields ──────────────────────────────────

export const verifyEmailBodySchema = z.object({ token: z.string().uuid() })

export const registerResponseSchema = z.object({
  message: z.string(),
  email: z.string(),
})

// ── OAuth ──────────────────────────────────────────────────────────────────

export const oauthAuthorizeQuerySchema = z.object({
  mode: z.enum(['login', 'register', 'link']).default('login'),
})

export const oauthCallbackQuerySchema = z.object({
  code: z.string(),
  state: z.string(),
})

export const discordOAuthCallbackQuerySchema = z.object({
  code: z.string().optional(),
  state: z.string().optional(),
  error: z.string().optional(),
})

export const forgotPasswordBodySchema = z.object({ email: z.email() })

export const resendVerificationBodySchema = z.object({ email: z.email() })

export const guestUpgradeBodySchema = z.object({
  email: z.email(),
  password: z.string().min(8).max(100),
})

export const guestUpgradeResponseSchema = z.object({
  pendingEmail: z.string(),
})

export const resetPasswordBodySchema = z.object({
  token: z.string().uuid(),
  newPassword: z.string().min(8).max(100),
})
