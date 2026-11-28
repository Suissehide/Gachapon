import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Trans, useTranslation } from 'react-i18next'

import type { SkillBranch, SkillNode } from '../../../api/skills.api.ts'
import {
  EFFECT_DESCRIPTIONS,
  EFFECT_OPTIONS,
} from '../../../constants/skills.constant.ts'
import { useAppForm } from '../../../hooks/formConfig.tsx'
import {
  useAdminDeleteNode,
  useAdminUpdateNode,
} from '../../../queries/useSkills.ts'
import { Button } from '../../ui/button.tsx'
import {
  Popup,
  PopupBody,
  PopupContent,
  PopupFooter,
  PopupHeader,
  PopupTitle,
} from '../../ui/popup.tsx'
import { SheetHeader, SheetTitle } from '../../ui/sheet.tsx'

type Props = {
  node: SkillNode
  branch: SkillBranch
  onClose: () => void
}

function DeleteNodePopup({
  node,
  open,
  onOpenChange,
  onConfirm,
}: {
  node: SkillNode
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  const { t } = useTranslation('admin')
  return createPortal(
    <Popup open={open} onOpenChange={onOpenChange}>
      <PopupContent>
        <PopupHeader>
          <PopupTitle>{t('skills.editSheet.deletePopupTitle')}</PopupTitle>
        </PopupHeader>
        <PopupBody>
          <p className="text-sm text-text-light">
            <Trans
              t={t}
              i18nKey="skills.editSheet.deleteConfirmBody"
              values={{ name: node.name }}
              components={{ strong: <strong /> }}
            />
          </p>
        </PopupBody>
        <PopupFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('skills.editSheet.cancel')}
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              onConfirm()
              onOpenChange(false)
            }}
          >
            {t('skills.editSheet.delete')}
          </Button>
        </PopupFooter>
      </PopupContent>
    </Popup>,
    document.body,
  )
}

function NodeForm({
  node,
  onSubmit,
  isPending,
}: {
  node: SkillNode
  onSubmit: (value: {
    nameFr: string
    nameEn: string
    descriptionFr: string
    descriptionEn: string
    icon: string
    effectType: string
    maxLevel: number
    levels: { level: number; effect: number | undefined }[]
  }) => void
  isPending: boolean
}) {
  const { t } = useTranslation('admin')
  const form = useAppForm({
    defaultValues: {
      nameFr: node.nameFr,
      nameEn: node.nameEn,
      descriptionFr: node.descriptionFr,
      descriptionEn: node.descriptionEn,
      icon: node.icon,
      effectType: node.effectType,
      maxLevel: node.maxLevel,
      levels: Array.from({ length: node.maxLevel }, (_, i) => ({
        level: i + 1,
        effect: (node.levels.find((l) => l.level === i + 1)?.effect ?? 0) as
          | number
          | undefined,
      })),
    },
    onSubmit: ({ value }) => onSubmit(value),
  })

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        form.handleSubmit()
      }}
      className="flex flex-1 flex-col overflow-hidden"
    >
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        <form.AppField name="nameFr">
          {(f) => <f.Input label={t('skills.editSheet.nameFrLabel')} />}
        </form.AppField>
        <form.AppField name="nameEn">
          {(f) => <f.Input label={t('skills.editSheet.nameEnLabel')} />}
        </form.AppField>
        <form.AppField name="descriptionFr">
          {(f) => <f.Input label={t('skills.editSheet.descriptionFrLabel')} />}
        </form.AppField>
        <form.AppField name="descriptionEn">
          {(f) => <f.Input label={t('skills.editSheet.descriptionEnLabel')} />}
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
          {(f) => <f.Number label={t('skills.editSheet.maxLevelLabel')} />}
        </form.AppField>

        <form.Subscribe selector={(s) => s.values.maxLevel}>
          {(maxLevel) => (
            <>
              <p className="pt-2 text-xs font-semibold uppercase text-text-light">
                {t('skills.editSheet.levelValuesTitle')}
              </p>
              {Array.from({ length: maxLevel }, (_, i) => i + 1).map(
                (level) => (
                  <form.AppField
                    key={`level-${level}`}
                    name={`levels[${level - 1}].effect`}
                  >
                    {(f) => (
                      <f.Number
                        label={t('skills.editSheet.levelFieldLabel', { level })}
                      />
                    )}
                  </form.AppField>
                ),
              )}
            </>
          )}
        </form.Subscribe>
      </div>

      <div className="w-full border-t border-border" />
      <div className="flex shrink-0 justify-end gap-4 px-4 py-4">
        <Button type="submit" disabled={isPending}>
          {isPending
            ? t('skills.editSheet.updating')
            : t('skills.editSheet.update')}
        </Button>
      </div>
    </form>
  )
}

export function EditNodeSheet({ node, branch, onClose }: Props) {
  const { t } = useTranslation('admin')
  const updateNode = useAdminUpdateNode()
  const deleteNode = useAdminDeleteNode()
  const [deleteOpen, setDeleteOpen] = useState(false)

  return (
    <>
      <SheetHeader>
        <SheetTitle>{node.name}</SheetTitle>
      </SheetHeader>

      <p className="px-4 pt-2 text-xs text-text-light">
        {t('skills.editSheet.branchLabel')}{' '}
        <span className="text-text">{branch.name}</span>
      </p>

      <NodeForm
        node={node}
        isPending={updateNode.isPending}
        onSubmit={(value) => {
          const levels = value.levels.slice(0, value.maxLevel).map((l, i) => ({
            nodeId: node.id,
            level: i + 1,
            effect: l.effect ?? 0,
            cost: node.levels[i]?.cost ?? 1,
            malus: node.levels[i]?.malus ?? null,
          }))
          updateNode.mutate(
            {
              id: node.id,
              data: {
                nameFr: value.nameFr,
                nameEn: value.nameEn,
                descriptionFr: value.descriptionFr,
                descriptionEn: value.descriptionEn,
                icon: value.icon,
                effectType: value.effectType,
                maxLevel: value.maxLevel,
                levels,
              },
            },
            { onSuccess: onClose },
          )
        }}
      />

      <div className="w-full border-t border-border" />
      <div className="flex shrink-0 justify-between gap-4 px-4 py-4">
        <Button
          type="button"
          variant="destructive"
          onClick={() => setDeleteOpen(true)}
        >
          {t('skills.editSheet.delete')}
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          {t('skills.editSheet.cancel')}
        </Button>
      </div>

      {deleteOpen && (
        <DeleteNodePopup
          node={node}
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          onConfirm={() => {
            deleteNode.mutate(node.id)
            onClose()
          }}
        />
      )}
    </>
  )
}
