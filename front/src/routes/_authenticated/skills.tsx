import { createFileRoute } from '@tanstack/react-router'
import { RotateCcw, Sparkles, TriangleAlert, Zap } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { PageHeader } from '../../components/shared/PageHeader.tsx'
import { PageShell } from '../../components/shared/PageShell.tsx'
import { PrestigePanel } from '../../components/skill-tree/player/PrestigePanel.tsx'
import { SkillTree } from '../../components/skill-tree/player/SkillTree.tsx'
import { useSkillDraft } from '../../components/skill-tree/player/useSkillDraft.ts'
import { ConfirmPopup } from '../../components/team/ConfirmPopup.tsx'
import {
  ActionBar,
  ActionBarDangerButton,
} from '../../components/ui/actionBar.tsx'
import { Button } from '../../components/ui/button.tsx'
import { TOAST_SEVERITY } from '../../constants/ui.constant.ts'
import { useToast } from '../../hooks/useToast.ts'
import {
  useInvestBatch,
  useResetSkills,
  useSkillTree,
} from '../../queries/useSkills.ts'

export const Route = createFileRoute('/_authenticated/skills')({
  component: SkillsPage,
})

function SkillsPage() {
  const { t } = useTranslation('skills')
  const { data: state, isLoading } = useSkillTree()
  const reset = useResetSkills()
  const investBatch = useInvestBatch()
  const draft = useSkillDraft(state)
  const { toast } = useToast()
  const [resetOpen, setResetOpen] = useState(false)

  const handleSave = () => {
    const allocations = Object.entries(draft.pending).map(
      ([nodeId, levels]) => ({ nodeId, levels }),
    )
    if (allocations.length === 0) {
      return
    }
    const count = draft.pendingCount
    investBatch.mutate(allocations, {
      onSuccess: () => {
        draft.clear()
        toast({
          title: t('skills:page.saveSuccessTitle'),
          message: t('skills:page.saveSuccessMessage', { count }),
          severity: TOAST_SEVERITY.SUCCESS,
        })
      },
    })
  }

  const handleUninvest = (nodeId: string) => {
    if (draft.removePoint(nodeId) === 'blocked') {
      toast({
        title: t('skills:page.uninvestBlockedTitle'),
        message: t('skills:page.uninvestBlockedMessage'),
        severity: TOAST_SEVERITY.WARNING,
      })
    }
  }

  if (isLoading || !state) {
    return (
      <PageShell width="wide">
        <p className="py-24 text-center text-text-light">
          {t('skills:page.loading')}
        </p>
      </PageShell>
    )
  }

  const view = draft.effectiveState ?? state

  return (
    <PageShell width="wide">
      <PageHeader
        breadcrumbs={[
          { label: 'Gachapon', to: '/play' },
          { label: t('skills:page.breadcrumb') },
        ]}
        title={t('skills:page.title')}
      />

      <PrestigePanel />

      <SkillTree
        state={view}
        pending={draft.pending}
        onInvest={draft.addPoint}
        onUninvest={handleUninvest}
      />

      <ActionBar className="mx-auto w-full max-w-2xl justify-between shadow-lg max-sm:flex-nowrap max-sm:gap-2 max-sm:text-xs">
        <p className="flex items-center gap-2.5">
          <span className="font-display text-[28px] leading-none font-extrabold text-primary-light tabular-nums">
            {view.skillPoints}
          </span>
          {t('skills:page.toSpend', { count: view.skillPoints })}
        </p>
        <div className="flex items-center gap-2">
          {draft.isDirty ? (
            <>
              <Button
                variant="outline"
                className="h-[38px] rounded-xl"
                onClick={draft.clear}
                disabled={investBatch.isPending}
              >
                {t('skills:page.cancel')}
              </Button>
              <Button
                className="h-[38px] rounded-xl"
                onClick={handleSave}
                disabled={investBatch.isPending}
              >
                {t('skills:page.save', { count: draft.pendingCount })}
              </Button>
            </>
          ) : (
            state.totalInvested > 0 && (
              <ActionBarDangerButton
                className="whitespace-nowrap max-sm:px-3"
                onClick={() => setResetOpen(true)}
                disabled={reset.isPending}
              >
                {t('skills:page.resetButton', { cost: state.resetCost })}
              </ActionBarDangerButton>
            )
          )}
        </div>
      </ActionBar>

      <ConfirmPopup
        open={resetOpen}
        onOpenChange={setResetOpen}
        icon={<RotateCcw className="h-4 w-4" />}
        title={t('skills:page.resetPopup.title')}
        description={
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-border bg-muted/40 p-3">
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-text-light">
                  <Sparkles className="h-3 w-3 text-violet-400" />
                  {t('skills:page.resetPopup.cost')}
                </div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="font-display text-2xl font-extrabold tabular-nums text-text">
                    {state.resetCost}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-text-light">
                    {t('skills:page.resetPopup.dust')}
                  </span>
                </div>
              </div>
              <div className="rounded-xl border border-border bg-muted/40 p-3">
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-text-light">
                  <Zap className="h-3 w-3 text-amber-400" />
                  {t('skills:page.resetPopup.pointsReturned')}
                </div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="font-display text-2xl font-extrabold tabular-nums text-text">
                    {state.totalInvested}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-text-light">
                    {t('skills:page.pointsLabel')}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-text">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              <p className="leading-snug">
                {t('skills:page.resetPopup.warning')}
              </p>
            </div>
          </div>
        }
        confirmLabel={t('skills:page.resetPopup.confirm')}
        onConfirm={() => reset.mutate()}
      />
    </PageShell>
  )
}
