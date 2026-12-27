// PerkInvestPopup — dépense d'un point de bonus d'équipe. Non designé dans le
// handoff (la maquette montre l'arbre en lecture seule) : construit sur la
// primitive `ui/popup.tsx`, comme `CreateTeamPopup` et `InviteMemberPopup`.
//
// RÈGLE ABSOLUE DE CETTE PAGE — aucune commande désactivée muette. Chaque
// bouton « Investir » grisé est doublé d'un libellé français qui dit
// POURQUOI il l'est (bonus verrouillé, rang au maximum, plus aucun point),
// et le déclencheur lui-même disparaît plutôt que de s'afficher grisé quand
// il n'y a rien à dépenser.
import type { TFunction } from 'i18next'
import { ArrowRight, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { TeamPerkState } from '../../api/teamProgression.api.ts'
import {
  PERK_META,
  perkDescription,
  perkEffectAt,
  perkValue,
} from '../../constants/teamPerks.constant.ts'
import {
  DEFAULT_ECONOMY,
  useEconomyConfig,
} from '../../queries/useEconomyConfig.ts'
import { useSpendPerk } from '../../queries/useTeamProgression.ts'
import { Button } from '../ui/button.tsx'
import {
  Popup,
  PopupBody,
  PopupContent,
  PopupFooter,
  PopupHeader,
  PopupTitle,
  PopupTrigger,
} from '../ui/popup.tsx'

type PerkInvestPopupProps = {
  teamId: string
  perks: TeamPerkState[]
  perkPoints: number
}

/**
 * Raison de blocage d'un bonus, ou `null` s'il est investissable.
 * L'ordre compte : un bonus verrouillé le reste même quand l'équipe a des
 * points, et le manque de points ne se dit qu'en dernier — c'est la seule
 * raison qui disparaîtra toute seule au prochain niveau.
 */
function blockedReason(
  perk: TeamPerkState,
  perkPoints: number,
  t: TFunction<'team'>,
): string | null {
  if (!perk.unlocked) {
    return t('perkInvest.lockedUntilLevel', { level: perk.unlockLevel })
  }
  if (perk.rank >= perk.maxRank) {
    return t('perkInvest.maxRankReached')
  }
  if (perkPoints <= 0) {
    return t('perkInvest.noPointsAvailable')
  }
  return null
}

export function PerkInvestPopup({
  teamId,
  perks,
  perkPoints,
}: PerkInvestPopupProps) {
  const { t } = useTranslation('team')
  const [open, setOpen] = useState(false)
  // L'effet par rang vient de la config serveur : le coder en dur ferait
  // mentir le « après » au premier ajustement d'équilibrage.
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()
  const perkConfig = economy.team.perks
  const {
    mutate: spend,
    isPending,
    variables: pendingKey,
  } = useSpendPerk(teamId)

  // Le déclencheur demande DEUX conditions, pas une : des points en main, et
  // au moins un bonus capable d'en prendre un. Une équipe qui a rempli ses
  // vingt rangs n'ouvre plus une modale dont les quatre rangées disent
  // « rang maximum atteint » — c'est la commande morte que cette page
  // s'interdit partout ailleurs. Le serveur ne crédite plus de point
  // au-delà de la capacité (`grantablePerkPoints`) ; cette garde couvre les
  // équipes qui en avaient déjà accumulé avant.
  const hasRoom = perks.some((perk) => perk.rank < perk.maxRank)

  return (
    <Popup open={open} onOpenChange={setOpen}>
      {perkPoints > 0 && hasRoom ? (
        <PopupTrigger
          variant="default"
          className="mt-3 h-auto w-full rounded-lg px-[18px] py-[11px] text-sm font-bold"
        >
          <Sparkles className="h-4 w-4" />
          {t('perkInvest.investPoints', { count: perkPoints })}
        </PopupTrigger>
      ) : hasRoom ? null : (
        // Une équipe sans point en main ne lit rien : l'absence du bouton dit
        // déjà tout. Seul le plafond mérite une phrase, parce que lui ne se
        // lèvera jamais et qu'il explique pourquoi les points cessent d'arriver.
        <p className="mt-3 text-center font-mono text-[10px] leading-[1.5] tracking-[0.06em] text-foreground/45">
          {t('perkInvest.allMaxed')}
        </p>
      )}

      <PopupContent size="lg">
        <PopupHeader>
          <PopupTitle
            icon={<Sparkles className="h-4 w-4" />}
            subtitle={t('perkInvest.subtitle')}
          >
            {t('perkInvest.title')}
          </PopupTitle>
        </PopupHeader>

        <PopupBody className="flex flex-col gap-2.5">
          {perks.map((perk) => {
            const meta = PERK_META[perk.key]
            const { Icon } = meta
            const thisPending = isPending && pendingKey === perk.key
            // Un investissement en cours grise TOUTES les rangées (le serveur
            // n'a pas encore décompté le point). Sans cette seconde branche,
            // les trois autres boutons deviendraient des boutons gris muets
            // le temps de l'aller-retour — exactement ce que cette page
            // s'interdit.
            const reason =
              blockedReason(perk, perkPoints, t) ??
              (isPending && !thisPending
                ? t('perkInvest.pendingElsewhere')
                : null)

            return (
              <div
                key={perk.key}
                className="flex items-start gap-3 rounded-xl border border-border bg-card p-3 max-sm:flex-wrap"
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px] text-white"
                  style={{ background: meta.color }}
                >
                  <Icon className="h-4 w-4" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="truncate font-display text-sm font-extrabold text-text">
                      {meta.name}
                    </span>
                    <span className="ml-auto shrink-0 font-mono text-[10px] tracking-[0.18em] text-foreground/50">
                      {perk.rank}/{perk.maxRank}
                    </span>
                  </div>
                  <p className="mt-1 text-[11.5px] leading-[1.45] text-foreground/60">
                    {perkDescription(perk)}
                  </p>
                  {/* Ce que ce point CHANGE, chiffré : la phrase au-dessus dit
                      la règle, cette ligne dit le gain. Masquée quand le rang
                      ne peut plus monter — un « après » identique à l'« avant »
                      n'apprend rien, et sur un bonus au maximum il mentirait.

                      L'après se calcule ici (`perkEffectAt`) plutôt que de
                      s'attendre du serveur : c'est une multiplication, et un
                      aller-retour par rangée pour l'obtenir serait absurde. */}
                  {perk.rank < perk.maxRank && (
                    <p className="mt-1.5 flex items-center gap-1.5 font-mono text-[10px] tracking-[0.06em]">
                      <span className="text-foreground/45">
                        {perkValue(perk.key, perk.effect)}
                      </span>
                      <ArrowRight className="h-3 w-3 text-foreground/35" />
                      <span className="font-display text-xs font-extrabold not-italic tabular-nums text-primary-dark">
                        {perkValue(
                          perk.key,
                          perkEffectAt(
                            perk.key,
                            perk.rank + 1,
                            perkConfig[perk.key].perRank,
                            perk.maxRank,
                          ),
                        )}
                      </span>
                    </p>
                  )}
                </div>

                <div className="flex w-[150px] shrink-0 flex-col items-end gap-1 max-sm:w-full max-sm:items-stretch">
                  <Button
                    type="button"
                    size="sm"
                    className="max-sm:h-10"
                    disabled={reason !== null || isPending}
                    onClick={() => spend(perk.key)}
                  >
                    {thisPending
                      ? t('perkInvest.investing')
                      : t('perkInvest.investButton')}
                  </Button>
                  {reason && (
                    <span className="text-right text-[10px] max-sm:text-center leading-[1.3] text-text-light">
                      {reason}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </PopupBody>

        <PopupFooter className="items-center justify-between">
          <span className="font-mono text-[10px] tracking-[0.12em] text-foreground/50">
            {t('perkInvest.remainingPoints', { count: perkPoints })}
          </span>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
          >
            {t('perkInvest.close')}
          </Button>
        </PopupFooter>
      </PopupContent>
    </Popup>
  )
}
