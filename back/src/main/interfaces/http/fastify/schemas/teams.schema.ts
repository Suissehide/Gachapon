import { z } from 'zod/v4'

import { errorMessage } from '../../../../infra/i18n/error-messages'
import { towerElementSchema } from './tower.schema'

export const teamIdParamSchema = z.object({ id: z.string().uuid() })

export const teamUserIdParamSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
})

export const teamTokenParamSchema = z.object({ token: z.string().uuid() })

export const teamInvitationIdParamSchema = z.object({ id: z.string().uuid() })

export const teamCreateBodySchema = z.object({
  name: z.string().min(2).max(50),
  description: z.string().max(200).optional(),
})

export const teamInviteBodySchema = z
  .object({
    username: z.string().optional(),
    email: z.string().email().optional(),
  })
  .refine((b) => b.username || b.email, {
    // `error` (pas `message`) : une fonction, résolue à chaque validation —
    // donc dans la locale DE LA REQUÊTE, pas figée à l'import du module.
    // Même clé que le garde-fou identique de `team.domain.ts:266`
    // (`inviteMember`) — même validation, deux endroits.
    error: () => errorMessage('team.provideEmailOrUsername'),
  })

/**
 * `motto` et `hue` sont les deux colonnes de la migration d'identité
 * d'équipe. Sans elles ici, elles restaient à jamais nulles : rien d'autre
 * ne les écrit, et la devise sous le nom de l'équipe ne pouvait donc jamais
 * s'afficher.
 *
 * Les deux acceptent `null` explicitement, et c'est utile : effacer la
 * devise, et rendre la teinte au hachage du nom (`hueFromName`), qui reste
 * le repli quand la colonne est nulle. `undefined` (clé absente) ne touche
 * pas la colonne — c'est la sémantique de Prisma, conservée telle quelle.
 *
 * Bornes de la spec : 160 caractères pour la devise, 0-359 pour la teinte
 * (un tour de roue chromatique, servi tel quel à `hsl()`).
 */
export const teamUpdateBodySchema = z.object({
  name: z.string().min(2).max(50),
  description: z.string().max(200).optional(),
  motto: z.string().max(160).nullish(),
  hue: z.number().int().min(0).max(359).nullish(),
  recruiting: z.boolean().optional(),
})

export const teamTransferBodySchema = z.object({
  newOwnerId: z.string().uuid(),
})

/**
 * `OWNER` est volontairement absent de l'énumération : la propriété ne se
 * donne que par `/teams/:id/transfer`, qui déplace `team.ownerId` en même
 * temps que les deux lignes de membre. L'accepter ici produirait une équipe
 * à deux chefs. Un corps qui la demande est donc un 400, pas un 403.
 */
export const teamMemberRoleUpdateBodySchema = z.object({
  role: z.enum(['ADMIN', 'MEMBER']),
})

export const teamRankingQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

// Les quatre bonus d'équipe. Le repository sous-jacent accepte n'importe
// quelle string — c'est CET enum qui empêche un rang « fantôme » de se créer
// à la frontière HTTP à partir d'une clé mal orthographiée.
export const teamPerkKeySchema = z.enum(['loot', 'raid', 'xp', 'forge'])

export const teamPerkSpendBodySchema = z.object({
  key: teamPerkKeySchema,
})

const teamPerkStateSchema = z.object({
  key: teamPerkKeySchema,
  rank: z.number().int(),
  effect: z.number(),
  unlockLevel: z.number().int(),
  unlocked: z.boolean(),
  // Le front dessine `rang/maxRank` et dimensionne ses pastilles dessus :
  // c'est une valeur de config, il n'a pas le droit de la coder en dur. Elle
  // est PAR bonus — `raid` plafonne à 2, les trois autres à 5.
  maxRank: z.number().int(),
})

export const teamPerksResponseSchema = z.object({
  teamId: z.string(),
  level: z.number().int(),
  xp: z.number().int(),
  xpToNext: z.number().int(),
  perkPoints: z.number().int(),
  perks: z.array(teamPerkStateSchema),
})

// ── Schémas de RÉPONSE ──────────────────────────────────────────────────
//
// `fastify-type-provider-zod` retire SILENCIEUSEMENT toute clé absente du
// schéma déclaré : un champ oublié ici disparaît de la réponse sans erreur
// ni avertissement. D'où deux règles pour ce fichier — tout champ servi est
// listé, et les tests affirment sur `res.json()`, jamais sur la valeur de
// retour du domaine, qui elle ne passe pas par ce filtre.

export const teamMemberRoleSchema = z.enum(['OWNER', 'ADMIN', 'MEMBER'])

/**
 * Les 8 libellés (4 par langue) produits par `roleLabel` — jamais une chaîne
 * libre, voir `TeamRoleLabel` (`team-progression-rules.ts`).
 */
const teamMemberRoleLabelSchema = z.enum([
  'Chef',
  'Officier',
  'Membre',
  'Recrue',
  'Leader',
  'Officer',
  'Member',
  'Recruit',
])

const teamUserMiniSchema = z.object({
  id: z.string(),
  username: z.string(),
  avatar: z.string().nullable(),
  prestigeRank: z.number().int(),
})

const teamMemberSchema = z.object({
  id: z.string(),
  userId: z.string(),
  role: teamMemberRoleSchema,
  joinedAt: z.date(),
  // Absent seulement si la jointure utilisateur n'a rien ramené (compte
  // supprimé entre deux lectures) — jamais en fonctionnement normal.
  user: teamUserMiniSchema.optional(),
})

/**
 * La forme « brute » d'une équipe : création, modification.
 *
 * `hue` y est NULLABLE, contrairement à la fiche (`teamDetailResponseSchema`)
 * qui la résout toujours : c'est la ligne telle qu'elle est en base, et
 * c'est ce que doit voir celui qui vient de l'écrire — sans quoi remettre la
 * teinte au hachage du nom lui répondrait par une valeur qu'il n'a pas
 * choisie.
 */
export const teamResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  avatar: z.string().nullable(),
  ownerId: z.string(),
  createdAt: z.date(),
  motto: z.string().nullable(),
  hue: z.number().int().nullable(),
  members: z.array(teamMemberSchema),
})

const teamRaidBadgeSchema = z.object({
  bossName: z.string(),
  pct: z.number().int(),
})

export const teamListResponseSchema = z.object({
  teams: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      slug: z.string(),
      description: z.string().nullable(),
      avatar: z.string().nullable(),
      ownerId: z.string(),
      createdAt: z.date(),
      level: z.number().int(),
      // Jamais nulle : la vue la résout depuis le nom quand la colonne l'est.
      hue: z.number().int(),
      memberCount: z.number().int(),
      maxMembers: z.number().int(),
      // Le rôle DU LECTEUR : la carte de la liste l'affiche, et `ownerId`
      // seul ne distingue pas un officier d'un simple membre.
      myRole: teamMemberRoleSchema,
      myRoleLabel: teamMemberRoleLabelSchema,
      raid: teamRaidBadgeSchema.nullable(),
      recruiting: z.boolean(),
    }),
  ),
})

export const teamDetailResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  avatar: z.string().nullable(),
  ownerId: z.string(),
  createdAt: z.date(),
  members: z.array(teamMemberSchema),
  memberCount: z.number().int(),
  maxMembers: z.number().int(),
  level: z.number().int(),
  xp: z.number().int(),
  xpNext: z.number().int(),
  motto: z.string().nullable(),
  hue: z.number().int(),
  perkPoints: z.number().int(),
  perks: z.array(teamPerkStateSchema),
  weekPts: z.number().int(),
  rankGlobal: z.number().int().nullable(),
  raidsWon: z.number().int(),
  recruiting: z.boolean(),
})

export const teamMembersResponseSchema = z.object({
  weekKey: z.string(),
  attacksPerDay: z.number().int(),
  members: z.array(
    z.object({
      rank: z.number().int(),
      id: z.string(),
      userId: z.string(),
      user: teamUserMiniSchema,
      role: teamMemberRoleSchema,
      roleLabel: teamMemberRoleLabelSchema,
      joinedAt: z.date(),
      level: z.number().int(),
      weekPoints: z.number().int(),
      raidDamage: z.number().int(),
      raidAttacksLeft: z.number().int(),
      // Dernière CONNEXION, pas dernière activité.
      lastSeenAt: z.date().nullable(),
      isMe: z.boolean(),
    }),
  ),
})

export const teamRaidHistoryResponseSchema = z.object({
  raids: z.array(
    z.object({
      weekKey: z.string(),
      endsAt: z.string(),
      bossName: z.string(),
      // Le front branche dessus (icône, couleur) : l'énumération est pinnée
      // à la frontière plutôt que laissée en chaîne libre.
      bossElement: towerElementSchema,
      maxHp: z.number().int(),
      level: z.number().int(),
      damage: z.number().int(),
      pct: z.number().int(),
      killedAt: z.string().nullable(),
    }),
  ),
})

/** Fiche publique : agrégats d'équipe seulement, jamais le roster. */
export const teamPublicResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  motto: z.string().nullable(),
  hue: z.number().int(),
  createdAt: z.date(),
  level: z.number().int(),
  memberCount: z.number().int(),
  maxMembers: z.number().int(),
  activeThisWeek: z.number().int(),
  rankGlobal: z.number().int().nullable(),
  raidsWon: z.number().int(),
  recruiting: z.boolean(),
  isMember: z.boolean(),
  hasPendingRequest: z.boolean(),
})
