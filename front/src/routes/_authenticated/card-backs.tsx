import { createFileRoute, Link } from '@tanstack/react-router'
import { type ReactNode, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  CardBackGrid,
  CardBackTile,
} from '../../components/cardBacks/CardBackTile.tsx'
import { ArcadeCard } from '../../components/shared/ArcadeCard.tsx'
import { PageHeader } from '../../components/shared/PageHeader.tsx'
import { PageShell } from '../../components/shared/PageShell.tsx'
import { Button } from '../../components/ui/button.tsx'
import { PanelTitle } from '../../components/ui/sectionHeading.tsx'
import {
  useCardBacks,
  useMarkCardBacksSeen,
  useSelectCardBack,
} from '../../queries/useCardBacks.ts'

export const Route = createFileRoute('/_authenticated/card-backs')({
  component: CardBacksPage,
})

/**
 * Dos nouveaux à l'arrivée : l'étiquette reste affichée le temps de la visite,
 * ou jusqu'au clic sur le dos.
 */
function useNewBacks() {
  const { data } = useCardBacks()
  const { mutate: markSeen } = useMarkCardBacksSeen()
  const [codes, setCodes] = useState<ReadonlySet<string>>(new Set())
  useEffect(() => {
    const fresh = data?.backs.filter((back) => back.isNew) ?? []
    if (fresh.length > 0) {
      setCodes((prev) => new Set([...prev, ...fresh.map((b) => b.code)]))
      markSeen()
    }
  }, [data, markSeen])
  const dismiss = (code: string) =>
    setCodes((prev) => new Set([...prev].filter((c) => c !== code)))
  return { codes, dismiss }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <ArcadeCard>
      <PanelTitle className="mb-5">{title}</PanelTitle>
      <CardBackGrid>{children}</CardBackGrid>
    </ArcadeCard>
  )
}

function CardBacksPage() {
  const { t } = useTranslation('cardBacks')
  const { data } = useCardBacks()
  const { mutate: select, isPending } = useSelectCardBack()
  const { codes: newCodes, dismiss } = useNewBacks()

  const backs = data?.backs ?? []
  const owned = backs.filter((back) => back.owned)
  const forSale = backs.filter((back) => !back.owned && back.source === 'SHOP')
  const locked = backs.filter((back) => !back.owned && back.source !== 'SHOP')

  const pick = (code: string | null) => {
    if (code !== null && newCodes.has(code)) {
      dismiss(code)
    }
    if (!isPending && code !== data?.selected) {
      select(code)
    }
  }

  return (
    <PageShell>
      <PageHeader
        breadcrumbs={[
          { label: 'Gachapon', to: '/play' },
          { label: t('collection'), to: '/collection' },
          { label: t('title') },
        ]}
        title={t('title')}
        subtitle={t('subtitle')}
      />
      {data ? (
        <>
          <Section
            title={t('owned', { count: owned.length, total: backs.length })}
          >
            <CardBackTile
              code={null}
              name={t('base')}
              hint={t('baseHint')}
              selected={data.selected === null}
              onSelect={() => pick(null)}
            />
            {owned.map((back) => (
              <CardBackTile
                key={back.code}
                code={back.code}
                name={back.name}
                selected={data.selected === back.code}
                isNew={newCodes.has(back.code)}
                onSelect={() => pick(back.code)}
              />
            ))}
          </Section>
          {forSale.length > 0 && (
            <Section title={t('forSale')}>
              {forSale.map((back) => (
                <CardBackTile
                  key={back.code}
                  code={back.code}
                  name={back.name}
                  action={
                    <Button asChild variant="outline" size="sm">
                      <Link to="/shop" search={{ tab: 'cards' }}>
                        {t('goToShop')}
                      </Link>
                    </Button>
                  }
                />
              ))}
            </Section>
          )}
          {locked.length > 0 && (
            <Section title={t('locked')}>
              {locked.map((back) => (
                <CardBackTile
                  key={back.code}
                  code={back.code}
                  name={back.name}
                  hint={back.hint}
                  progress={back.progress}
                  locked
                />
              ))}
            </Section>
          )}
        </>
      ) : (
        <ArcadeCard className="flex h-48 items-center justify-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </ArcadeCard>
      )}
    </PageShell>
  )
}
