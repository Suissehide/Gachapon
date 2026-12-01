import type { Locale } from '../../../infra/i18n/locale'
import type { GridUnit } from '../../combat/grid/grid-simulator'
import {
  ENEMY_FAMILIES,
  GENERIC_ENEMY_NAME_EN,
  GENERIC_ENEMY_NAME_FR,
} from '../enemies.definitions'

/** Nom de la famille d'un monstre, lu sur son apparence "monsters/{famille}/{CODE}". */
function familyName(unit: GridUnit, locale: Locale): string | undefined {
  const family = ENEMY_FAMILIES[unit.imageUrl?.split('/')[1] ?? '']
  return locale === 'FR' ? family?.nameFr : family?.nameEn
}

/**
 * Les unités d'un combat de contenu, nommées dans la langue du joueur : un
 * boss et ses totems portent leur nom, un monstre celui de sa famille. À
 * appeler avant de résoudre les illustrations : le nom se lit sur l'apparence.
 */
export function nameEncounter(units: GridUnit[], locale: Locale): GridUnit[] {
  return units.map(({ nameEn, spellNameEn, ...unit }, i) => ({
    ...unit,
    ...(unit.spellName && {
      spellName: (locale === 'EN' ? spellNameEn : undefined) ?? unit.spellName,
    }),
    name:
      (locale === 'EN' ? nameEn : undefined) ??
      unit.name ??
      familyName(unit, locale) ??
      `${locale === 'FR' ? GENERIC_ENEMY_NAME_FR : GENERIC_ENEMY_NAME_EN} ${i + 1}`,
  }))
}
