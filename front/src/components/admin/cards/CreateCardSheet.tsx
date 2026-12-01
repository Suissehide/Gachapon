import { Images, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ARCHETYPE_OPTIONS } from '../../../constants/archetypes.constant'
import { RARITY_OPTIONS } from '../../../constants/card.constant'
import { useAppForm } from '../../../hooks/formConfig'
import type { AdminCardSet } from '../../../queries/useAdminCards'
import type { MediaItem } from '../../../queries/useAdminMedia'
import { ELEMENT_SELECT_OPTIONS } from '../../shared/ElementTag'
import { Button } from '../../ui/button'
import { SegmentedControl } from '../../ui/segmentedControl'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '../../ui/sheet'
import { MediaPickerModal } from '../media/MediaPickerModal'

const DEFAULT_RARITY = 'COMMON'

type CardFormValues = {
  nameFr: string
  nameEn: string
  setId: string
  rarity: string
  dropWeight?: number
  element: string
  archetype: string
  image: File | null
}

/**
 * Sérialise le formulaire en FormData. Extrait de `onSubmit` pour garder ce
 * dernier lisible : les champs optionnels (élément, image) ne sont
 * envoyés que s'ils sont renseignés, le back distinguant absent de vide.
 */
function buildCardFormData(
  value: CardFormValues,
  imageMode: 'upload' | 'pick',
  pickedUrl: string | null,
): FormData {
  const fd = new FormData()
  fd.append('nameFr', value.nameFr)
  fd.append('nameEn', value.nameEn)
  fd.append('setId', value.setId)
  fd.append('rarity', value.rarity)
  fd.append('dropWeight', String(value.dropWeight ?? 1))
  fd.append('archetype', value.archetype)
  if (value.element) {
    fd.append('element', value.element)
  }
  if (imageMode === 'upload' && value.image) {
    fd.append('image', value.image)
  } else if (pickedUrl) {
    fd.append('imageUrl', pickedUrl)
  }
  return fd
}

interface CreateCardSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreate: (fd: FormData) => void
  sets: AdminCardSet[]
  defaultSetId?: string | null
  defaultImageUrl?: string
}

export function CreateCardSheet({
  open,
  onOpenChange,
  onCreate,
  sets,
  defaultSetId,
  defaultImageUrl,
}: CreateCardSheetProps) {
  const { t } = useTranslation('admin')
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{t('cards.createSheet.title')}</SheetTitle>
        </SheetHeader>
        <div className="mt-6 px-6">
          <CreateCardForm
            key={`${defaultSetId ?? 'none'}-${defaultImageUrl ?? ''}`}
            sets={sets}
            defaultSetId={defaultSetId}
            defaultImageUrl={defaultImageUrl}
            onCreate={(fd) => {
              onCreate(fd)
              onOpenChange(false)
            }}
          />
        </div>
      </SheetContent>
    </Sheet>
  )
}

function CreateCardForm({
  sets,
  defaultSetId,
  defaultImageUrl,
  onCreate,
}: {
  sets: AdminCardSet[]
  defaultSetId?: string | null
  defaultImageUrl?: string
  onCreate: (fd: FormData) => void
}) {
  const [imageMode, setImageMode] = useState<'upload' | 'pick'>(
    defaultImageUrl ? 'pick' : 'upload',
  )
  const [pickedUrl, setPickedUrl] = useState<string | null>(
    defaultImageUrl ?? null,
  )
  const [pickerOpen, setPickerOpen] = useState(false)
  const { t } = useTranslation('admin')

  const setOptions = sets.map((s) => ({ value: s.id, label: s.name }))

  const form = useAppForm({
    defaultValues: {
      nameFr: '',
      nameEn: '',
      setId: defaultSetId ?? sets[0]?.id ?? '',
      rarity: DEFAULT_RARITY,
      dropWeight: 1 as number | undefined,
      archetype: 'BALANCED',
      element: '',
      image: null as File | null,
    },
    onSubmit: ({ value }) => {
      if (imageMode === 'upload' && !value.image) {
        return
      }
      if (imageMode === 'pick' && !pickedUrl) {
        return
      }

      onCreate(buildCardFormData(value, imageMode, pickedUrl))
    },
  })

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        form.handleSubmit()
      }}
      className="space-y-3"
    >
      <form.AppField name="nameFr">
        {(f) => <f.Input label={t('cards.createSheet.nameFrLabel')} />}
      </form.AppField>
      <form.AppField name="nameEn">
        {(f) => <f.Input label={t('cards.createSheet.nameEnLabel')} />}
      </form.AppField>
      <form.AppField name="setId">
        {(f) => (
          <f.Select
            label={t('cards.createSheet.setLabel')}
            options={setOptions}
          />
        )}
      </form.AppField>
      <form.AppField name="rarity">
        {(f) => (
          <f.Select
            label={t('cards.createSheet.rarityLabel')}
            options={RARITY_OPTIONS}
          />
        )}
      </form.AppField>
      <form.AppField name="element">
        {(f) => (
          <f.Select
            label={t('cards.createSheet.elementLabel')}
            options={ELEMENT_SELECT_OPTIONS}
            placeholder={t('cards.createSheet.elementPlaceholder')}
          />
        )}
      </form.AppField>
      <form.AppField name="archetype">
        {(f) => (
          <f.Select
            label={t('cards.createSheet.archetypeLabel')}
            options={ARCHETYPE_OPTIONS}
          />
        )}
      </form.AppField>
      <form.AppField name="dropWeight">
        {(f) => <f.Number label={t('cards.createSheet.dropWeightLabel')} />}
      </form.AppField>

      <p className="text-xs text-text-light">
        {t('cards.createSheet.rosterHint')}
      </p>

      <div className="space-y-2">
        <SegmentedControl
          value={imageMode}
          onChange={(mode) => {
            setImageMode(mode)
            if (mode === 'upload') {
              setPickedUrl(null)
            }
          }}
          options={[
            { value: 'upload', label: t('cards.createSheet.uploadOption') },
            { value: 'pick', label: t('cards.createSheet.libraryOption') },
          ]}
          stretch
        />

        {imageMode === 'upload' ? (
          <form.AppField name="image">
            {(f) => <f.FileInput label="" />}
          </form.AppField>
        ) : (
          <div className="space-y-2">
            {pickedUrl && (
              <div className="group relative overflow-hidden rounded-md border border-border">
                <img
                  src={pickedUrl}
                  alt={t('cards.createSheet.previewAlt')}
                  className="h-32 w-full object-contain bg-surface"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/40">
                  <button
                    type="button"
                    onClick={() => setPickedUrl(null)}
                    className="rounded-full bg-destructive/90 p-1.5 text-white opacity-0 transition-opacity group-hover:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
            <Button
              type="button"
              variant="ghost"
              className="w-full border border-border gap-2"
              onClick={() => setPickerOpen(true)}
            >
              <Images className="h-4 w-4" />
              {pickedUrl
                ? t('cards.createSheet.changeImage')
                : t('cards.createSheet.pickFromLibrary')}
            </Button>
          </div>
        )}
      </div>

      <MediaPickerModal
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onPick={(item: MediaItem) => {
          setPickedUrl(item.url)
          setPickerOpen(false)
        }}
      />

      <form.Subscribe selector={(s) => s.values.image}>
        {(image) => (
          <Button
            type="submit"
            className="w-full"
            disabled={
              (imageMode === 'upload' && !image) ||
              (imageMode === 'pick' && !pickedUrl)
            }
          >
            {t('cards.createSheet.submit')}
          </Button>
        )}
      </form.Subscribe>
    </form>
  )
}
