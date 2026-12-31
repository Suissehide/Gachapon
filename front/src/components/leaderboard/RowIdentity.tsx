import { useTranslation } from 'react-i18next'

import type {
  LeaderboardUserMini,
  TeamEntry,
} from '../../constants/leaderboard.constant'
import { cn } from '../../libs/utils'
import { FoilAvatar } from '../profile/arcade/FoilAvatar'
import { PrestigeBadge } from '../profile/PrestigeBadge'
import { LevelChip } from './LevelChip'
import { MedalRank } from './MedalRank'

type Props = {
  entry: TeamEntry | { rank: number; user: LeaderboardUserMini }
  isMe: boolean
}

/** Fond, bordure et ombre d'une ligne de classement, la mienne en ambre. */
export const leaderRowSurface = (isMe: boolean) =>
  cn(
    'rounded-[16px] border transition-[transform,box-shadow,border-color] duration-200 motion-reduce:transition-none',
    isMe
      ? 'border-[#fcd34d] bg-[linear-gradient(135deg,#fff7ed,#fffdf9)] shadow-[0_2px_0_rgba(245,158,11,0.1),0_14px_30px_-16px_rgba(245,158,11,0.3)]'
      : 'border-[rgba(27,23,38,0.06)] bg-white shadow-[0_2px_0_rgba(27,23,38,0.03),0_10px_24px_-16px_rgba(27,23,38,0.1)] hover:border-[rgba(27,23,38,0.12)]',
  )

/** Les deux premières cases d'une ligne : le rang, puis le joueur ou l'équipe. */
export function RowIdentity({ entry, isMe }: Props) {
  const { t } = useTranslation('leaderboard')
  const name = 'team' in entry ? entry.team.name : entry.user.username
  return (
    <>
      <span className="flex justify-center">
        <MedalRank rank={entry.rank} />
      </span>
      <span className="flex min-w-0 items-center gap-[14px]">
        <FoilAvatar initials={name.slice(0, 1).toUpperCase()} size={42} />
        <span className="flex min-w-0 flex-col gap-[3px]">
          <span className="flex min-w-0 items-center gap-2 text-[16px] font-bold text-[#1b1726]">
            <span className="truncate">{name}</span>
            {'user' in entry && (
              <PrestigeBadge rank={entry.user.prestigeRank} />
            )}
            {isMe && (
              <span className="rounded-full border border-[#fed7aa] bg-[#fff7ed] px-[7px] py-[2px] font-mono text-[10px] font-bold tracking-[0.08em] text-[#d97706]">
                {t('leaderRow.me')}
              </span>
            )}
          </span>
          {'team' in entry ? (
            <span className="font-mono text-[11px] tracking-[0.04em] text-[rgba(27,23,38,0.5)]">
              {t('leaderRow.memberCount', { count: entry.team.memberCount })}
            </span>
          ) : (
            <LevelChip level={entry.user.level} />
          )}
        </span>
      </span>
    </>
  )
}
