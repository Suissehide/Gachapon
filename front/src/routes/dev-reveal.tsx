// TEMPORARY dev-only preview for reveal animations. Not for production — delete
// when the reveal tuning is done. Public route so no auth/backend is needed.
import { createFileRoute } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { CapsuleLayer } from '../components/machine/capsule/CapsuleLayer.tsx'
import { CapsulePrewarm } from '../components/machine/capsule/CapsulePrewarm.tsx'
import {
  CAPSULE_KINDS,
  type CapsuleKind,
  computeTeaseTier,
} from '../components/machine/capsule/capsuleConfig.ts'
import {
  MachineStage,
  type MachineStageHandle,
} from '../components/machine/MachineStage.tsx'
import { RevealGrid } from '../components/machine/reveal/RevealGrid.tsx'
import { Button } from '../components/ui/button.tsx'
import { SegmentedControl } from '../components/ui/segmentedControl.tsx'
import type { PullBatchEntry, PullBatchResult } from '../queries/useGacha.ts'

export const Route = createFileRoute('/dev-reveal')({
  component: DevReveal,
})

const RARITIES = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY'] as const
const VARIANTS = ['NORMAL', 'BRILLIANT', 'HOLOGRAPHIC'] as const

function makeEntry(rarity: string, variant: string): PullBatchEntry {
  return {
    card: {
      id: `${rarity}-${variant}`,
      name: `${rarity} ${variant}`,
      imageUrl: null,
      rarity,
      element: null,
      variant: variant === 'NORMAL' ? null : variant,
      set: { id: 'dev', name: 'Preview' },
    },
    wasDuplicate: false,
    dustEarned: 0,
    pityCurrent: 0,
    wasFreePull: false,
    wasGoldenBall: false,
    wasBoostGuarantee: false,
  }
}

function mix10(): PullBatchEntry[] {
  return [
    makeEntry('COMMON', 'NORMAL'),
    makeEntry('UNCOMMON', 'NORMAL'),
    makeEntry('UNCOMMON', 'BRILLIANT'),
    makeEntry('RARE', 'NORMAL'),
    makeEntry('RARE', 'HOLOGRAPHIC'),
    makeEntry('EPIC', 'NORMAL'),
    makeEntry('EPIC', 'BRILLIANT'),
    makeEntry('LEGENDARY', 'NORMAL'),
    makeEntry('LEGENDARY', 'HOLOGRAPHIC'),
    makeEntry('COMMON', 'BRILLIANT'),
  ]
}

function DevReveal() {
  const { t } = useTranslation(['common', 'gacha'])
  const [kind, setKind] = useState<CapsuleKind>('classic')
  const machineRef = useRef<MachineStageHandle>(null)
  const [preview, setPreview] = useState<{
    results: PullBatchEntry[]
    seq: number
    opened: boolean
  } | null>(null)

  const show = (results: PullBatchEntry[]) =>
    setPreview((p) => ({ results, seq: (p?.seq ?? 0) + 1, opened: false }))

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#0b0a12',
        color: '#fff',
        padding: 24,
        fontFamily: 'sans-serif',
      }}
    >
      <h1 style={{ fontSize: 20, fontWeight: 800, marginBottom: 16 }}>
        {t('common:devReveal.title')}
      </h1>
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <SegmentedControl<CapsuleKind>
          options={CAPSULE_KINDS.map((k) => ({
            value: k,
            label: t(`gacha:page.capsuleNames.${k}`),
          }))}
          value={kind}
          onChange={setKind}
          wrap
        />
        <Button onClick={() => machineRef.current?.startAnimation()}>
          {t('gacha:page.title')}
        </Button>
      </div>
      <div className="float-right h-[440px] w-[440px] rounded-2xl bg-[#fbf8f3]">
        <MachineStage ref={machineRef} capsuleKind={kind} />
      </div>
      <div style={{ display: 'grid', gap: 10 }}>
        {RARITIES.map((r) => (
          <div
            key={r}
            style={{ display: 'flex', gap: 8, alignItems: 'center' }}
          >
            <span style={{ width: 120, fontWeight: 700 }}>{r}</span>
            {VARIANTS.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => show([makeEntry(r, v)])}
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  border: '1px solid #444',
                  background: '#1b1726',
                  color: '#fff',
                  cursor: 'pointer',
                }}
              >
                {v}
              </button>
            ))}
          </div>
        ))}
        <button
          type="button"
          onClick={() => show(mix10())}
          style={{
            marginTop: 8,
            padding: '8px 16px',
            borderRadius: 8,
            border: '1px solid #f59e0b',
            background: '#f59e0b',
            color: '#1b1726',
            fontWeight: 800,
            cursor: 'pointer',
            width: 'fit-content',
          }}
        >
          MIX x10
        </button>
      </div>

      {!preview && <CapsulePrewarm key={kind} kind={kind} />}
      {preview && (
        <div style={{ position: 'fixed', inset: 0, background: '#000' }}>
          <CapsuleLayer
            key={preview.seq}
            active={!preview.opened}
            capsuleKind={kind}
            cardCount={preview.results.length}
            teaseTier={computeTeaseTier({
              pulls: preview.results,
            } as PullBatchResult)}
            onBurst={() =>
              setTimeout(
                () => setPreview((p) => p && { ...p, opened: true }),
                220,
              )
            }
          />
        </div>
      )}

      {preview?.opened && (
        <RevealGrid
          key={preview.seq}
          results={preview.results}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  )
}
