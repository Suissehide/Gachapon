import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from '@jest/globals'

import {
  MACHINES,
  machineByCode,
} from '../../main/domain/content/machines.definitions'
import { SHOP_ITEMS } from '../../main/domain/content/shop.definitions'
import {
  earnedMachines,
  isMachineOnSale,
  machineProgress,
} from '../../main/domain/machines/machine-rules'
import type {
  MachineFacts,
  MachineUnlock,
} from '../../main/types/domain/machines/machines.types'

const NOTHING: MachineFacts = { cards: 0, chaptersCleared: 0, prestigeRank: 0 }
const earned = (facts: Partial<MachineFacts>, owned: string[] = []) =>
  earnedMachines(MACHINES, new Set(owned), { ...NOTHING, ...facts })

// `npm run test:unit` tourne depuis back/, en ESM : pas de __dirname.
const BACK = process.cwd()

describe('catalogue des machines', () => {
  const codes = MACHINES.map((machine) => machine.code)

  it('correspond aux machines du front, base et « sans machine » à part', () => {
    const registry = readFileSync(
      join(BACK, '../front/src/components/machine/machineRegistry.ts'),
      'utf8',
    )
    const list = /MACHINE_IDS = \[([^\]]*)\]/.exec(registry)?.[1] ?? ''
    const ids = [...list.matchAll(/'([^']+)'/g)].map((match) => match[1])
    expect([...codes, 'gashapon', 'none'].sort()).toEqual(ids.sort())
  })

  it('a une image par machine', () => {
    const images = readdirSync(join(BACK, '../front/src/assets/data/machine'))
    for (const code of [...codes, 'gashapon']) {
      expect(images).toContain(`${code}.webp`)
    }
  })

  it('vend en boutique exactement les machines SHOP, seed et migration compris', () => {
    const sold = SHOP_ITEMS.flatMap((item) =>
      item.type === 'MACHINE' ? [item] : [],
    )
    expect(sold.map((item) => item.value.machineId).sort()).toEqual(
      MACHINES.filter((machine) => machine.unlock.kind === 'SHOP')
        .map((machine) => machine.code)
        .sort(),
    )
    const sql = readFileSync(
      join(
        BACK,
        'prisma/migrations/20261223224300_machines_boutique/migration.sql',
      ),
      'utf8',
    )
    for (const item of sold) {
      expect(sql).toContain(
        `('${item.nameFr}', '${item.nameEn}', '${item.descriptionFr}', '${item.descriptionEn}', ${item.cost}, '${item.currency}'::"ShopCurrency", '${item.value.machineId}')`,
      )
    }
  })
})

describe('déblocage des machines', () => {
  it('suit la progression, au palier exact', () => {
    expect(earned({})).toEqual([])
    expect(earned({ cards: 149, chaptersCleared: 9 })).toEqual([])
    expect(earned({ cards: 150 })).toEqual(['cat'])
    expect(earned({ chaptersCleared: 10 })).toEqual(['arcade'])
    expect(earned({ prestigeRank: 1 })).toEqual(['clockwork'])
  })

  it('ne redonne pas une machine possédée', () => {
    expect(earned({ cards: 300 }, ['cat'])).toEqual([])
  })

  it('plafonne l’avancée et n’en donne pas aux machines en vente', () => {
    const facts = { ...NOTHING, cards: 200 }
    expect(machineProgress({ kind: 'CARDS', count: 150 }, facts)).toEqual({
      current: 150,
      target: 150,
    })
    expect(machineProgress({ kind: 'SHOP' }, facts)).toBeNull()
  })
})

describe('vente des machines', () => {
  const onSale = (unlock: MachineUnlock | undefined, date: string) =>
    unlock && isMachineOnSale(unlock, new Date(date))

  it('ouvre Noël du 1er décembre au 6 janvier, bornes incluses', () => {
    const unlock = machineByCode('christmas')?.unlock
    expect(onSale(unlock, '2026-11-30T23:59:59Z')).toBe(false)
    expect(onSale(unlock, '2026-12-01T00:00:00Z')).toBe(true)
    expect(onSale(unlock, '2027-01-06T23:59:59Z')).toBe(true)
    expect(onSale(unlock, '2027-01-07T00:00:00Z')).toBe(false)
  })

  it('gère une saison qui tient dans l’année', () => {
    const unlock: MachineUnlock = {
      kind: 'SHOP',
      season: { from: '06-01', to: '08-31' },
    }
    expect(onSale(unlock, '2026-07-01T12:00:00Z')).toBe(true)
    expect(onSale(unlock, '2026-12-01T12:00:00Z')).toBe(false)
  })

  it('vend le reste toute l’année, jamais ce qui se mérite', () => {
    expect(onSale(machineByCode('station')?.unlock, '2026-06-01')).toBe(true)
    expect(onSale(machineByCode('cat')?.unlock, '2026-06-01')).toBe(false)
  })
})
