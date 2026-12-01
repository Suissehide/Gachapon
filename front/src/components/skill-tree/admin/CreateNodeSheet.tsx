import { useTranslation } from 'react-i18next'

import type { SkillBranch } from '../../../api/skills.api.ts'
import {
  EFFECT_DESCRIPTIONS,
  EFFECT_OPTIONS,
} from '../../../constants/skills.constant.ts'
import { useAppForm } from '../../../hooks/formConfig.tsx'
import { useAdminCreateNode } from '../../../queries/useSkills.ts'
import { Button } from '../../ui/button.tsx'
import { SheetHeader, SheetTitle } from '../../ui/sheet.tsx'

export function CreateNodeSheet({
  branches,
  onClose,
}: {
  branches: SkillBranch[]
  onClose: () => void
}) {
  const { t } = useTranslation('admin')
  const createNode = useAdminCreateNode()

  const branchOptions = branches.map((b) => ({ value: b.id, label: b.name }))

  const form = useAppForm({
    defaultValues: {
      branchId: branches[0]?.id ?? '',
      nameFr: '',
      nameEn: '',
      descriptionFr: '',
      descriptionEn: '',
      icon: 'Star',
      effectType: 'LUCK' as string,
      maxLevel: 3 as number | undefined,
    },
    onSubmit: ({ value }) => {
      const max = value.maxLevel ?? 3
      const levels = Array.from({ length: max }, (_, i) => ({
        nodeId: '',
        level: i + 1,
        effect: 0,
        cost: 1,
        malus: null,
      }))
      createNode.mutate(
        {
          ...value,
          maxLevel: max,
          posX: 0,
          posY: 0,
          levels,
        },
        { onSuccess: onClose },
      )
    },
  })

  return (
    <>
      <SheetHeader>
        <SheetTitle>{t('skills.toolbar.createNodeButton')}</SheetTitle>
      </SheetHeader>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          form.handleSubmit()
        }}
        className="flex flex-1 flex-col overflow-hidden"
      >
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          <form.AppField name="branchId">
            {(f) => (
              <f.Select
                label={t('skills.createSheet.branchLabel')}
                options={branchOptions}
              />
            )}
          </form.AppField>
          <form.AppField name="nameFr">
            {(f) => <f.Input label={t('skills.editSheet.nameFrLabel')} />}
          </form.AppField>
          <form.AppField name="nameEn">
            {(f) => <f.Input label={t('skills.editSheet.nameEnLabel')} />}
          </form.AppField>
          <form.AppField name="descriptionFr">
            {(f) => (
              <f.Input label={t('skills.editSheet.descriptionFrLabel')} />
            )}
          </form.AppField>
          <form.AppField name="descriptionEn">
            {(f) => (
              <f.Input label={t('skills.editSheet.descriptionEnLabel')} />
            )}
          </form.AppField>
          <form.AppField name="icon">
            {(f) => <f.Input label={t('skills.editSheet.iconLabel')} />}
          </form.AppField>
          <form.AppField name="effectType">
            {(f) => (
              <f.Select
                label={t('skills.editSheet.effectLabel')}
                options={EFFECT_OPTIONS}
              />
            )}
          </form.AppField>
          <form.Subscribe selector={(s) => s.values.effectType}>
            {(effectType) => (
              <p className="-mt-2 text-xs text-text-light">
                {EFFECT_DESCRIPTIONS[effectType] ?? ''}
              </p>
            )}
          </form.Subscribe>
          <form.AppField name="maxLevel">
            {(f) => <f.Number label={t('skills.createSheet.maxLevelLabel')} />}
          </form.AppField>
          <p className="text-xs text-text-light">
            {t('skills.createSheet.hint')}
          </p>
        </div>

        <div className="w-full border-t border-border" />
        <div className="flex shrink-0 justify-end gap-4 px-4 py-4">
          <form.Subscribe
            selector={(s) =>
              !s.values.nameFr ||
              !s.values.nameEn ||
              !s.values.branchId ||
              createNode.isPending
            }
          >
            {(disabled) => (
              <Button type="submit" disabled={disabled}>
                {createNode.isPending
                  ? t('skills.createSheet.creating')
                  : t('skills.createSheet.submit')}
              </Button>
            )}
          </form.Subscribe>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('skills.editSheet.cancel')}
          </Button>
        </div>
      </form>
    </>
  )
}
