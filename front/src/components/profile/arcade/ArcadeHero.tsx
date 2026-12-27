import { Check, Pencil, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { FeaturedCard, UserProfile } from '../../../api/profile.api'
import { useMediaQuery } from '../../../hooks/useMediaQuery.ts'
import {
  DEFAULT_ECONOMY,
  useEconomyConfig,
} from '../../../queries/useEconomyConfig'
import { useUpdateUsernameMutation } from '../../../queries/useProfile'
import { Button } from '../../ui/button'
import { Card, CardTitle } from '../../ui/card'
import { Input } from '../../ui/input'
import { PrestigeBadge } from '../PrestigeBadge.tsx'
import { FeaturedCardsEditorModal } from './FeaturedCardsEditorModal'
import { FeaturedCardsFan } from './FeaturedCardsFan'
import { FoilAvatar } from './FoilAvatar'

type Props = {
  profile: UserProfile
  featuredCards: FeaturedCard[]
  isOwnProfile: boolean
}

const USERNAME_RE = /^[a-zA-Z0-9_]{3,30}$/

export function ArcadeHero({ profile, featuredCards, isOwnProfile }: Props) {
  const { t } = useTranslation('profile')
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingName, setEditingName] = useState(false)
  const [nameDraft, setNameDraft] = useState(profile.username)
  const updateUsername = useUpdateUsernameMutation()
  const isPhone = useMediaQuery('(max-width: 639px)')
  const canSaveName =
    USERNAME_RE.test(nameDraft) && nameDraft !== profile.username

  const startEditName = () => {
    setNameDraft(profile.username)
    setEditingName(true)
  }
  const cancelEditName = () => {
    setNameDraft(profile.username)
    setEditingName(false)
  }
  const submitName = () => {
    if (nameDraft === profile.username) {
      setEditingName(false)
      return
    }
    if (!USERNAME_RE.test(nameDraft)) {
      return
    }
    updateUsername.mutate(nameDraft, { onSuccess: () => setEditingName(false) })
  }
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()
  const isMax = profile.level >= economy.xp.levelCap
  const initials = profile.username[0]?.toUpperCase() ?? '?'
  const joinedYear = new Date(profile.createdAt).getFullYear()

  return (
    <Card className="rounded-3xl p-5 sm:p-8 overflow-visible">
      <div className="grid grid-cols-1 gap-5 sm:gap-8 md:[grid-template-columns:minmax(0,320px)_minmax(0,1fr)]">
        {/* Identity column */}
        <div className="flex min-w-0 items-center gap-4 sm:flex-col sm:items-stretch sm:gap-5">
          <FoilAvatar
            initials={initials}
            isMax={isMax}
            size={isPhone ? 68 : undefined}
          />
          <div className="min-w-0 flex-1">
            <div className="font-mono text-[11px] uppercase tracking-[.2em] text-primary-light">
              {isMax
                ? t('arcadeHero.levelMaxBadge', { year: joinedYear })
                : t('arcadeHero.levelBadge', {
                    level: profile.level,
                    year: joinedYear,
                  })}
            </div>
            {editingName ? (
              <div className="flex items-center gap-2 mt-1">
                <Input
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      submitName()
                    } else if (e.key === 'Escape') {
                      cancelEditName()
                    }
                  }}
                  autoFocus
                  maxLength={30}
                  className="font-display text-2xl font-extrabold"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={submitName}
                  disabled={!canSaveName || updateUsername.isPending}
                  title={t('arcadeHero.saveNameButton')}
                >
                  <Check className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={cancelEditName}
                  title={t('arcadeHero.cancelNameButton')}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="group flex items-center gap-2 mt-1">
                <h1 className="font-display text-[30px] font-extrabold leading-none sm:text-[44px] text-text truncate">
                  {profile.username}
                </h1>
                <PrestigeBadge rank={profile.prestigeRank} />
                {isOwnProfile && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={startEditName}
                    className="text-text-light"
                    title={t('arcadeHero.editNameButton')}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Featured cards column */}
        <div className="relative min-w-0">
          <div className="flex items-baseline justify-between mb-4 gap-2">
            <CardTitle className="text-sm uppercase tracking-wider">
              {t('arcadeHero.featuredCardsTitle')}
            </CardTitle>
            <div className="flex items-center gap-3">
              <span className="font-mono text-[11px] text-text-light hidden md:inline">
                {t('arcadeHero.featuredCardsCountLabel', {
                  count: featuredCards.length,
                })}
              </span>
              {isOwnProfile && (
                <Button
                  variant="pill"
                  size="pill"
                  onClick={() => setEditorOpen(true)}
                >
                  <Pencil size={12} />
                  {t('arcadeHero.editButton')}
                </Button>
              )}
            </div>
          </div>
          <FeaturedCardsFan cards={featuredCards} />
        </div>
      </div>

      {isOwnProfile && (
        <FeaturedCardsEditorModal
          open={editorOpen}
          initialIds={featuredCards.map((c) => c.id)}
          onClose={() => setEditorOpen(false)}
        />
      )}
    </Card>
  )
}
