import { RefreshCw, Sparkles } from 'lucide-react'
import { type ReactNode, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type {
  BulkRecycleMaxRarity,
  UserCard,
} from '../../api/collection.api.ts'
import i18n, { currentLocale } from '../../i18n/index.ts'
import { RARITY_COLOR_VAR } from '../../libs/rarity.ts'
import { formatNumber } from '../../libs/utils.ts'
import { useRecycleAll } from '../../queries/useCollection.ts'
import {
  DEFAULT_ECONOMY,
  useEconomyConfig,
} from '../../queries/useEconomyConfig.ts'
import { useSkillTree } from '../../queries/useSkills.ts'
import { Button } from '../ui/button.tsx'
import { Select } from '../ui/input.tsx'
import { Label } from '../ui/label.tsx'
import {
  Popup,
  PopupBody,
  PopupContent,
  PopupFooter,
  PopupHeader,
  PopupTitle,
} from '../ui/popup.tsx'
import { RARITY_ORDER } from './CollectionCard.tsx'
import { RarityDot } from './CollectionFilters.tsx'

interface RecycleAllModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  userCards: UserCard[]
}

const THRESHOLD_OPTIONS: {
  value: BulkRecycleMaxRarity
  label: string
  icon: ReactNode
}[] = (['COMMON', 'UNCOMMON', 'RARE', 'EPIC'] as const).map((r) => ({
  value: r,
  // Ces options qualifient une RARETÉ (« Jusqu'à la rareté ») : accord au
  // féminin, `common:rarity.*` — pas `common:cardRarity.*` (masculin), qui
  // qualifie une carte.
  label: i18n.t(`common:rarity.${r.toLowerCase()}`),
  icon: <RarityDot color={RARITY_COLOR_VAR[r]} />,
}))

export function RecycleAllModal({
  open,
  onOpenChange,
  userCards,
}: RecycleAllModalProps) {
  const { t } = useTranslation('collection')
  const locale = currentLocale()
  const [maxRarity, setMaxRarity] = useState<BulkRecycleMaxRarity>('COMMON')
  const { mutate: recycleAll, isPending } = useRecycleAll()
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()
  const { data: skillState } = useSkillTree()
  const dustMult = skillState?.effects?.dustHarvestMultiplier ?? 1

  const preview = useMemo(() => {
    const allowed: readonly string[] = RARITY_ORDER.slice(
      0,
      RARITY_ORDER.indexOf(maxRarity) + 1,
    )
    let copies = 0
    let dust = 0
    for (const uc of userCards) {
      // Comme le serveur : la réserve d'ascension n'est pas recyclée.
      const reserve = uc.alchemyReserve
        ? Math.max(0, economy.card.maxPalier - uc.palier)
        : 0
      const free = uc.quantity - 1 - reserve
      if (free <= 0 || !allowed.includes(uc.card.rarity)) {
        continue
      }
      copies += free
      // Arrondi par carte, comme computeBulkRecycle côté serveur.
      dust += Math.round(
        (economy.recycle[uc.card.rarity] ?? 0) * dustMult * free,
      )
    }
    return { copies, dust }
  }, [userCards, maxRarity, economy, dustMult])

  const handleRecycleAll = () => {
    recycleAll(maxRarity, { onSuccess: () => onOpenChange(false) })
  }

  return (
    <Popup open={open} onOpenChange={onOpenChange}>
      <PopupContent>
        <PopupHeader>
          <PopupTitle icon={<RefreshCw className="h-4 w-4" />}>
            {t('collection:recycleAllModal.title')}
          </PopupTitle>
        </PopupHeader>

        <PopupBody className="space-y-5">
          <p className="text-sm text-text-light">
            {t('collection:recycleAllModal.intro')}
          </p>

          <div className="space-y-2">
            <Label className="text-xs text-text-light">
              {t('collection:recycleAllModal.thresholdLabel')}
            </Label>
            <Select
              id="recycle-max-rarity"
              options={THRESHOLD_OPTIONS}
              value={maxRarity}
              onValueChange={(v) => setMaxRarity(v as BulkRecycleMaxRarity)}
              clearable={false}
            />
          </div>

          <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-center">
            <p className="text-[11px] uppercase tracking-widest text-text-light/60 mb-1">
              {t('collection:recycleAllModal.youWillGet')}
            </p>
            <p className="text-3xl font-black text-primary tabular-nums">
              {formatNumber(preview.dust, locale)}
              <Sparkles className="ml-1.5 inline h-6 w-6 text-primary" />
            </p>
            <p className="mt-1 text-[11px] text-text-light/50">
              {t('collection:recycleAllModal.duplicatesBreakdown', {
                count: preview.copies,
              })}
            </p>
          </div>
        </PopupBody>

        <PopupFooter className="flex justify-between">
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
          >
            {t('collection:recycleAllModal.cancel')}
          </Button>
          <Button
            type="button"
            onClick={handleRecycleAll}
            disabled={isPending || preview.copies === 0}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {isPending
              ? t('collection:recycleAllModal.pending')
              : t('collection:recycleAllModal.confirm', {
                  count: preview.copies,
                })}
          </Button>
        </PopupFooter>
      </PopupContent>
    </Popup>
  )
}
