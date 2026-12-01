import { describe, expect, it } from '@jest/globals'

import { DEFAULT_GRID_RULES as RULES } from '../../main/domain/combat/grid/grid-rules'
import type { StatusId } from '../../main/domain/combat/grid/spell'
import {
  activeIds,
  applyStatus,
  emptyBook,
  getStatus,
  isControlled,
  removeStatus,
  type StatusBook,
  statMultiplier,
} from '../../main/domain/combat/grid/statuses'

/** Pose `status` à l'instant `now` pour `durationMs`. */
const put = (
  book: StatusBook,
  status: StatusId,
  now: number,
  durationMs: number,
  pct = 0,
  sourceId = 'X',
) =>
  applyStatus(
    book,
    { status, pct, until: now + durationMs, sourceId },
    now,
    RULES,
  )

describe('statuts', () => {
  it('bonus et malus d’une même stat se multiplient, puis expirent', () => {
    const book = emptyBook()
    put(book, 'ATK_UP', 0, 2000, 30)
    put(book, 'ATK_DOWN', 0, 5000, 20)
    expect(statMultiplier(book, 'ATK', 1999)).toBeCloseTo(1.3 * 0.8)
    expect(statMultiplier(book, 'ATK', 2000)).toBeCloseTo(0.8)
    expect(statMultiplier(book, 'DEF', 0)).toBe(1)
  })

  it('un pourcentage plus fort remplace, un plus faible est ignoré', () => {
    const book = emptyBook()
    expect(put(book, 'ATK_UP', 0, 8000, 30)).toBe('APPLIED')
    expect(put(book, 'ATK_UP', 100, 1000, 50)).toBe('APPLIED')
    expect(getStatus(book, 'ATK_UP', 100)).toMatchObject({
      pct: 50,
      until: 1100,
    })
    expect(put(book, 'ATK_UP', 200, 9000, 30)).toBe('IGNORED')
    expect(getStatus(book, 'ATK_UP', 200)?.pct).toBe(50)
  })

  it('à force égale, la durée la plus longue est gardée', () => {
    const book = emptyBook()
    put(book, 'ATK_DOWN', 0, 8000, 30)
    expect(put(book, 'ATK_DOWN', 100, 500, 30)).toBe('IGNORED')
    expect(getStatus(book, 'ATK_DOWN', 100)?.until).toBe(8000)
    put(book, 'SILENCE', 0, 2000)
    expect(put(book, 'SILENCE', 100, 5000)).toBe('APPLIED')
    expect(getStatus(book, 'SILENCE', 100)?.until).toBe(5100)
  })

  it('la provocation garde le poseur de la pose retenue', () => {
    const book = emptyBook()
    put(book, 'TAUNT', 0, 5000, 0, 'X')
    put(book, 'TAUNT', 0, 2000, 0, 'Y')
    expect(getStatus(book, 'TAUNT', 0)?.sourceId).toBe('X')
    put(book, 'TAUNT', 0, 9000, 0, 'Y')
    expect(getStatus(book, 'TAUNT', 0)?.sourceId).toBe('Y')
  })

  it('un seul contrôle à la fois, puis une immunité', () => {
    const book = emptyBook()
    expect(put(book, 'STUN', 0, 2000)).toBe('APPLIED')
    expect(isControlled(book, 1999)).toBe(true)
    expect(isControlled(book, 2000)).toBe(false)
    expect(put(book, 'FREEZE', 1000, 2000)).toBe('CONTROL')
    expect(put(book, 'STUN', 1000, 9000)).toBe('CONTROL')
    expect(getStatus(book, 'STUN', 1000)?.until).toBe(2000)
    expect(put(book, 'STUN', 4999, 2000)).toBe('CONTROL')
    expect(put(book, 'FREEZE', 5000, 2000)).toBe('APPLIED')
  })

  it('l’immunité court depuis un retrait anticipé', () => {
    const book = emptyBook()
    put(book, 'FREEZE', 0, 5000)
    expect(removeStatus(book, 'FREEZE', 500)).toBe(true)
    expect(removeStatus(book, 'FREEZE', 500)).toBe(false)
    expect(isControlled(book, 500)).toBe(false)
    expect(put(book, 'STUN', 3499, 2000)).toBe('CONTROL')
    expect(put(book, 'STUN', 3500, 2000)).toBe('APPLIED')
  })

  it('l’immunité refuse les nouveaux malus seulement', () => {
    const book = emptyBook()
    put(book, 'DEF_DOWN', 0, 5000, 30)
    put(book, 'IMMUNITY', 0, 3000)
    expect(put(book, 'ATK_DOWN', 100, 5000, 30)).toBe('IMMUNITY')
    expect(put(book, 'STUN', 100, 2000)).toBe('IMMUNITY')
    expect(put(book, 'ATK_UP', 100, 5000, 30)).toBe('APPLIED')
    expect(getStatus(book, 'DEF_DOWN', 100)).toBeDefined()
    expect(put(book, 'ATK_DOWN', 3000, 5000, 30)).toBe('APPLIED')
  })

  it('range bouclier et dégâts sur la durée parmi les bonus et malus', () => {
    const book = emptyBook()
    put(book, 'MARK', 0, 5000, 20)
    put(book, 'ATK_UP', 0, 5000, 20)
    expect(activeIds(book, 'DEBUFF', 0)).toEqual(['MARK'])
    expect(activeIds(book, 'BUFF', 0)).toEqual(['ATK_UP'])
    book.shield = { amount: 100, until: 1000 }
    book.dots.push({ perTick: 10, until: 3000, nextAt: 1000, sourceId: 'X' })
    expect(activeIds(book, 'DEBUFF', 0)).toEqual(['MARK', 'DOT'])
    expect(activeIds(book, 'BUFF', 0)).toEqual(['ATK_UP', 'SHIELD'])
    expect(activeIds(book, 'BUFF', 1000)).toEqual(['ATK_UP'])
    expect(activeIds(book, 'BUFF', 5000)).toEqual([])
  })

  it('une régénération rafraîchie garde son horloge de ticks', () => {
    const book = emptyBook()
    put(book, 'REGEN', 0, 3000, 5)
    expect(getStatus(book, 'REGEN', 0)?.nextAt).toBe(1000)
    put(book, 'REGEN', 400, 9000, 5)
    expect(getStatus(book, 'REGEN', 400)).toMatchObject({
      nextAt: 1000,
      until: 9400,
    })
  })
})
