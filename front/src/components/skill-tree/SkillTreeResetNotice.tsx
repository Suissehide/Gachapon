import { useNavigate } from '@tanstack/react-router'
import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useAckSkillTreeResetNotice } from '../../queries/useSkills.ts'
import { useAuthStore } from '../../stores/auth.store.ts'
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

export function useSkillTreeResetNoticePending(): boolean {
  return useAuthStore((s) => s.user?.skillTreeResetNoticePending ?? false)
}

export function SkillTreeResetNotice() {
  const { t } = useTranslation('skills')
  const pending = useSkillTreeResetNoticePending()
  const fetchMe = useAuthStore((s) => s.fetchMe)
  const navigate = useNavigate()
  const ack = useAckSkillTreeResetNotice()
  const [dismissed, setDismissed] = useState(false)

  const dismiss = (goToTree: boolean) => {
    setDismissed(true)
    ack.mutate(undefined, { onSuccess: () => void fetchMe() })
    if (goToTree) {
      void navigate({ to: '/skills' })
    }
  }

  return (
    <Popup
      open={pending && !dismissed}
      onOpenChange={(next) => {
        if (!next) {
          dismiss(false)
        }
      }}
    >
      <PopupContent>
        <PopupHeader>
          <PopupTitle icon={<Sparkles className="h-4 w-4" />}>
            {t('resetNotice.title')}
          </PopupTitle>
          <PopupDescription>{t('resetNotice.body')}</PopupDescription>
        </PopupHeader>
        <PopupBody>
          <p className="text-sm text-text-light">{t('resetNotice.body')}</p>
        </PopupBody>
        <PopupFooter>
          <Button onClick={() => dismiss(true)}>{t('resetNotice.cta')}</Button>
        </PopupFooter>
      </PopupContent>
    </Popup>
  )
}
