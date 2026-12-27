// ContributionsTable — « CONTRIBUTIONS », dernière section de la colonne
// droite de la fiche d'équipe. Reprend `docs/design_handoff_equipe/equipe.css`
// (`.tm-sechead`, `.tm-search`, `.tm-mem-head`, `.tm-mem`, `.tm-av`,
// `.tm-role`, `.tm-contrib-*`, `.tm-num`, `.tm-atk-dots`, `.tm-mem-more`) et
// la composition de `MemberTable` dans `equipe-parts.jsx`.
//
// Cette section n'est PAS dans un panneau blanc : la maquette pose l'en-tête
// et la recherche à même le fond crème, et chaque membre est sa propre carte
// blanche. C'est pour ça qu'on ne trouvera pas d'`ArcadeCard` ici, à la
// différence des deux blocs au-dessus.
//
// Source : `GET /teams/:id/members` (`useTeamMembers`), qui renvoie la table
// ENTIÈRE déjà triée par dégâts décroissants — d'où le « TRIÉ PAR DÉGÂTS »
// de l'en-tête, qui décrit le serveur et n'est pas un contrôle. La recherche
// et le « voir plus » sont donc purement locaux : aucune requête ne part
// quand on tape.
import { Link } from '@tanstack/react-router'
import dayjs from 'dayjs'
import type { TFunction } from 'i18next'
import {
  Crown,
  MoreVertical,
  Search,
  Shield,
  ShieldOff,
  UserMinus,
  Users,
  UserX,
} from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { type CSSProperties, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type {
  TeamMemberRole,
  TeamMemberRoleLabel,
  TeamMemberRow,
} from '../../api/teamProgression.api.ts'
import { currentLocale } from '../../i18n/index.ts'
import { cn, foldForSearch, formatNumber } from '../../libs/utils.ts'
import { useTeamMembers } from '../../queries/useTeamProgression.ts'
import {
  useChangeMemberRole,
  useRemoveMember,
  useTransferOwnership,
} from '../../queries/useTeams.ts'
import { PrestigeBadge } from '../profile/PrestigeBadge.tsx'
import { MemberAvatar } from '../shared/MemberAvatar.tsx'
import { Button } from '../ui/button.tsx'
import {
  DropdownMenuCustomContent,
  DropdownMenuCustomItem,
} from '../ui/dropdownMenu.tsx'
import { Input } from '../ui/input.tsx'
import { listRowVariants } from '../ui/listRow.tsx'
import { SectionLabel } from '../ui/sectionHeading.tsx'
import { ConfirmPopup } from './ConfirmPopup.tsx'

/** Lignes visibles avant le pied « Voir les N autres membres ». */
const VISIBLE_ROWS = 9

/**
 * `useTeamMembers` découpe CÔTÉ CLIENT une réponse qui contient déjà tout
 * l'effectif — le serveur ne pagine pas. Une « page » plus grande que le
 * plafond d'équipe (`team.maxMembers`, 35 aujourd'hui) neutralise donc ce
 * découpage : la recherche et le pli « voir plus » doivent porter sur la
 * totalité, pas sur une page.
 */
const ALL_MEMBERS = 1000

const fr = (n: number) => formatNumber(n, currentLocale())

/**
 * Teintes de `ROLE_COLOR` (handoff `equipe-data.jsx`), tokenisées dans
 * `_colors.css`. La clé est le libellé servi par le serveur (`roleLabel`),
 * pas le rôle brut : « Recrue »/« Recruit » n'existe QUE comme libellé —
 * c'est un MEMBER arrivé depuis moins de `team.recruitDays` jours.
 *
 * `roleLabel` répond dans la locale de la requête (`team-progression-rules.ts`,
 * back) : les 8 valeurs (4 FR + 4 EN, voir `TeamMemberRoleLabel`) doivent
 * toutes résoudre une teinte, sinon la pastille perd sa couleur pour tout
 * lecteur en anglais.
 */
const ROLE_COLOR: Record<TeamMemberRoleLabel, string> = {
  Chef: 'var(--role-owner)',
  Officier: 'var(--role-admin)',
  Membre: 'var(--role-member)',
  Recrue: 'var(--role-recruit)',
  Leader: 'var(--role-owner)',
  Officer: 'var(--role-admin)',
  Member: 'var(--role-member)',
  Recruit: 'var(--role-recruit)',
}

/**
 * `lastSeenAt` est la dernière CONNEXION (`user.lastLoginAt`), pas la
 * dernière activité : impossible d'en tirer un « en ligne » honnête, une
 * session ouverte durant des jours sans nouvelle connexion. On affiche donc
 * la date relative, et on ne réserve la couleur verte de la maquette
 * (`.tm-mem-seen.on`) qu'au seul fait que la donnée soutient réellement :
 * s'être connecté aujourd'hui.
 */
function seenLabel(
  lastSeenAt: string | null,
  t: TFunction<'team'>,
): {
  text: string
  fresh: boolean
} {
  if (lastSeenAt === null) {
    return { text: t('contributions.neverSeen'), fresh: false }
  }
  const at = dayjs(lastSeenAt)
  if (at.isSame(dayjs(), 'day')) {
    return { text: t('contributions.seenToday'), fresh: true }
  }
  return { text: at.fromNow(), fresh: false }
}

/**
 * Grille commune à l'en-tête et aux lignes (`.tm-mem-head`, `.tm-mem`) :
 * 34px / 1.2fr / 108px / 1.6fr / 92px / 96px, gap 16px, plus une colonne
 * d'action de 36px quand le lecteur est chef ou officier.
 *
 * Sous `md`, six colonnes ne tiennent pas : la ligne passe sur trois rangs
 * (identité et menu, barre de dégâts, puis rôle, attaques et points).
 */
function rowGrid(withAction: boolean): string {
  return cn(
    'grid grid-cols-[22px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 md:gap-x-4',
    withAction
      ? 'md:grid-cols-[34px_minmax(150px,1.2fr)_108px_minmax(0,1.6fr)_92px_96px_36px]'
      : 'md:grid-cols-[34px_minmax(150px,1.2fr)_108px_minmax(0,1.6fr)_92px_96px]',
  )
}

/**
 * Ce qu'un lecteur peut faire sur UNE autre ligne. Miroir exact des gardes
 * serveur — `team.domain.ts` refuse tout le reste, et un item qui mène à un
 * 403 est un mur, pas une fonctionnalité :
 *
 * - changer les rôles et transmettre le grade de chef : le CHEF seul ;
 * - exclure : le chef sur n'importe qui, l'officier sur les seuls membres.
 *
 * Le chef lui-même n'est jamais une cible : il ne se rétrograde pas, et il
 * ne s'exclut pas. Sa ligne ne porte donc aucun menu.
 */
function actionsFor(
  viewerRole: TeamMemberRole,
  target: TeamMemberRow,
): { role: boolean; transfer: boolean; remove: boolean } {
  if (target.isMe || target.role === 'OWNER') {
    return { role: false, transfer: false, remove: false }
  }
  if (viewerRole === 'OWNER') {
    return { role: true, transfer: true, remove: true }
  }
  return {
    role: false,
    transfer: false,
    remove: viewerRole === 'ADMIN' && target.role === 'MEMBER',
  }
}

/**
 * Menu d'actions d'une ligne : promotion/rétrogradation, transmission du
 * grade de chef, exclusion. Les deux actions irréversibles passent par une
 * confirmation ; promouvoir et rétrograder n'en ont pas, l'aller-retour
 * coûtant un clic.
 *
 * L'état de confirmation vit ICI et non dans l'item : Radix démonte le
 * contenu du menu à la fermeture, et une `Popup` montée dedans disparaîtrait
 * avec lui au moment même où on la demande.
 */
function MemberActionsMenu({
  member,
  actions,
  onRemove,
  onChangeRole,
  onTransfer,
}: {
  member: TeamMemberRow
  actions: ReturnType<typeof actionsFor>
  onRemove: (userId: string) => void
  onChangeRole: (input: { userId: string; role: 'ADMIN' | 'MEMBER' }) => void
  onTransfer: (userId: string) => void
}) {
  const { t } = useTranslation('team')
  const [confirm, setConfirm] = useState<'remove' | 'transfer' | null>(null)
  const { username } = member.user
  const isOfficer = member.role === 'ADMIN'

  return (
    <>
      {/* `modal={false}` : un menu modal pose `pointer-events: none` sur le
          <body> et le retire à la fermeture. Ouvrir une confirmation DEPUIS
          un item fait courir les deux ensemble, et la boîte de dialogue
          hérite parfois d'une page morte au clic. Ici rien à verrouiller —
          le menu tient sur une ligne. */}
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className="rounded-md border border-border bg-transparent text-foreground/55 hover:bg-foreground/6 hover:text-text"
            title={t('contributions.actionsMenuTitle', { username })}
            aria-label={t('contributions.actionsMenuTitle', { username })}
          >
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenu.Trigger>

        <DropdownMenuCustomContent align="end" className="min-w-[220px]">
          {actions.role && (
            <DropdownMenuCustomItem
              className="gap-2 px-2.5 py-2 text-[13px]"
              onSelect={() =>
                onChangeRole({
                  userId: member.userId,
                  role: isOfficer ? 'MEMBER' : 'ADMIN',
                })
              }
            >
              {isOfficer ? (
                <ShieldOff className="h-4 w-4" />
              ) : (
                <Shield className="h-4 w-4" />
              )}
              {isOfficer
                ? t('contributions.demoteToMember')
                : t('contributions.promoteToOfficer')}
            </DropdownMenuCustomItem>
          )}

          {actions.transfer && (
            <DropdownMenuCustomItem
              className="gap-2 px-2.5 py-2 text-[13px]"
              onSelect={() => setConfirm('transfer')}
            >
              <Crown className="h-4 w-4" />
              {t('contributions.transferLeaderRole')}
            </DropdownMenuCustomItem>
          )}

          {actions.remove && (
            <>
              {(actions.role || actions.transfer) && (
                <DropdownMenu.Separator className="my-1 h-px bg-border" />
              )}
              <DropdownMenuCustomItem
                className="gap-2 px-2.5 py-2 text-[13px] text-destructive hover:bg-destructive/15 hover:text-destructive focus:bg-destructive/15 focus:text-destructive"
                onSelect={() => setConfirm('remove')}
              >
                <UserMinus className="h-4 w-4" />
                {t('contributions.removeFromTeam')}
              </DropdownMenuCustomItem>
            </>
          )}
        </DropdownMenuCustomContent>
      </DropdownMenu.Root>

      <ConfirmPopup
        open={confirm === 'remove'}
        onOpenChange={(open) => !open && setConfirm(null)}
        icon={<UserX className="h-4 w-4" />}
        title={t('contributions.removeConfirmTitle')}
        description={t('contributions.removeConfirmDescription', {
          username,
        })}
        confirmLabel={t('contributions.removeConfirmLabel')}
        onConfirm={() => onRemove(member.userId)}
      />

      <ConfirmPopup
        open={confirm === 'transfer'}
        onOpenChange={(open) => !open && setConfirm(null)}
        icon={<Crown className="h-4 w-4" />}
        title={t('contributions.transferConfirmTitle')}
        description={t('contributions.transferConfirmDescription', {
          username,
        })}
        confirmLabel={t('contributions.transferConfirmLabel')}
        onConfirm={() => onTransfer(member.userId)}
      />
    </>
  )
}

/**
 * Barre de contribution. Un membre à zéro dégât reçoit une piste GRISE
 * PLEINE LARGEUR (`.tm-contrib-bar > div.zero`) et un tiret là où iraient
 * les chiffres — pas une piste vide, qui se lirait comme un rendu raté. Les
 * autres partent d'un plancher de 4 % pour rester visibles à 1 % du meilleur.
 */
function ContributionBar({
  damage,
  best,
  share,
}: {
  damage: number
  best: number
  share: number
}) {
  const { t } = useTranslation('team')
  const zero = damage === 0
  const width = zero ? 100 : Math.max(4, Math.round((damage / best) * 100))

  return (
    <div>
      <div className="mb-[5px] flex justify-between gap-2 font-mono text-[10px] tabular-nums text-foreground/50">
        <span>{zero ? '—' : fr(damage)}</span>
        <span>
          {zero
            ? t('contributions.noAttack')
            : t('contributions.shareOfTotal', { share })}
        </span>
      </div>
      <div className="h-[7px] overflow-hidden rounded-[4px] bg-foreground/7">
        <div
          className={cn(
            'h-full rounded-[4px]',
            zero
              ? 'bg-foreground/12'
              : 'bg-gradient-to-r from-primary to-destructive',
          )}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  )
}

/** `.tm-atk-dots` : une pastille par attaque quotidienne, allumée si restante. */
function AttackDots({ left, perDay }: { left: number; perDay: number }) {
  const { t } = useTranslation('team')
  if (perDay <= 0) {
    return (
      <span className="font-mono text-[10px] tabular-nums text-foreground/45">
        —
      </span>
    )
  }
  const title = t('contributions.attackDotsTitle', { count: left, perDay })
  return (
    // `role="img"` : la rangée de pastilles est UNE image de jauge, pas une
    // liste de puces. C'est ce rôle qui rend `aria-label` valide sur un
    // <span> et qui fait lire « 2 attaques restantes sur 2 » d'un bloc au
    // lieu d'annoncer deux éléments vides.
    <span role="img" className="flex gap-1" title={title} aria-label={title}>
      {Array.from({ length: perDay }, (_, i) => ({
        key: `dot-${i}`,
        filled: i < left,
      })).map(({ key, filled }) => (
        <i
          key={key}
          className={cn(
            'h-2 w-2 rounded-full',
            filled ? 'bg-primary' : 'bg-foreground/12',
          )}
        />
      ))}
    </span>
  )
}

function MemberRow({
  member,
  index,
  best,
  total,
  attacksPerDay,
  viewerRole,
  onRemove,
  onChangeRole,
  onTransfer,
}: {
  member: TeamMemberRow
  index: number
  best: number
  total: number
  attacksPerDay: number
  /** `null` pour un membre simple : aucune colonne d'action ne lui est servie. */
  viewerRole: TeamMemberRole | null
  onRemove: (userId: string) => void
  onChangeRole: (input: { userId: string; role: 'ADMIN' | 'MEMBER' }) => void
  onTransfer: (userId: string) => void
}) {
  const { t } = useTranslation('team')
  const seen = seenLabel(member.lastSeenAt, t)
  const share = total > 0 ? Math.round((member.raidDamage / total) * 100) : 0
  const actions = viewerRole
    ? actionsFor(viewerRole, member)
    : { role: false, transfer: false, remove: false }
  // Un menu vide serait un bouton qui ne fait rien : sur sa propre ligne, sur
  // celle du chef, ou pour un officier face à un autre officier.
  const hasActions = actions.role || actions.transfer || actions.remove

  return (
    <li
      className={cn(
        rowGrid(viewerRole !== null),
        listRowVariants({ tone: member.isMe ? 'mine' : 'default' }),
      )}
    >
      <span className="text-center font-mono text-xs font-bold tabular-nums text-foreground/40">
        {member.rank}
      </span>

      <div className="flex min-w-0 items-center gap-[11px]">
        <MemberAvatar
          letter={member.user.username[0]?.toUpperCase() ?? '?'}
          index={index}
        />
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-1.5">
            <Link
              to="/profile/$username"
              params={{ username: member.user.username }}
              className="block truncate text-[15px] font-bold text-text hover:text-primary-dark"
            >
              {member.user.username}
              {member.isMe && t('contributions.you')}
            </Link>
            <PrestigeBadge rank={member.user.prestigeRank} />
          </div>
          <div
            className={cn(
              'truncate text-[11px]',
              seen.fresh ? 'text-success' : 'text-foreground/45',
            )}
          >
            {t('contributions.levelAndSeen', {
              level: member.level,
              seen: seen.text,
            })}
          </div>
        </div>
      </div>

      <span
        className={cn(
          'inline-flex items-center gap-1.5 max-md:col-start-2 max-md:row-start-3 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--rc)]',
        )}
        style={{ '--rc': ROLE_COLOR[member.roleLabel] } as CSSProperties}
      >
        <i className="h-1.5 w-1.5 rounded-full bg-[var(--rc)]" />
        {member.roleLabel}
      </span>

      <div className="min-w-0 max-md:col-span-2 max-md:col-start-2 max-md:row-start-2">
        <ContributionBar damage={member.raidDamage} best={best} share={share} />
      </div>

      <div className="max-md:col-start-3 max-md:row-start-3 max-md:flex max-md:items-baseline max-md:gap-1 md:text-right">
        <span className="block font-display text-lg font-extrabold tabular-nums text-text">
          {fr(member.weekPoints)}
        </span>
        <span className="block font-mono text-[9px] font-semibold tracking-[0.12em] text-foreground/45">
          {t('contributions.weeklyPointsUnit')}
        </span>
      </div>

      <div className="flex max-md:col-start-2 max-md:row-start-3 max-md:justify-self-end md:justify-end">
        <AttackDots left={member.raidAttacksLeft} perDay={attacksPerDay} />
      </div>

      {viewerRole !== null && (
        <div className="flex max-md:col-start-3 max-md:row-start-1 max-md:justify-self-end md:justify-end">
          {hasActions && (
            <MemberActionsMenu
              member={member}
              actions={actions}
              onRemove={onRemove}
              onChangeRole={onChangeRole}
              onTransfer={onTransfer}
            />
          )}
        </div>
      )}
    </li>
  )
}

/**
 * Corps de la table : en-tête de colonnes, lignes, pied « voir plus ».
 * Extrait du composant principal pour ne pas empiler dans une seule fonction
 * les quatre états de chargement et les deux états de pli — même parti pris
 * que l’historique réglé de `components/team/wagers/`.
 */
function Roster({
  rows,
  best,
  totalDamage,
  attacksPerDay,
  viewerRole,
  onRemove,
  onChangeRole,
  onTransfer,
  searchTerm,
  hidden,
  expanded,
  onToggleExpanded,
}: {
  rows: TeamMemberRow[]
  best: number
  totalDamage: number
  attacksPerDay: number
  viewerRole: TeamMemberRole | null
  onRemove: (userId: string) => void
  onChangeRole: (input: { userId: string; role: 'ADMIN' | 'MEMBER' }) => void
  onTransfer: (userId: string) => void
  /** Recherche en cours, déjà rognée. Vide = liste complète. */
  searchTerm: string
  hidden: number
  expanded: boolean
  onToggleExpanded: () => void
}) {
  const { t } = useTranslation('team')
  if (rows.length === 0) {
    return (
      <p className="text-[12.5px] leading-[1.5] text-foreground/55">
        {t('contributions.noSearchResults', { search: searchTerm })}
      </p>
    )
  }

  return (
    <>
      {/* `.tm-mem-head` — masqué sous `md`, où les lignes s'empilent et où
          des en-têtes de colonnes ne désigneraient plus rien. */}
      <div
        className={cn(
          rowGrid(viewerRole !== null),
          'hidden px-[18px] pb-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-foreground/45 md:grid',
        )}
      >
        <span className="text-center">#</span>
        <span>{t('contributions.columnPlayer')}</span>
        <span>{t('contributions.columnRole')}</span>
        <span>{t('contributions.columnRaidDamage')}</span>
        <span className="text-right">
          {t('contributions.columnWeeklyPoints')}
        </span>
        <span className="text-right">{t('contributions.columnAttacks')}</span>
        {viewerRole !== null && <span />}
      </div>

      <ul className="flex flex-col gap-2">
        {rows.map((member) => (
          <MemberRow
            key={member.id}
            member={member}
            // La teinte de l'avatar suit le RANG servi par le serveur, pas la
            // position dans la liste filtrée : sans ça, taper une lettre
            // repeindrait tous les avatars.
            index={member.rank}
            best={best}
            total={totalDamage}
            attacksPerDay={attacksPerDay}
            viewerRole={viewerRole}
            onRemove={onRemove}
            onChangeRole={onChangeRole}
            onTransfer={onTransfer}
          />
        ))}
      </ul>

      {/* `.tm-mem-more` — la variante `dashed` du bouton porte déjà bordure
          pointillée, encre atténuée et survol ambré. Absent pendant une
          recherche : elle affiche déjà tous ses résultats. */}
      {searchTerm === '' && (hidden > 0 || expanded) && (
        <Button
          variant="dashed"
          onClick={onToggleExpanded}
          className="mt-2.5 h-auto w-full rounded-[14px] py-3 font-mono text-[11px] uppercase tracking-[0.12em]"
        >
          <Users className="h-3.5 w-3.5" />
          {expanded
            ? t('contributions.collapse')
            : t('contributions.showMoreMembers', { count: hidden })}
        </Button>
      )}
    </>
  )
}

export function ContributionsTable({
  teamId,
  myRole,
}: {
  teamId: string
  /**
   * Rôle du LECTEUR dans cette équipe. La colonne d'action n'est servie
   * qu'au chef et aux officiers — ce sont les deux seuls rôles auxquels le
   * serveur accorde quoi que ce soit sur une autre ligne.
   */
  myRole: TeamMemberRole | undefined
}) {
  const { t } = useTranslation('team')
  // Pagination serveur inutile : `useTeamMembers` reçoit la table entière.
  // On demande une page assez grande pour tout couvrir (plafond serveur :
  // `team.maxMembers`) et on découpe nous-mêmes, la recherche devant porter
  // sur la totalité de l'effectif et non sur la page affichée.
  const {
    members,
    total,
    attacksPerDay = 0,
    isLoading,
    isError,
  } = useTeamMembers(teamId, 1, ALL_MEMBERS)
  const { mutate: remove } = useRemoveMember(teamId)
  const { mutate: changeRole } = useChangeMemberRole(teamId)
  const { mutate: transfer } = useTransferOwnership(teamId)
  const viewerRole = myRole === 'OWNER' || myRole === 'ADMIN' ? myRole : null
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState(false)

  const filtered = useMemo(() => {
    const q = foldForSearch(search.trim())
    return q === ''
      ? members
      : members.filter((m) => foldForSearch(m.user.username).includes(q))
  }, [members, search])

  // Référence des barres et des parts : le meilleur score et la somme des
  // dégâts de TOUT l'effectif, jamais de la seule page visible — sinon les
  // pourcentages changeraient en dépliant la liste ou en tapant une lettre.
  const best = Math.max(1, ...members.map((m) => m.raidDamage))
  const totalDamage = members.reduce((sum, m) => sum + m.raidDamage, 0)

  // Une recherche affiche tous ses résultats : replier la liste filtrée
  // cacherait précisément ce qu'on cherche.
  const searching = search.trim() !== ''
  const shown =
    searching || expanded ? filtered : filtered.slice(0, VISIBLE_ROWS)
  const hidden = filtered.length - shown.length

  return (
    <section>
      {/* `.tm-sechead` */}
      <div className="mb-3 flex items-center justify-between gap-3">
        <SectionLabel as="h2">{t('contributions.title')}</SectionLabel>
        <SectionLabel className="shrink-0">
          {t('contributions.sortedByDamage')}
        </SectionLabel>
      </div>

      {/* `.tm-search` : 12/16 de padding, radius 14, bordure 1,5 px. */}
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/45" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('contributions.searchPlaceholder')}
          aria-label={t('contributions.searchAriaLabel')}
          className="h-auto rounded-[14px] border-[1.5px] py-3 pl-11 pr-4 text-sm"
        />
      </div>

      {isLoading ? (
        <p className="font-mono text-[10px] tracking-[0.06em] text-foreground/45">
          {t('contributions.loading')}
        </p>
      ) : isError ? (
        <p className="text-sm text-destructive">
          {t('contributions.loadError')}
        </p>
      ) : total === 0 ? (
        <p className="text-[12.5px] leading-[1.5] text-foreground/55">
          {t('contributions.empty')}
        </p>
      ) : (
        <Roster
          rows={shown}
          best={best}
          totalDamage={totalDamage}
          attacksPerDay={attacksPerDay}
          viewerRole={viewerRole}
          onRemove={remove}
          onChangeRole={changeRole}
          onTransfer={transfer}
          searchTerm={search.trim()}
          hidden={hidden}
          expanded={expanded}
          onToggleExpanded={() => setExpanded((v) => !v)}
        />
      )}
    </section>
  )
}
