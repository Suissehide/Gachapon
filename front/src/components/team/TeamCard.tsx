// TeamCard — ligne d'équipe de l'écran « Mes équipes ». Reprend
// `docs/design_handoff_equipe/equipe.css` (`.tml-card` et enfants) : grille
// 56px/1fr/200px/auto (le raid passe dessous sur téléphone), toute la ligne cliquable, survol ambré. L'ombre et
// le décalage au survol de la maquette ont été retirés à la demande : le
// survol ne change plus que la couleur de bordure.
//
// `team` vient tel quel de `GET /teams` (`TeamSummary`) : le rôle affiché est
// déjà celui du viewer et déjà traduit côté serveur (`myRoleLabel`) — ne pas
// le recalculer depuis `ownerId`, ça avait fini par afficher un officier
// comme simple membre.
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { TeamSummary } from '../../queries/useTeams.ts'
import { TeamEmblem } from '../shared/TeamEmblem.tsx'

export function TeamCard({ team }: { team: TeamSummary }) {
  const { t } = useTranslation('team')
  return (
    // `block w-full` : même piège que CollectionCard.tsx — un lien est
    // shrink-to-fit par défaut, or la grille ci-dessous n'a aucune colonne
    // qui lui donnerait spontanément une largeur. Sans ça la ligne se replie
    // sur son contenu minimal au lieu de courir sur toute la largeur.
    <Link
      to="/team/$id"
      params={{ id: team.id }}
      className="group grid w-full grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 rounded-[20px] border-[1.5px] border-border bg-card px-4 py-4 transition-colors duration-[.25s] hover:border-primary/40 md:grid-cols-[56px_minmax(0,1fr)_200px_auto] md:gap-5 md:px-5 md:py-[18px]"
    >
      <TeamEmblem
        hue={team.hue}
        letter={team.name[0]?.toUpperCase() ?? '?'}
        size={56}
      />

      <div className="min-w-0">
        <div className="truncate font-display text-[21px] font-extrabold tracking-[-0.02em] text-text">
          {team.name}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-text-light">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-1 font-mono text-[10px] font-bold tracking-[0.1em] text-text-light">
            {t('card.levelBadge', { level: team.level })}
          </span>
          <span>
            {t('card.memberCount', {
              count: team.memberCount,
              max: team.maxMembers,
            })}
          </span>
          <span>·</span>
          <span>{team.myRoleLabel}</span>
        </div>
      </div>

      <div className="min-w-0 max-md:order-last max-md:col-span-full">
        {team.raid ? (
          <>
            <div className="mb-[5px] flex justify-between gap-3 font-mono text-[10px] text-text-light">
              <span className="truncate">{team.raid.bossName}</span>
              <span className="shrink-0">{team.raid.pct} %</span>
            </div>
            <div className="h-[7px] overflow-hidden rounded-[4px] bg-foreground/7">
              <div
                className="h-full rounded-[4px] bg-gradient-to-r from-primary to-destructive"
                style={{ width: `${team.raid.pct}%` }}
              />
            </div>
          </>
        ) : (
          <p className="font-mono text-[10px] text-text-light/60">
            {t('card.noActiveRaid')}
          </p>
        )}
      </div>

      <ChevronRight className="h-[18px] w-[18px] shrink-0 text-text-light/40 transition-colors group-hover:text-text-light" />
    </Link>
  )
}
