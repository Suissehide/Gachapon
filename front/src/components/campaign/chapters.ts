import type {
  Campaign,
  CampaignChapter,
  CampaignStage,
} from '../../api/campaign.api.ts'
import i18n from '../../i18n/index.ts'

const CHAPTER_HUES = [
  95, 140, 16, 200, 285, 8, 205, 220, 80, 38, 30, 210, 255, 45, 300, 265, 340,
  330, 270, 42, 18, 190, 130, 34, 235,
]

/** Nom et teinte d'un chapitre ; au-delà de la liste, une teinte stable. */
export function chapterMeta(n: number): { title: string; hue: number } {
  const key = `combat:campaign.chapterTitles.${n}`
  // `i18n.t(key) === key` est un garde-fou inatteignable : une clé manquante
  // revient SANS le préfixe de namespace, jamais telle qu'écrite ici.
  // `i18n.exists()` comprend le préfixe et teste la vraie présence.
  const title = i18n.exists(key)
    ? i18n.t(key)
    : i18n.t('combat:campaign.chapterFallback', { n })
  return { title, hue: CHAPTER_HUES[n - 1] ?? (n * 47) % 360 }
}

/** Dégradé de la pastille d'un chapitre. */
export const chapterGradient = (hue: number) =>
  `linear-gradient(135deg, hsl(${hue} 72% 50%), hsl(${hue + 22} 68% 42%))`

/** Le prochain niveau jouable, ou rien quand tout est battu. */
export const nextStage = (data: Campaign): CampaignStage | undefined =>
  data.chapters.flatMap((c) => c.stages).find((s) => s.status === 'current')

/**
 * Le chapitre du prochain niveau jouable. Pas `highestChapter`, qui n'avance
 * qu'une fois ce niveau battu ; il ne sert que lorsque tout est fini.
 */
export const frontierChapter = (data: Campaign): number =>
  nextStage(data)?.chapter ?? data.highestChapter

export const isChapterLocked = (chapter: CampaignChapter) =>
  chapter.stages.every((s) => s.status === 'locked')

export const clearedCount = (chapter: CampaignChapter) =>
  chapter.stages.filter((s) => s.status === 'cleared').length
