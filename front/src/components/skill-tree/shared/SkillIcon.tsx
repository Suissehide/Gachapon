import {
  Anvil,
  Award,
  BadgePercent,
  BatteryCharging,
  BookOpen,
  CalendarCheck,
  ClipboardList,
  Clock,
  Coins,
  Compass,
  Copy,
  Crosshair,
  Database,
  Diamond,
  Dumbbell,
  FlaskConical,
  Footprints,
  Gem,
  Gift,
  GraduationCap,
  Hammer,
  HandCoins,
  Handshake,
  Heart,
  Inbox,
  Landmark,
  Layers,
  type LucideIcon,
  Medal,
  PackageOpen,
  PackagePlus,
  Pickaxe,
  Recycle,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Skull,
  Sparkles,
  Star,
  Store,
  Sunrise,
  Swords,
  Timer,
  Trophy,
  Truck,
  Undo2,
  Wrench,
  Zap,
} from 'lucide-react'
import { lazy, Suspense } from 'react'

// Icônes de l'arbre livré (back/prisma/seed/skills.ts). La bibliothèque
// entière pèse plus que la page : elle ne part que si un nœud édité dans
// l'admin en demande une autre.
const TREE_ICONS: Record<string, LucideIcon> = {
  Anvil,
  Award,
  BadgePercent,
  BatteryCharging,
  BookOpen,
  CalendarCheck,
  ClipboardList,
  Clock,
  Coins,
  Compass,
  Copy,
  Crosshair,
  Database,
  Diamond,
  Dumbbell,
  FlaskConical,
  Footprints,
  Gem,
  Gift,
  GraduationCap,
  Hammer,
  HandCoins,
  Handshake,
  Heart,
  Inbox,
  Landmark,
  Layers,
  Medal,
  PackageOpen,
  PackagePlus,
  Pickaxe,
  Recycle,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Skull,
  Sparkles,
  Star,
  Store,
  Sunrise,
  Swords,
  Timer,
  Trophy,
  Truck,
  Undo2,
  Wrench,
  Zap,
}

const AnyIcon = lazy(async () => {
  const { allIcons } = await import('./allIcons.ts')
  return {
    default: ({ name, size }: { name: string; size: number }) => {
      const Icon = allIcons[name as keyof typeof allIcons]
      return Icon ? <Icon size={size} /> : null
    },
  }
})

/** Icône d'un nœud ou d'une branche, désignée par son nom lucide. */
export function SkillIcon({
  name,
  size = 16,
}: {
  name: string
  size?: number
}) {
  const Icon = TREE_ICONS[name]
  if (Icon) {
    return <Icon size={size} />
  }
  return (
    <Suspense fallback={null}>
      <AnyIcon name={name} size={size} />
    </Suspense>
  )
}
