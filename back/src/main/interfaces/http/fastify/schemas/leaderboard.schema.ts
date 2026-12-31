import { z } from 'zod/v4'

import { CardRarity, CardVariant } from '../../../../../generated/client'
import { TOWER_ELEMENTS } from '../../../../domain/tower/tower-slots'
import { LEADERBOARD_SORTS } from '../../../../types/domain/leaderboard/leaderboard.domain.interface'

// Miroir des types de `types/domain/leaderboard/leaderboard.domain.interface.ts`.

const leaderboardUserSchema = z.object({
  id: z.string(),
  username: z.string(),
  level: z.number().int(),
  avatar: z.string().nullable(),
  prestigeRank: z.number().int(),
})

const prestigeTiersSchema = z.array(
  z.object({ prestigeRank: z.number().int(), count: z.number().int() }),
)

const collectorEntrySchema = z.object({
  rank: z.number().int(),
  user: leaderboardUserSchema,
  cardPercentage: z.number(),
  variantPercentage: z.number(),
  pulls: z.number().int(),
  pullsThisPrestige: z.number().int(),
  legendaries: z.number().int(),
})

const teamEntrySchema = z.object({
  rank: z.number().int(),
  team: z.object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
    memberCount: z.number().int(),
  }),
  cardPercentage: z.number(),
  variantPercentage: z.number(),
  pullsTotal: z.number().int(),
})

const combatEntrySchema = z.object({
  rank: z.number().int(),
  user: leaderboardUserSchema,
  palier: z.number().int(),
  stage: z.string().nullable(),
  maxPalier: z.number().int(),
  towers: z.array(
    z.object({
      element: z.enum(TOWER_ELEMENTS),
      highestFloor: z.number().int(),
      totalFloors: z.number().int(),
    }),
  ),
  combatPower: z.number(),
  teamCards: z.array(
    z.object({
      userCardId: z.string(),
      name: z.string(),
      imageUrl: z.string().nullable(),
      rarity: z.enum(CardRarity),
      variant: z.enum(CardVariant),
      level: z.number().int(),
    }),
  ),
})

export const collectorsLeaderboardResponseSchema = z.object({
  entries: z.array(collectorEntrySchema),
  currentUserEntry: collectorEntrySchema.nullable(),
  totalCount: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  prestigeTiers: prestigeTiersSchema,
})

export const teamsLeaderboardResponseSchema = z.object({
  entries: z.array(teamEntrySchema),
  currentUserEntry: teamEntrySchema.nullable(),
  totalCount: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  currentUserTeamId: z.string().nullable().optional(),
})

export const combatLeaderboardResponseSchema = z.object({
  entries: z.array(combatEntrySchema),
  currentUserEntry: combatEntrySchema.nullable(),
  totalCount: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  prestigeTiers: prestigeTiersSchema,
})

const prestigeEntrySchema = z.object({
  rank: z.number().int(),
  user: leaderboardUserSchema,
  prestigeRank: z.number().int(),
})

export const prestigeLeaderboardResponseSchema = z.object({
  entries: z.array(prestigeEntrySchema),
  currentUserEntry: prestigeEntrySchema.nullable(),
  totalCount: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
})

export const leaderboardQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
})

/**
 * Collectionneurs et Combats : la page, l'ordre du classement, et un filtre
 * facultatif sur un rang de prestige (0 = sans prestige).
 */
export const sortableLeaderboardQuerySchema = leaderboardQuerySchema.extend({
  sort: z.enum(LEADERBOARD_SORTS).default('progress'),
  prestige: z.coerce.number().int().min(0).max(10_000).optional(),
})
