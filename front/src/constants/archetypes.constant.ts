import {
  Crosshair,
  HeartPulse,
  type LucideIcon,
  Scale,
  Shield,
  Sparkles,
  Sword,
  Swords,
} from 'lucide-react'

import i18n from '../i18n/index.ts'
import { CARD_ARCHETYPES, type CardArchetype } from './card.constant.ts'

export const ARCHETYPE_ICONS: Record<CardArchetype, LucideIcon> = {
  TANK: Shield,
  SUPPORT: HeartPulse,
  FIGHTER: Sword,
  BALANCED: Scale,
  RANGER: Crosshair,
  ASSASSIN: Swords,
  MAGE: Sparkles,
}

export function archetypeName(archetype: CardArchetype): string {
  return i18n.t(`archetypes:${archetype}.name`)
}

export function ultimateName(archetype: CardArchetype): string {
  return i18n.t(`archetypes:${archetype}.ultimateName`)
}

/** Options `Select` des sept archétypes (admin). */
export const ARCHETYPE_OPTIONS = CARD_ARCHETYPES.map((archetype) => ({
  value: archetype,
  label: archetypeName(archetype),
}))
