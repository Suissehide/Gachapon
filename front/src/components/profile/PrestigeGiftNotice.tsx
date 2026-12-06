import { useNavigate } from '@tanstack/react-router'
import { Gift, Wrench } from 'lucide-react'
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

/** Annonce du prestige offert ou correction du rang : même fenêtre, même acquittement. */
export function usePrestigeGiftNoticePending(): boolean {
  return useAuthStore(
    (s) =>
      (s.user?.prestigeGiftNoticePending ||
        s.user?.prestigeCorrectionNoticePending) ??
      false,
  )
}

/** Passe après le message de remise à zéro de l'arbre. */
export function PrestigeGiftNotice() {
  const { t } = useTranslation('prestige')
  const pending = usePrestigeGiftNoticePending()
  const correction = useAuthStore(
    (s) => s.user?.prestigeCorrectionNoticePending ?? false,
  )
  const resetNoticePending = useSkillTreeResetNoticePending()
  const username = useAuthStore((s) => s.user?.username)
  const fetchMe = useAuthStore((s) => s.fetchMe)
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()
  const navigate = useNavigate()
  const ack = useAckPrestigeGiftNotice()
  const [dismissed, setDismissed] = useState(false)

  const dismiss = (go: boolean) => {
    setDismissed(true)
    ack.mutate(undefined, { onSuccess: () => void fetchMe() })
    if (!go) {
      return
    }
    if (correction) {
      void navigate({ to: '/skills' })
    } else if (username) {
      void navigate({ to: '/profile/$username', params: { username } })
    }
  }

  const key = correction ? 'correction' : 'gift'
  const body = t(`${key}.body`, { points: economy.prestige.pointsPerRank })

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
          <PopupTitle
            icon={
              correction ? (
                <Wrench className="h-4 w-4" />
              ) : (
                <Gift className="h-4 w-4" />
              )
            }
          >
            {t(`${key}.title`)}
          </PopupTitle>
          <PopupDescription>{body}</PopupDescription>
        </PopupHeader>
        <PopupBody>
          <p className="text-sm leading-relaxed text-text-light">{body}</p>
        </PopupBody>
        <PopupFooter>
          <Button onClick={() => dismiss(true)}>{t(`${key}.cta`)}</Button>
        </PopupFooter>
      </PopupContent>
    </Popup>
  )
}
