import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from '@jest/globals'

import { RAID_HP_PER_MEMBER } from '../../../main/domain/content/monsters/encounter-scales'
import { DEFAULTS } from '../../../main/infra/config/config.service'

// Jest tourne depuis `back/`. La DERNIÈRE migration qui met les PV de raid à
// l'échelle du contenu réglé ; celles d'avant gardent leurs chiffres d'époque.
const sql = readFileSync(
  resolve(
    process.cwd(),
    'prisma/migrations/20261202130000_raid_pv_nouvelle_echelle/migration.sql',
  ),
  'utf8',
)
/** Les chiffres que la migration précédente a écrits en base. */
const PREVIOUS = { hpPerMember: 4173384, damagePerPoint: 6875 }
const numbers = (sql.match(/\d{4,}/g) ?? []).map(Number)

describe('migration des PV de raid', () => {
  it('met les raids et la configuration à l’échelle du contenu réglé', () => {
    // Un nouveau réglage du contenu doit réécrire cette migration tant
    // qu'elle n'est pas livrée, ou en ajouter une : sinon les raids en cours
    // et la configuration partiraient sur des PV que le jeu ne joue plus.
    expect(numbers).toContain(RAID_HP_PER_MEMBER)
    expect(numbers).toContain(DEFAULTS['teamPoints.damagePerPoint'])
  })

  it('ne porte que les chiffres précédents et les chiffres courants', () => {
    expect([...new Set(numbers)].sort((a, b) => a - b)).toEqual(
      [
        PREVIOUS.hpPerMember,
        PREVIOUS.damagePerPoint,
        DEFAULTS['teamPoints.damagePerPoint'],
        RAID_HP_PER_MEMBER,
      ].sort((a, b) => a - b),
    )
  })
})
