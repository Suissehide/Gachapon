// TEMPORARY dev-only preview for reveal animations. Not for production — delete
// when the reveal tuning is done. Public route so no auth/backend is needed.
import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { CapsuleLayer } from '../components/machine/capsule/CapsuleLayer.tsx'
import { CapsulePrewarm } from '../components/machine/capsule/CapsulePrewarm.tsx'
import { capsuleAudio } from '../components/machine/capsule/capsuleAudio.ts'
import {
  CAPSULE_KINDS,
  type CapsuleKind,
  computeTeaseTier,
} from '../components/machine/capsule/capsuleConfig.ts'
import {
  MachineStage,
  type MachineStageHandle,
} from '../components/machine/MachineStage.tsx'
import {
  MACHINE_IDS,
  MACHINE_REGISTRY,
  type MachineId,
} from '../components/machine/machineRegistry.ts'
import { PullRecap } from '../components/machine/reveal/PullRecap.tsx'
import { RevealGrid } from '../components/machine/reveal/RevealGrid.tsx'
import { Button } from '../components/ui/button.tsx'
import { SegmentedControl } from '../components/ui/segmentedControl.tsx'
import {
  BULK_PULL_CHUNK,
  type PullBatchEntry,
  type PullBatchResult,
} from '../queries/useGacha.ts'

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

const BULK_COUNT = 100
// Attente d'un lot, le temps qu'un vrai serveur mettrait à répondre
const BATCH_MS = 450

// Un tirage rapide plausible : surtout des doublons, quelques nouveautés et
// vernis, une seule légendaire
function bulk(): PullBatchEntry[] {
  const legendary = Math.floor(Math.random() * BULK_COUNT)
  return Array.from({ length: BULK_COUNT }, (_, i) => {
    const roll = Math.random()
    const rarity =
      i === legendary
        ? 'LEGENDARY'
        : (['EPIC', 'RARE', 'UNCOMMON', 'COMMON'][
            [0.03, 0.13, 0.4, 1].findIndex((limit) => roll < limit)
          ] ?? 'COMMON')
    const variant = Math.random() < 0.04 ? 'BRILLIANT' : 'NORMAL'
    const entry = makeEntry(rarity, variant)
    const copy = Math.floor(Math.random() * 14)
    return {
      ...entry,
      card: {
        ...entry.card,
        id: `${rarity}-${copy}`,
        name: `${rarity} ${copy + 1}`,
      },
      wasDuplicate: Math.random() > 0.12,
      newFinish: variant === 'BRILLIANT',
    }
  })
}

function DevReveal() {
  const { t } = useTranslation(['common', 'gacha'])
  const [kind, setKind] = useState<CapsuleKind>('classic')
  const [machine, setMachine] = useState<MachineId>('gashapon')
  // La machine se remonte à neuf une fois la capsule partie
  const [machineRun, setMachineRun] = useState(0)
  const machineRef = useRef<MachineStageHandle>(null)
  const [preview, setPreview] = useState<{
    results: PullBatchEntry[]
    seq: number
    opened: boolean
    /** Tirage rapide : cartes déjà versées ; la capsule attend les autres */
    drawn: number
  } | null>(null)

  const show = (results: PullBatchEntry[], drawn = results.length) =>
    setPreview((p) => ({
      results,
      drawn,
      seq: (p?.seq ?? 0) + 1,
      opened: false,
    }))

  const waiting = !!preview && preview.drawn < preview.results.length
  const drawn = preview?.drawn
  useEffect(() => {
    if (!waiting || drawn === undefined) {
      return
    }
    const timer = setTimeout(() => {
      capsuleAudio.tick((drawn + BULK_PULL_CHUNK) / BULK_COUNT)
      setPreview((p) => p && { ...p, drawn: p.drawn + BULK_PULL_CHUNK })
    }, BATCH_MS)
    return () => clearTimeout(timer)
  }, [waiting, drawn])
  const isBulk = preview?.results.length === BULK_COUNT

  const pull = async () => {
    await machineRef.current?.startAnimation()
    const rarity = RARITIES[Math.floor(Math.random() * RARITIES.length)]
    show([makeEntry(rarity, 'NORMAL')])
    setMachineRun((n) => n + 1)
  }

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
        <SegmentedControl<MachineId>
          options={MACHINE_IDS.map((id) => ({
            value: id,
            label: MACHINE_REGISTRY[id].name,
          }))}
          value={machine}
          onChange={setMachine}
          wrap
        />
        <SegmentedControl<CapsuleKind>
          options={CAPSULE_KINDS.map((k) => ({
            value: k,
            label: t(`gacha:page.capsuleNames.${k}`),
          }))}
          value={kind}
          onChange={setKind}
          wrap
        />
        <Button onClick={pull}>{t('gacha:page.title')}</Button>
      </div>
      <div className="mb-4 aspect-square w-full md:float-right max-w-[440px] rounded-2xl bg-[#fbf8f3]">
        <MachineStage
          key={machineRun}
          ref={machineRef}
          machine={machine}
          capsuleKind={kind}
        />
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
        <Button className="w-fit" onClick={() => show(bulk(), 0)}>
          {t('gacha:page.bulkPull', { count: BULK_COUNT })}
        </Button>
      </div>

      {!preview && <CapsulePrewarm key={kind} kind={kind} />}
      {preview && (
        <div style={{ position: 'fixed', inset: 0, background: '#000' }}>
          <CapsuleLayer
            key={preview.seq}
            active={!preview.opened}
            toRecap={isBulk}
            capsuleKind={kind}
            cardCount={preview.results.length}
            teaseTier={
              waiting
                ? null
                : computeTeaseTier({
                    pulls: preview.results,
                  } as PullBatchResult)
            }
            onBurst={() =>
              setTimeout(
                () => setPreview((p) => p && { ...p, opened: true }),
                220,
              )
            }
          />
        </div>
      )}

      {preview?.opened && isBulk && (
        <div className="fixed inset-0">
          <PullRecap
            key={preview.seq}
            pulls={preview.results}
            onClose={() => setPreview(null)}
          />
        </div>
      )}
      {preview?.opened && !isBulk && (
        <RevealGrid
          key={preview.seq}
          results={preview.results}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  )
}
