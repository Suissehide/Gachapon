import { useNavigate } from '@tanstack/react-router'
import {
  Circle,
  Footprints,
  Gem,
  Hand,
  Link,
  Plus,
  Repeat,
  Settings2,
  Shield,
  ShieldOff,
  Sword,
} from 'lucide-react'
import { type ComponentProps, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'

import type {
  EquipmentInstance,
  EquipmentSlot,
} from '../../api/equipment.api.ts'
import { TOAST_SEVERITY } from '../../constants/ui.constant.ts'
import { useToast } from '../../hooks/useToast.ts'
import i18n from '../../i18n/index.ts'
import { RARITY_COLOR_VAR, RARITY_LABEL_FR } from '../../libs/rarity.ts'
import { cn } from '../../libs/utils.ts'
import {
  useActiveSetsForCard,
  useEquipmentList,
  useSetColorByKey,
  useSwapEquipment,
  useUnequipAll,
} from '../../queries/useEquipment.ts'
import { Button } from '../ui/button.tsx'
import {
  Popup,
  PopupBody,
  PopupContent,
  PopupFooter,
  PopupHeader,
  PopupTitle,
} from '../ui/popup.tsx'
import { Tooltip } from '../ui/tooltip.tsx'
import { PowerCardPicker } from './PowerCardPicker.tsx'

export const SLOT_ORDER = [
  'WEAPON',
  'ARMOR',
  'RING',
  'AMULET',
  'GLOVES',
  'BOOTS',
  'BELT',
] as const satisfies readonly EquipmentSlot[]
// Exportés : réutilisés par l'écran de tour (routes/_authenticated/tower.tsx)
// pour afficher le slot alimenté par chaque tour, sans en recopier une
// troisième version — equipment.tsx en garde malheureusement déjà une copie
// séparée (dette existante, hors périmètre de la tour).
export const SLOT_LABELS: Record<EquipmentSlot, string> = {
  WEAPON: i18n.t('equipment:slots.weapon'),
  ARMOR: i18n.t('equipment:slots.armor'),
  RING: i18n.t('equipment:slots.ring'),
  AMULET: i18n.t('equipment:slots.amulet'),
  GLOVES: i18n.t('equipment:slots.gloves'),
  BOOTS: i18n.t('equipment:slots.boots'),
  BELT: i18n.t('equipment:slots.belt'),
}
export const SLOT_ICONS: Record<EquipmentSlot, typeof Sword> = {
  WEAPON: Sword,
  ARMOR: Shield,
  RING: Circle,
  AMULET: Gem,
  GLOVES: Hand,
  BOOTS: Footprints,
  BELT: Link,
}
type Props = {
  userCardId: string
  rarityHex: string
}

/** Action de l'en-tête : une icône seule, nommée par son infobulle. */
function PanelAction({
  label,
  className,
  ...props
}: { label: string } & ComponentProps<typeof Button>) {
  return (
    <Tooltip content={label}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={label}
        className={cn('h-8 w-8 text-[rgba(27,23,38,0.65)]', className)}
        {...props}
      />
    </Tooltip>
  )
}

/**
 * Retire toutes les pièces de la carte, en deux clics comme dans l'atelier.
 * La confirmation s'écrit en toutes lettres : au doigt, pas d'infobulle.
 */
function StripAction({
  userCardId,
  canStrip,
}: {
  userCardId: string
  canStrip: boolean
}) {
  const { t } = useTranslation('collection')
  const { toast } = useToast()
  const unequipAll = useUnequipAll()
  const [confirming, setConfirming] = useState(false)

  const onClick = () => {
    if (!confirming) {
      setConfirming(true)
      return
    }
    setConfirming(false)
    unequipAll.mutate(userCardId, {
      onSuccess: () =>
        toast({
          title: t('collection:workshop.toastStripped'),
          severity: TOAST_SEVERITY.SUCCESS,
        }),
    })
  }

  return (
    <PanelAction
      label={
        confirming
          ? t('collection:workshop.stripAllConfirm')
          : t('collection:workshop.stripAll')
      }
      disabled={!canStrip || unequipAll.isPending}
      onClick={onClick}
      onBlur={() => setConfirming(false)}
      className={cn(
        confirming &&
          'w-auto bg-destructive/10 px-2 text-[12.5px] font-semibold text-destructive hover:bg-destructive/15 hover:text-destructive',
      )}
    >
      {confirming ? (
        t('collection:slotsPanel.stripConfirmShort')
      ) : (
        <ShieldOff className="h-4 w-4" />
      )}
    </PanelAction>
  )
}

export function EquipmentSlotsPanel({ userCardId, rarityHex }: Props) {
  const { t } = useTranslation('collection')
  const equipment = useEquipmentList()
  const activeSets = useActiveSetsForCard(userCardId)
  const navigate = useNavigate()
  const [swapOpen, setSwapOpen] = useState(false)
  // L'atelier « Équiper » remplace l'ancienne fenêtre par emplacement.
  const openWorkshop = (slot?: EquipmentSlot) =>
    navigate({
      to: '/collection/$userCardId/equipment',
      params: { userCardId },
      search: { slot },
    })

  // Couleur d'un set = couleur de la stat qu'il buffe (règle du handoff),
  // dérivée de `GET /equipment/sets`.
  const setColorByKey = useSetColorByKey()

  const items = equipment.data?.items ?? []
  const equippedOnCard = items.filter((i) => i.equippedOnId === userCardId)
  const bySlot: Partial<Record<EquipmentSlot, EquipmentInstance>> = {}
  for (const item of equippedOnCard) {
    bySlot[item.slot] = item
  }

  return (
    <div className="mt-5">
      {/* En-tête : titre, compteur, filet, puis les actions en icônes : échanger,
          tout retirer, gérer. */}
      <div className="mb-2.5 flex items-center gap-2">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[rgba(27,23,38,0.45)]">
          {t('collection:slotsPanel.title')}
        </p>
        <p className="font-mono text-[11px] tabular-nums tracking-[0.08em] text-[rgba(27,23,38,0.38)]">
          <Trans
            t={t}
            i18nKey="collection:slotsPanel.equippedCountShort"
            values={{ count: equippedOnCard.length, total: SLOT_ORDER.length }}
            components={{ equipped: <b className="text-text" /> }}
          />
        </p>
        <span className="h-px min-w-0 flex-1 bg-[rgba(27,23,38,0.08)]" />
        <div className="flex items-center gap-0.5">
          <PanelAction
            label={t('collection:slotsPanel.swapTitle')}
            onClick={() => setSwapOpen(true)}
          >
            <Repeat className="h-4 w-4" />
          </PanelAction>
          <StripAction
            userCardId={userCardId}
            canStrip={equippedOnCard.length > 0}
          />
          <PanelAction
            label={t('collection:slotsPanel.manage')}
            onClick={() => openWorkshop()}
          >
            <Settings2 className="h-4 w-4" />
          </PanelAction>
        </div>
      </div>

      {/* Sets portés : pastille, nom, avancement — le détail vit dans l'atelier. */}
      {activeSets.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {activeSets.map((set) => (
            <span
              key={set.key}
              style={
                {
                  '--s': setColorByKey.get(set.key) ?? 'var(--stat-def)',
                } as React.CSSProperties
              }
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border border-[rgba(27,23,38,0.1)] bg-card px-2.5 py-1 text-xs font-semibold text-[rgba(27,23,38,0.65)]',
                set.active &&
                  'border-[color-mix(in_oklab,var(--s)_45%,white)] bg-[color-mix(in_oklab,var(--s)_10%,white)] text-text',
              )}
            >
              <i className="h-2 w-2 rounded-full bg-[var(--s)]" />
              {set.label}
              <span className="font-mono text-[10.5px] font-bold tabular-nums text-[color-mix(in_oklab,var(--s)_75%,var(--text))]">
                {Math.min(set.count, set.pieces)}/{set.pieces}
              </span>
            </span>
          ))}
        </div>
      )}

      <div className="grid grid-cols-4 gap-2">
        {SLOT_ORDER.map((slot) => {
          const item = bySlot[slot]
          const Icon = SLOT_ICONS[slot]
          if (item) {
            return (
              <Button
                key={slot}
                variant="outline"
                onClick={() => openWorkshop(slot)}
                // La rareté et le set ne sont plus écrits sur la tuile : le
                // survol et les lecteurs d'écran les redonnent en toutes
                // lettres.
                title={t('collection:slotsPanel.slotTitle', {
                  name: item.name,
                  rarity: RARITY_LABEL_FR[item.rarity] ?? item.rarity,
                  set: item.setLabel,
                  level: item.level,
                })}
                style={
                  {
                    '--rar': RARITY_COLOR_VAR[item.rarity],
                    '--set': setColorByKey.get(item.setKey),
                  } as React.CSSProperties
                }
                // Tuile équipée du handoff : dégradé de rareté vers le blanc,
                // bordure de rareté à 35 %, lévitation de 2 px au survol.
                className="relative h-auto flex-col gap-0 overflow-hidden rounded-[13px] border border-[color-mix(in_oklab,var(--rar)_35%,white)] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--rar)_13%,white),white_70%)] px-2 pb-[9px] pt-[11px] text-center transition-[transform,box-shadow] hover:-translate-y-0.5 hover:border-[color-mix(in_oklab,var(--rar)_35%,white)] hover:bg-[linear-gradient(180deg,color-mix(in_oklab,var(--rar)_13%,white),white_70%)] hover:text-text hover:shadow-[0_10px_22px_-12px_color-mix(in_oklab,var(--rar)_80%,transparent)]"
              >
                {/* Set de la pièce : pastille de 10 px à la couleur du set,
                    cerclée de blanc pour se détacher du dégradé de rareté.
                    À 6 px elle se lisait mal sur une tuile de cette taille —
                    le set est l'information qu'on cherche du regard quand on
                    compose une carte. Pas de bandeau de couleur en haut de
                    tuile — le handoff l'a testé puis retiré. */}
                {setColorByKey.has(item.setKey) && (
                  <span
                    aria-hidden="true"
                    className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-[var(--set)] shadow-[0_0_0_2px_white]"
                  />
                )}
                {/* La rareté ne s'écrit plus : elle est portée par le fond,
                    la bordure, l'icône et le chiffre du niveau. */}
                <Icon className="mb-1.5 h-[18px] w-[18px] text-[var(--rar)]" />
                <p className="line-clamp-2 font-display text-[11.5px] font-extrabold leading-[1.25] text-text">
                  {item.name}
                </p>
                <p className="mt-1 font-mono text-[9.5px] tracking-[0.1em] text-[rgba(27,23,38,0.45)]">
                  {t('collection:slotsPanel.itemLevel')}{' '}
                  <b className="text-[var(--rar)]">{item.level}</b>
                </p>
              </Button>
            )
          }
          return (
            <Button
              key={slot}
              variant="outline"
              onClick={() => openWorkshop(slot)}
              style={{ '--rar-hover': rarityHex } as React.CSSProperties}
              className="h-auto flex-col gap-0 rounded-[13px] border-[1.5px] border-dashed border-[rgba(27,23,38,0.14)] bg-[#fbfbf9] px-2 pb-[9px] pt-[11px] transition-transform hover:-translate-y-0.5 hover:bg-[color-mix(in_oklab,var(--rar-hover)_6%,#fbfbf9)] hover:text-[var(--rar-hover)]"
            >
              <Icon className="mb-1.5 h-[18px] w-[18px] text-[rgba(27,23,38,0.24)]" />
              <p className="font-display text-[11.5px] font-semibold leading-[1.25] text-[rgba(27,23,38,0.38)]">
                {SLOT_LABELS[slot]}
              </p>
              <Plus className="mt-[5px] h-[15px] w-[15px] text-[rgba(27,23,38,0.28)]" />
            </Button>
          )
        })}
      </div>

      {swapOpen && (
        <SwapEquipmentPopup
          userCardId={userCardId}
          onClose={() => setSwapOpen(false)}
        />
      )}
    </div>
  )
}

/**
 * Choix de la carte avec laquelle échanger tout l'équipement.
 */
export function SwapEquipmentPopup({
  userCardId,
  onClose,
}: {
  userCardId: string
  onClose: () => void
}) {
  const { t } = useTranslation('collection')
  const swap = useSwapEquipment()
  return (
    <Popup open onOpenChange={(v) => !v && onClose()}>
      <PopupContent size="xl">
        <PopupHeader>
          <PopupTitle
            icon={<Repeat className="h-4 w-4" />}
            subtitle={t('collection:slotsPanel.swapSubtitle')}
          >
            {t('collection:slotsPanel.swapTitle')}
          </PopupTitle>
        </PopupHeader>
        <PopupBody className="flex flex-col gap-4">
          <PowerCardPicker
            idPrefix="swap"
            excludeUserCardId={userCardId}
            onPick={(toUserCardId) => {
              if (swap.isPending) {
                return
              }
              swap.mutate(
                { fromUserCardId: userCardId, toUserCardId },
                { onSuccess: onClose },
              )
            }}
          />
        </PopupBody>
        <PopupFooter>
          <Button variant="outline" onClick={onClose}>
            {t('collection:slotsPanel.swapCancel')}
          </Button>
        </PopupFooter>
      </PopupContent>
    </Popup>
  )
}
