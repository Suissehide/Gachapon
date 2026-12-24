import { useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Cog } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { Machine } from '../../constants/machines.constant.ts'
import {
  MACHINES_KEY,
  useMachines,
  useMarkMachinesSeen,
  useSelectMachine,
} from '../../queries/useMachines.ts'
import { NotificationBadge } from '../notifications/NotificationBadge.tsx'
import { Button } from '../ui/button.tsx'
import {
  Popup,
  PopupBody,
  PopupContent,
  PopupDescription,
  PopupHeader,
  PopupTitle,
} from '../ui/popup.tsx'
import { MachineTile } from './MachineTile.tsx'

/** Possédées d'abord, puis ce qui se débloque, puis la boutique. */
const rank = (machine: Machine) =>
  machine.owned ? 0 : machine.source === 'UNLOCK' ? 1 : 2

/**
 * Bouton « Machines » de la page de tirage et sa fenêtre de choix. `busy` : un
 * tirage est en cours ; à la fin, les machines qu'il a débloquées sont relues.
 */
export function MachinePicker({ busy }: { busy: boolean }) {
  const { t } = useTranslation('machines')
  const qc = useQueryClient()
  const { data } = useMachines()
  const { mutate: select } = useSelectMachine()
  const { mutate: markSeen } = useMarkMachinesSeen()
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  // Nouvelles à l'ouverture : l'étiquette reste le temps de la visite.
  const [newCodes, setNewCodes] = useState<string[]>([])

  useEffect(() => {
    if (!busy) {
      void qc.invalidateQueries({ queryKey: MACHINES_KEY })
    }
  }, [busy, qc])

  const machines = [...(data?.machines ?? [])].sort((a, b) => rank(a) - rank(b))
  const fresh = machines.filter((machine) => machine.isNew)

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    if (next) {
      setNewCodes(fresh.map((machine) => machine.code))
      if (fresh.length > 0) {
        markSeen()
      }
    }
  }
  const pick = (code: string | null) => {
    if (code !== data?.selected) {
      select(code)
    }
    handleOpenChange(false)
  }

  return (
    <>
      <Button
        ref={trigger}
        type="button"
        variant="outline"
        size="sm"
        disabled={busy || !data}
        onClick={() => handleOpenChange(true)}
        className="absolute top-0 left-0 z-5 gap-1.5 max-sm:top-12 rounded-full bg-card shadow-md"
      >
        <Cog className="h-3.5 w-3.5" />
        {t('open')}
        {fresh.length > 0 && (
          <NotificationBadge count={fresh.length} tone="gain" />
        )}
      </Button>
      <Popup open={open} onOpenChange={handleOpenChange}>
        <PopupContent
          size="xl"
          onCloseAutoFocus={() => trigger.current?.focus()}
        >
          <PopupHeader>
            <PopupTitle
              icon={<Cog className="h-4 w-4" />}
              subtitle={t('subtitle')}
            >
              {t('title')}
            </PopupTitle>
            <PopupDescription>{t('subtitle')}</PopupDescription>
          </PopupHeader>
          <PopupBody>
            <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
              <MachineTile
                code={null}
                name={t('base')}
                selected={data?.selected === null}
                onSelect={() => pick(null)}
              />
              {machines.map((machine) => (
                <MachineTile
                  key={machine.code}
                  code={machine.code}
                  name={machine.name}
                  hint={machine.owned ? undefined : machine.hint}
                  locked={!machine.owned}
                  selected={data?.selected === machine.code}
                  isNew={newCodes.includes(machine.code)}
                  progress={machine.progress}
                  onSelect={
                    machine.owned ? () => pick(machine.code) : undefined
                  }
                  action={
                    !machine.owned &&
                    machine.onSale && (
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="w-full"
                      >
                        <Link to="/shop" search={{ tab: 'tokens' }}>
                          {t('goToShop')}
                        </Link>
                      </Button>
                    )
                  }
                />
              ))}
            </div>
          </PopupBody>
        </PopupContent>
      </Popup>
    </>
  )
}
