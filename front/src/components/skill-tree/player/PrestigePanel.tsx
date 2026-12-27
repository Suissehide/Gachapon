import { useNavigate } from '@tanstack/react-router'
import { Crown, TriangleAlert, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { TOAST_SEVERITY } from '../../../constants/ui.constant.ts'
import { useAppForm } from '../../../hooks/formConfig.tsx'
import { useToast } from '../../../hooks/useToast.ts'
import { cn } from '../../../libs/utils.ts'
import { usePrestige, usePrestigeStatus } from '../../../queries/usePrestige.ts'
import { useAuthStore } from '../../../stores/auth.store.ts'
import { PrestigeBadge } from '../../profile/PrestigeBadge.tsx'
import { Button } from '../../ui/button.tsx'
import { Card } from '../../ui/card.tsx'
import {
  Popup,
  PopupBody,
  PopupContent,
  PopupFooter,
  PopupHeader,
  PopupTitle,
} from '../../ui/popup.tsx'

const LOSE_KEYS = Array.from({ length: 9 }, (_, i) => `popup.lose${i}` as const)
const KEEP_KEYS = Array.from({ length: 6 }, (_, i) => `popup.keep${i}` as const)

function ItemList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h3 className="mb-1 font-mono text-[11px] uppercase tracking-wider text-text-light">
        {title}
      </h3>
      <ul className="list-disc space-y-0.5 pl-5 text-sm text-text">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  )
}

/** Monté seulement quand la popup est ouverte : le champ repart vide à chaque ouverture. */
function PrestigeForm({
  rank,
  pointsPerRank,
  useFreeToken,
  onDone,
}: {
  rank: number
  pointsPerRank: number
  useFreeToken: boolean
  onDone: () => void
}) {
  const { t } = useTranslation('prestige')
  const { toast } = useToast()
  const navigate = useNavigate()
  const username = useAuthStore((s) => s.user?.username ?? '')
  const mutation = usePrestige()
  const form = useAppForm({
    defaultValues: { username: '' },
    onSubmit: async ({ value }) => {
      try {
        await mutation.mutateAsync({
          username: value.username.trim(),
          useFreeToken,
        })
      } catch {
        // Le toast d'erreur est émis par la mutation.
        return
      }
      toast({
        title: t('toast.title'),
        message: t('toast.message', { rank: rank + 1 }),
        severity: TOAST_SEVERITY.SUCCESS,
      })
      onDone()
      navigate({ to: '/campaign', search: {} })
    },
  })
  const matches = (value: string) =>
    value.trim() === username ? undefined : t('popup.usernameMismatch')

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        form.handleSubmit()
      }}
    >
      <PopupBody className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <ItemList
            title={t('popup.lose')}
            items={LOSE_KEYS.map((k) => t(k))}
          />
          <ItemList
            title={t('popup.keep')}
            items={KEEP_KEYS.map((k) => t(k))}
          />
        </div>
        <p className="rounded-xl border border-primary/30 bg-primary/10 p-3 text-sm font-semibold text-text">
          {t('popup.gain', {
            extra: pointsPerRank,
            total: pointsPerRank * (rank + 1),
          })}
        </p>
        <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm text-text">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <p className="leading-snug">{t('popup.irreversible')}</p>
        </div>
        <form.AppField
          name="username"
          validators={{
            onMount: ({ value }) => matches(value),
            onChange: ({ value }) => matches(value),
          }}
        >
          {(f) => <f.Input label={t('popup.usernameLabel', { username })} />}
        </form.AppField>
      </PopupBody>
      <PopupFooter>
        <form.AppForm>
          <form.SubmitButton variant="destructive">
            {t('popup.confirm')}
          </form.SubmitButton>
        </form.AppForm>
      </PopupFooter>
    </form>
  )
}

/** Confirmation du prestige ; `useFreeToken` lève les conditions de niveau et de campagne. */
export function PrestigeDialog({
  open,
  onOpenChange,
  rank,
  pointsPerRank,
  useFreeToken = false,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  rank: number
  pointsPerRank: number
  useFreeToken?: boolean
}) {
  const { t } = useTranslation('prestige')
  return (
    <Popup open={open} onOpenChange={onOpenChange}>
      <PopupContent size="lg">
        <PopupHeader>
          <PopupTitle icon={<Crown className="h-4 w-4" />}>
            {t(useFreeToken ? 'free.popupTitle' : 'popup.title')}
          </PopupTitle>
        </PopupHeader>
        <PrestigeForm
          rank={rank}
          pointsPerRank={pointsPerRank}
          useFreeToken={useFreeToken}
          onDone={() => onOpenChange(false)}
        />
      </PopupContent>
    </Popup>
  )
}

// Une fermeture vaut pour l'état affiché : fermé tant qu'on ne peut pas
// prestigier, le panneau revient quand le prestige devient possible, seul
// accès au bouton.
const DISMISS_KEY = 'gachapon_prestige_panel_dismissed'

const readDismissed = (): string | null => {
  try {
    return localStorage.getItem(DISMISS_KEY)
  } catch {
    return null
  }
}

export function PrestigePanel() {
  const { t } = useTranslation(['prestige', 'common'])
  const { data } = usePrestigeStatus()
  const [open, setOpen] = useState(false)
  const [dismissed, setDismissed] = useState(readDismissed)

  if (!data) {
    return null
  }
  const state = data.blocker ? 'blocked' : 'ready'
  if (dismissed === state) {
    return null
  }

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, state)
    } catch {
      /* stockage indisponible : le panneau reviendra au prochain chargement */
    }
    setDismissed(state)
  }

  return (
    <Card className="relative flex w-full flex-wrap items-center justify-between gap-3 p-4 pr-12 max-sm:p-3 max-sm:pr-12">
      <Button
        size="icon-sm"
        variant="ghost"
        className="absolute top-2 right-2"
        onClick={dismiss}
        aria-label={t('common:a11y.close')}
      >
        <X className="h-4 w-4" />
      </Button>
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2 font-display text-lg font-extrabold text-text">
          <Crown className="h-4 w-4 text-primary" />
          {t('panel.title')}
          <PrestigeBadge rank={data.rank} />
        </div>
        <p
          className={cn(
            'text-sm text-text-light',
            // Tant que le prestige est hors d'atteinte, le téléphone ne garde
            // que la condition à remplir.
            data.blocker && 'max-sm:hidden',
          )}
        >
          {t('panel.explain', { perRank: data.pointsPerRank })}
        </p>
        {data.rank > 0 && (
          <p
            className={cn('text-sm text-text', data.blocker && 'max-sm:hidden')}
          >
            {t('panel.current', { rank: data.rank, points: data.points })}
          </p>
        )}
        {data.blocker && (
          <p className="text-sm font-semibold text-text">
            {t(`blocker.${data.blocker}`)}
          </p>
        )}
      </div>
      {!data.blocker && (
        <Button variant="destructive" onClick={() => setOpen(true)}>
          {t('panel.button')}
        </Button>
      )}
      <PrestigeDialog
        open={open}
        onOpenChange={setOpen}
        rank={data.rank}
        pointsPerRank={data.pointsPerRank}
      />
    </Card>
  )
}
