import Boom from '@hapi/boom'

import { errorMessage } from '../../../infra/i18n/error-messages'
import { getCurrentLocale } from '../../../infra/i18n/locale-context'
import type { CardArchetype } from '../../../types/domain/combat/archetype.types'
import type { CardVariant } from '../../../types/domain/gacha/gacha.types'
import type { PrimaTransactionClient } from '../../../types/infra/orm/client'
import { CARD_ROSTER } from '../../content/card-roster'
import { CARD_SPELLS } from '../../content/spells/catalog'
import type { Substat } from '../../equipment/equipment-progression'
import type { SetDefinition, SetKey } from '../../equipment/set-bonuses'
import type { CombatStatsBaseline } from '../combat-stats.domain'
import { resolveFormation } from './formation'
import { DEFAULT_GRID_RULES } from './grid-rules'
import type { GridUnit } from './grid-simulator'
import { toGridUnit } from './grid-unit-builder'
import type { Cell } from './hex'

/** Une carte possédée, telle que la base la rend pour un combat. */
export type PlayerCardRow = {
  id: string
  level: number
  palier: number
  finishes: readonly CardVariant[]
  displayedFinish: CardVariant
  card: {
    code: string | null
    name: string
    imageUrl: string | null
    rarity: string
  }
  equipment: {
    level: number
    substats: unknown
    baseBoost: number
    equipment: { bonuses: unknown; setKey: string }
  }[]
}

export type PlayerUnitsOptions = {
  /** Placement brut de l'équipe ; invalide ou absent : placement par défaut. */
  cells: unknown
  baseStats: CombatStatsBaseline
  setDefs: Record<SetKey, SetDefinition>
  publicUrl: (key: string) => string
}

/**
 * L'équipe du joueur sur la grille, côté A, dans l'ordre de ses cartes. Une
 * carte hors roster n'a ni stats de grille ni sort : l'équipe est refusée.
 */
export function toPlayerGridUnits(
  rows: readonly PlayerCardRow[],
  opts: PlayerUnitsOptions,
): GridUnit[] {
  const playable = rows.map((row) => {
    const code = row.card.code
    const roster = code ? CARD_ROSTER[code] : undefined
    const sheet = code ? CARD_SPELLS[code] : undefined
    if (!(code && roster && sheet)) {
      throw Boom.badRequest(
        errorMessage('combat.cardNotPlayable', { name: row.card.name }),
      )
    }
    return { row, code, archetype: roster.archetype, sheet }
  })
  const cells = resolveFormation(
    opts.cells,
    playable.map((p): CardArchetype => p.archetype),
  )
  const english = getCurrentLocale() === 'EN'
  return playable.map(({ row, code, sheet }, i) => ({
    ...toGridUnit(
      {
        id: `A${i}`,
        cell: cells[i] as Cell,
        code,
        level: row.level,
        palier: row.palier,
        finishes: row.finishes,
        pieces: row.equipment.map((ue) => ({
          bonuses: (ue.equipment.bonuses ?? {}) as Record<string, number>,
          level: ue.level,
          substats: (ue.substats ?? []) as Substat[],
          baseBoost: ue.baseBoost,
          setKey: ue.equipment.setKey,
        })),
        setDefs: opts.setDefs,
        baseStats: opts.baseStats,
        spell: sheet.spell,
        name: row.card.name,
        imageUrl: row.card.imageUrl ? opts.publicUrl(row.card.imageUrl) : null,
      },
      DEFAULT_GRID_RULES,
    ),
    variant: row.displayedFinish,
    spellName: english ? sheet.nameEn : sheet.nameFr,
  }))
}

/** Charge les cartes d'une équipe et les pose sur la grille. */
export async function buildPlayerGridUnits(
  tx: PrimaTransactionClient,
  opts: PlayerUnitsOptions & { userId: string; userCardIds: string[] },
): Promise<GridUnit[]> {
  const userCards = await tx.userCard.findMany({
    where: { id: { in: opts.userCardIds }, userId: opts.userId },
    include: { card: true, equipment: { include: { equipment: true } } },
  })
  const byId = new Map(userCards.map((uc) => [uc.id, uc]))
  const rows = opts.userCardIds.flatMap((id): PlayerCardRow[] => {
    const uc = byId.get(id)
    return uc
      ? [
          {
            ...uc,
            card: {
              code: uc.card.code,
              name: uc.card.name,
              imageUrl: uc.card.imageUrl,
              rarity: uc.card.rarity,
            },
          },
        ]
      : []
  })
  return toPlayerGridUnits(rows, opts)
}
