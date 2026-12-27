// Dev seulement : essaie le chaudron et les quatre transmutations sans compte
// ni doublons. Redirigé vers l'accueil en production.
import { createFileRoute, redirect } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'

import { alchemyAudio } from '../components/alchemy/alchemyAudio.ts'
import { Cauldron } from '../components/alchemy/Cauldron.tsx'
import { DuplicatesPanel } from '../components/alchemy/DuplicatesPanel.tsx'
import { TransmuteFx } from '../components/alchemy/TransmuteFx.tsx'
import { TRANSMUTE_TO } from '../components/alchemy/transmute/acts.ts'
import { capsuleAudio } from '../components/machine/capsule/capsuleAudio.ts'
import { RevealGrid } from '../components/machine/reveal/RevealGrid.tsx'
import { PageShell } from '../components/shared/PageShell.tsx'
import { SegmentedControl } from '../components/ui/segmentedControl.tsx'
import {
  ALCHEMY_FROM_RARITIES,
  type AlchemyFromRarity,
  type AlchemyTier,
} from '../constants/alchemy.constant.ts'
import type { PullBatchEntry } from '../constants/gacha.constant.ts'

export const Route = createFileRoute('/dev-alchemy')({
  beforeLoad: () => {
    if (!import.meta.env.DEV) {
      throw redirect({ to: '/' })
    }
  },
  component: DevAlchemy,
})

const COST = 5
const MAX = 10

const tierOf = (fromRarity: AlchemyFromRarity): AlchemyTier => ({
  fromRarity,
  toRarity: TRANSMUTE_TO[fromRarity],
  cost: COST,
  maxTransmutations: MAX,
  candidates: Array.from({ length: 8 }, (_, i) => ({
    userCardId: `${fromRarity}-${i}`,
    cardId: `${fromRarity}-${i}`,
    name: `${fromRarity} ${i + 1}`,
    imageUrl: null,
    rarity: fromRarity,
    element: null,
    setName: 'Dev',
    archetype: 'TANK',
    palier: 0,
    reserved: false,
    reserve: 0,
    available: 9,
  })),
})

function entryOf(tier: AlchemyTier, i: number): PullBatchEntry {
  return {
    card: {
      id: String(i),
      name: tier.toRarity,
      imageUrl: null,
      rarity: tier.toRarity,
      element: 'FIRE',
      archetype: 'MAGE',
      variant: 'NORMAL',
      set: { id: 'dev', name: 'Dev' },
    },
    wasDuplicate: false,
    dustEarned: 0,
    pityCurrent: 0,
    wasFreePull: false,
    wasGoldenBall: false,
    wasBoostGuarantee: false,
  }
}

/** `need` exemplaires répartis sur les cinq premières piles. */
const spread = (tier: AlchemyTier, need: number) => {
  const amounts: Record<string, number> = {}
  for (let i = 0; i < need; i++) {
    const id = tier.candidates[i % Math.min(5, need)].userCardId
    amounts[id] = (amounts[id] ?? 0) + 1
  }
  return amounts
}

function DevAlchemy() {
  const { t } = useTranslation('common')
  const [tier, setTier] = useState(() => tierOf('COMMON'))
  const [count, setCount] = useState(1)
  const [amounts, setAmounts] = useState(() => spread(tier, COST))
  const [playing, setPlaying] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const picked = Object.values(amounts).reduce((s, n) => s + n, 0)
  const chosen = tier.candidates.filter((c) => amounts[c.userCardId])
  // Même liste d'un rendu à l'autre, sinon la révélation repart du début
  const results = useMemo(
    () => Array.from({ length: count }, (_, i) => entryOf(tier, i)),
    [tier, count],
  )
  const reset = (next: AlchemyTier, n: number) => {
    setTier(next)
    setCount(n)
    setAmounts(spread(next, COST * n))
  }

  return (
    <PageShell>
      <SegmentedControl
        options={ALCHEMY_FROM_RARITIES.map((r) => ({
          value: r,
          label: t(`rarity.${TRANSMUTE_TO[r].toLowerCase()}`),
        }))}
        value={tier.fromRarity}
        onChange={(r) => reset(tierOf(r), count)}
      />
      <div className="grid items-start gap-6 min-[960px]:grid-cols-[minmax(0,1fr)_340px]">
        <DuplicatesPanel
          tier={tier}
          amounts={amounts}
          limit={COST * MAX}
          picked={picked}
          onBump={(id, delta) =>
            setAmounts((a) => ({
              ...a,
              [id]: Math.max(0, (a[id] ?? 0) + delta),
            }))
          }
        />
        <Cauldron
          tier={tier}
          chosen={chosen}
          amounts={amounts}
          picked={picked}
          count={count}
          maxCount={MAX}
          pending={playing}
          reduced={false}
          onCountChange={(n) => reset(tier, n)}
          onClear={() => setAmounts({})}
          onTransmute={() => {
            alchemyAudio.setMuted(false)
            alchemyAudio.unlock()
            capsuleAudio.setMuted(false)
            capsuleAudio.unlock()
            setPlaying(true)
          }}
          fx={
            playing && (
              <TransmuteFx
                run={{
                  rarity: TRANSMUTE_TO[tier.fromRarity],
                  count,
                }}
                resolved
                onDone={() => setRevealed(true)}
                onGone={() => setPlaying(false)}
              />
            )
          }
        />
      </div>
      {revealed &&
        createPortal(
          <RevealGrid results={results} onClose={() => setRevealed(false)} />,
          document.body,
        )}
    </PageShell>
  )
}
