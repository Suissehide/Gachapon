/**
 * Imprime le bestiaire en clair, pour relecture : chaque monstre (rôle, stats
 * à l'échelle 1, sort décrit) puis chaque boss avec son totem.
 *
 * npx tsx scripts/print-bestiary.ts [fr|en]
 */
import { toBossUnit } from '../src/main/domain/combat/grid/boss-unit'
import { toMonsterUnit } from '../src/main/domain/combat/grid/monster-unit'
import { ENEMY_FAMILIES } from '../src/main/domain/content/enemies.definitions'
import {
  type Boss,
  CAMPAIGN_BOSSES,
  RAID_BOSSES,
} from '../src/main/domain/content/monsters/bosses.definitions'
import { MONSTERS } from '../src/main/domain/content/monsters/monsters.definitions'
import { describeSpell } from '../src/main/domain/content/spells/describe-spell'

const locale = process.argv[2] === 'en' ? 'en' : 'fr'
const fr = locale === 'fr'
const cell = { q: 1, r: 0 }
const lines = (spell: Parameters<typeof describeSpell>[0]) =>
  describeSpell(spell, locale).map((line) => `      ${line}`)

for (const variant of MONSTERS) {
  const u = toMonsterUnit({ id: 'B0', cell, variant, scale: 1 })
  const family = ENEMY_FAMILIES[variant.family]
  console.log(
    `${fr ? family?.nameFr : family?.nameEn} ${variant.element} — ${variant.archetype}  (PV ${u.hp}, ATQ ${u.atk}, DEF ${u.def}, VIT ${u.spd}, portée ${u.range})`,
  )
  console.log(`    ${fr ? variant.nameFr : variant.nameEn}`)
  console.log(lines(variant.spell).join('\n'))
}

function printBoss(tag: string, boss: Boss) {
  const u = toBossUnit({ id: 'B0', cell, boss, element: 'FIRE', scale: 1 })
  console.log(
    `\n${tag} ${fr ? boss.nameFr : boss.nameEn}  (PV ${u.hp}, ATQ ${u.atk}, DEF ${u.def}, VIT ${u.spd}, portée ${u.range})`,
  )
  console.log(`    ${fr ? boss.spellNameFr : boss.spellNameEn}`)
  console.log(lines(boss.spell).join('\n'))
  if (boss.totem) {
    const t = boss.totem
    console.log(
      `    ${fr ? t.nameFr : t.nameEn} ×2  (${Math.round(t.hpShare * 100)} % des PV du boss, lance toutes les ${Math.round(100 / t.energyPerSec)} s)`,
    )
    console.log(lines(t.spell).slice(1).join('\n'))
  }
}
for (const [sprite, boss] of Object.entries(CAMPAIGN_BOSSES)) {
  printBoss(`Boss ${sprite} :`, boss)
}
for (const [element, boss] of Object.entries(RAID_BOSSES)) {
  printBoss(`Raid ${element} :`, boss)
}
