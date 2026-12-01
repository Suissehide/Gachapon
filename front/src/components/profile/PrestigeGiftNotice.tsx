import { useNavigate } from '@tanstack/react-router'
import { Gift } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  DEFAULT_ECONOMY,
  useEconomyConfig,
} from '../../queries/useEconomyConfig.ts'
import { useAckPrestigeGiftNotice } from '../../queries/usePrestige.ts'
import { useAuthStore } from '../../stores/auth.store.ts'
import { useSkillTreeResetNoticePending } from '../skill-tree/SkillTreeResetNotice.tsx'
import { Button } from '../ui/button.tsx'
import {
  Popup,
  PopupBody,
  PopupContent,
  PopupDescription,
  PopupFooter,
  PopupHeader,
  PopupTitle,
} from '../ui/popup.tsx'

export function usePrestigeGiftNoticePending(): boolean {
  return useAuthStore((s) => s.user?.prestigeGiftNoticePending ?? false)
}

/** Annonce du prestige offert ; passe après le message de remise à zéro de l'arbre. */
export function PrestigeGiftNotice() {
  const { t } = useTranslation('prestige')
  const pending = usePrestigeGiftNoticePending()
  const resetNoticePending = useSkillTreeResetNoticePending()
  const username = useAuthStore((s) => s.user?.username)
  const fetchMe = useAuthStore((s) => s.fetchMe)
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()
  const navigate = useNavigate()
  const ack = useAckPrestigeGiftNotice()
  const [dismissed, setDismissed] = useState(false)

  const dismiss = (goToProfile: boolean) => {
    setDismissed(true)
    ack.mutate(undefined, { onSuccess: () => void fetchMe() })
    if (goToProfile && username) {
      void navigate({ to: '/profile/$username', params: { username } })
    }
  }

  const body = t('gift.body', { points: economy.prestige.pointsPerRank })

  return (
    <Popup
      open={pending && !resetNoticePending && !dismissed}
      onOpenChange={(next) => {
        if (!next) {
          dismiss(false)
        }
      }}
    >
      <PopupContent>
        <PopupHeader>
          <PopupTitle icon={<Gift className="h-4 w-4" />}>
            {t('gift.title')}
          </PopupTitle>
          <PopupDescription>{body}</PopupDescription>
        </PopupHeader>
        <PopupBody>
          <p className="text-sm leading-relaxed text-text-light">{body}</p>
        </PopupBody>
        <PopupFooter>
          <Button onClick={() => dismiss(true)}>{t('gift.cta')}</Button>
        </PopupFooter>
      </PopupContent>
    </Popup>
  )
}
