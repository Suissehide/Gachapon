import { createFileRoute, Link } from '@tanstack/react-router'
import type { TFunction } from 'i18next'
import {
  ArrowRight,
  Coins,
  Shield,
  Sparkles,
  Star,
  Swords,
  Trophy,
} from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { TeamUnit } from '../../api/combat.api.ts'
import type {
  TowerBattleResult,
  TowerFloorView,
  TowerSummary,
  TowerSweepResult,
} from '../../api/tower.api.ts'
import {
  BattlePrepModal,
  FarmDropPills,
  MultiRunActions,
  RewardPill,
} from '../../components/battle/BattlePrepModal.tsx'
import { ElementGuidePopup } from '../../components/battle/ElementGuidePopup.tsx'
import { BattlePrep } from '../../components/battle/grid/BattlePrep.tsx'
import { GridBattle } from '../../components/battle/grid/GridBattle.tsx'
import {
  DustLootTile,
  EnergyLootTile,
  FarmResultPopup,
  LootGrid,
  RESULT_BADGE_LOSS,
  RESULT_BADGE_WIN,
  ResultBadge,
  ResultPanel,
  RewardTile,
  XP_TONE,
} from '../../components/battle/resultKit.tsx'
import { TeamDock } from '../../components/battle/TeamDock.tsx'
import { SLOT_LABELS } from '../../components/collection/EquipmentSlotsPanel.tsx'
import { EquipmentDropReward } from '../../components/equipment/EquipmentDropCard.tsx'
import { InfoButton } from '../../components/shared/InfoButton.tsx'
import { PageHeader } from '../../components/shared/PageHeader.tsx'
import { PageShell } from '../../components/shared/PageShell.tsx'
import { TeamEditorPopup } from '../../components/team/TeamEditorPopup.tsx'
import { TowerClimb } from '../../components/tower/TowerClimb.tsx'
import { Button } from '../../components/ui/button.tsx'
import { Popup, PopupContent } from '../../components/ui/popup.tsx'
import type { CardElement } from '../../constants/card.constant.ts'
import { ELEMENT_LABELS } from '../../constants/card.constant.ts'
import { towerTeamKey } from '../../constants/combatTeam.constant.ts'
import { useLevelUpCelebration } from '../../hooks/useLevelUpCelebration.ts'
import { RARITY_COLOR_VAR, RARITY_LABEL_FR } from '../../libs/rarity.ts'
import { useCombatPoints } from '../../queries/useCombatPoints.ts'
import { useCombatTeam } from '../../queries/useCombatTeam.ts'
import {
  useTower,
  useTowerBattle,
  useTowerSweep,
  useTowers,
} from '../../queries/useTower.ts'

export const Route = createFileRoute('/_authenticated/tower_/$element')({
  component: TowerFloorsPage,
})

function TowerFloorsPage() {
  const { t } = useTranslation('combat')
  // L'URL porte l'élément en minuscules ; l'API attend la valeur d'enum.
  const { element: elementParam } = Route.useParams()
  const element = elementParam.toUpperCase()

  const towers = useTowers()
  const tower = useTower(element)
  const combatPoints = useCombatPoints()
  const teamKey = towerTeamKey(element)
  const team = useCombatTeam(teamKey)
  const battle = useTowerBattle()
  const sweep = useTowerSweep()
  const celebrateLevelUp = useLevelUpCelebration()

  const [editorOpen, setEditorOpen] = useState(false)
  const [elementsOpen, setElementsOpen] = useState(false)
  // Étage dont un farm interrompu a ouvert l'éditeur : on y revient à sa
  // fermeture.
  const [prepBeforeEditor, setPrepBeforeEditor] =
    useState<TowerFloorView | null>(null)
  // Étage en cours de placement : le plateau remplace l'ascension.
  const [placing, setPlacing] = useState<number | null>(null)
  const [result, setResult] = useState<TowerBattleResult | null>(null)
  // Le combat se joue d'abord en animation (comme la campagne), et seulement
  // ensuite la fenêtre de résultat s'ouvre. `sceneDone` sépare les deux temps.
  const [sceneDone, setSceneDone] = useState(false)
  // Étage en préparation : cliquer « Combattre » ouvre d'abord un aperçu
  // équipe / ennemis, comme la campagne, plutôt que de lancer le combat sec.
  const [prep, setPrep] = useState<TowerFloorView | null>(null)
  // Résultat d'un combat multiple. Pas de `sceneDone` ici : la fenêtre s'ouvre
  // dès la réponse et joue elle-même sa courte animation.
  const [sweepResult, setSweepResult] = useState<TowerSweepResult | null>(null)
  // De quoi relancer le même balayage depuis la fenêtre de résultat, une fois
  // l'aperçu d'étage refermé.
  const [sweepCtx, setSweepCtx] = useState<{
    floor: TowerFloorView
    runs: number
  } | null>(null)
  // Le combat de tour se joue SUR PLACE, contrairement à la campagne qui part
  // sur sa propre route : tout ce qui appartient à l'écran de sélection doit
  // donc se retirer explicitement pendant l'animation.
  const inBattle = result !== null && !sceneDone
  const onBoard = inBattle || placing !== null

  const currentPC = combatPoints.data?.combatPoints ?? 0
  const battleCost = combatPoints.data?.battleCost ?? 0
  const sweepCost = combatPoints.data?.sweepCost ?? 1
  const hasTeam = (team.data?.team.length ?? 0) > 0

  const handleFight = (floor: number) => {
    battle.mutate(
      { element, floor },
      {
        onSuccess: (res) => {
          setPlacing(null)
          setSceneDone(false)
          setResult(res)
        },
      },
    )
  }

  const handleSweep = (floor: TowerFloorView, runs: number) => {
    setPrep(null)
    setSweepCtx({ floor, runs })
    sweep.mutate(
      { element, floor: floor.index, runs },
      {
        onSuccess: (res) => {
          setSweepResult(res)
        },
      },
    )
  }

  // Célébration de montée de niveau une fois l'animation finie et la fenêtre
  // de résultat ouverte — même temporalité que la campagne, pour que
  // LevelUpOverlay (z-[200]) passe par-dessus la fenêtre et non par-dessus la
  // scène de combat.
  useEffect(() => {
    if (!(sceneDone && result?.won && result.rewards)) {
      return
    }
    celebrateLevelUp(result.rewards)
  }, [sceneDone, result, celebrateLevelUp])

  const closeResult = () => {
    setResult(null)
    setSceneDone(false)
  }

  const { towerName, subtitle } = describeTower(
    t,
    element,
    towers.data?.towers ?? [],
    tower.data?.name,
  )

  return (
    <>
      {onBoard ? (
        <PageShell>
          <PageHeader
            breadcrumbs={[
              { label: 'Gachapon', to: '/play' },
              { label: t('combat:towerList.breadcrumb'), to: '/tower' },
              { label: towerName },
            ]}
            title={towerName}
            subtitle={subtitle}
            right={
              <InfoButton
                icon={Swords}
                onClick={() => setElementsOpen(true)}
                title={t('combat:campaign.understandElements')}
              >
                {t('combat:elementGuide.title')}
              </InfoButton>
            }
          />
          {inBattle ? (
            <GridBattle
              board={result.board}
              teamA={result.teamA}
              teamB={result.teamB}
              log={result.log}
              durationMs={result.durationMs}
              onComplete={() => setSceneDone(true)}
            />
          ) : (
            placing !== null && (
              <BattlePrep
                path={`/tower/${element}/${placing}/prep`}
                teamKey={teamKey}
                modeLabel={towerName}
                energyCost={battleCost}
                blocked={
                  hasTeam
                    ? currentPC < battleCost
                      ? t('combat:battlePrep.reason.energyInsufficient')
                      : battle.isPending
                        ? t('combat:battle.inProgress')
                        : null
                    : t('combat:battlePrep.reason.teamRequired')
                }
                onStart={() => handleFight(placing)}
                onBack={() => setPlacing(null)}
              />
            )
          )}
        </PageShell>
      ) : (
        <div className="relative isolate h-[calc(100dvh-var(--topbar-h)-var(--tabbar-h)-var(--guest-banner-h,0px))] min-h-[480px] overflow-hidden">
          {tower.data ? (
            <TowerClimb
              tower={tower.data}
              towers={towers.data?.towers ?? []}
              onOpenFloor={setPrep}
              onOpenElements={() => setElementsOpen(true)}
            />
          ) : (
            <TowerUnavailable failed={tower.isError} />
          )}
        </div>
      )}
      <ElementGuidePopup open={elementsOpen} onOpenChange={setElementsOpen} />

      <TowerPrepPopup
        floor={prep}
        towerName={towerName}
        team={team.data?.team ?? []}
        currentPC={currentPC}
        battleCost={battleCost}
        isPending={battle.isPending}
        sweepCost={sweepCost}
        sweepPending={sweep.isPending}
        hasTeam={hasTeam}
        onFight={() => {
          if (prep) {
            setPlacing(prep.index)
            setPrep(null)
          }
        }}
        onSweep={(runs) => prep && handleSweep(prep, runs)}
        onClose={() => setPrep(null)}
      />

      {/* Même bandeau qu'en campagne, mais avec l'équipe DE CETTE TOUR : elle
          hérite de la campagne tant que la tour n'a pas la sienne (le
          bandeau le signale). Il remplace le résumé d'équipe local, qui
          disait moins pour la même place.

          Masqué pendant le placement et l'animation de combat : le plateau
          porte alors ses propres commandes. La campagne n'a pas ce cas — elle quitte
          la page pour combattre. */}
      {!onBoard && (
        <TeamDock
          team={team.data?.team ?? []}
          onEdit={() => setEditorOpen(true)}
          modeLabel={towerName}
          floating
        />
      )}

      <TeamEditorPopup
        open={editorOpen}
        onOpenChange={(v) => {
          setEditorOpen(v)
          if (!v && prepBeforeEditor) {
            setPrep(prepBeforeEditor)
            setPrepBeforeEditor(null)
          }
        }}
        teamKey={teamKey}
        modeLabel={towerName}
        enemies={prepBeforeEditor?.enemies}
      />

      <BattleResultPopup
        result={sceneDone ? result : null}
        onClose={closeResult}
      />

      {/* Fin de combat multiple — même fenêtre que la campagne. */}
      {sweepResult && sweepCtx && (
        <TowerFarmResult
          result={sweepResult}
          floor={sweepCtx.floor}
          theme={tower.data?.theme}
          team={team.data?.team ?? []}
          canReplay={currentPC >= sweepResult.energySpent}
          replayPending={sweep.isPending}
          onReplay={() => handleSweep(sweepCtx.floor, sweepCtx.runs)}
          onEditTeam={() => {
            // L'éditeur rouvre l'aperçu de l'étage en se fermant : on revoit
            // l'équipe, puis on relance de là.
            setSweepResult(null)
            setPrepBeforeEditor(sweepCtx.floor)
            setEditorOpen(true)
          }}
          onReveal={() =>
            celebrateLevelUp({ ...sweepResult, xp: sweepResult.totalXp })
          }
          onClose={() => setSweepResult(null)}
        />
      )}
    </>
  )
}

function TowerUnavailable({ failed }: { failed: boolean }) {
  const { t } = useTranslation('combat')
  return failed ? (
    <div className="pt-20 text-center text-destructive">
      <p>{t('combat:towerFloors.loadError')}</p>
      <Link to="/tower" className="mt-2 inline-block text-sm underline">
        {t('combat:towerFloors.backToTowers')}
      </Link>
    </div>
  ) : (
    <p className="pt-20 text-center text-text-light">
      {t('combat:towerFloors.loading')}
    </p>
  )
}

/** Fenêtre de fin de farm d'un étage de tour. */
function TowerFarmResult({
  result,
  floor,
  theme,
  team,
  canReplay,
  replayPending,
  onReplay,
  onEditTeam,
  onReveal,
  onClose,
}: {
  result: TowerSweepResult
  floor: TowerFloorView
  theme?: string
  team: TeamUnit[]
  canReplay: boolean
  replayPending: boolean
  onReplay: () => void
  onEditTeam: () => void
  onReveal: () => void
  onClose: () => void
}) {
  return (
    <FarmResultPopup
      result={result}
      place={floor.label}
      scene={{ theme, isBoss: floor.isBoss, enemies: floor.enemies, team }}
      onReveal={onReveal}
      replay={{ onReplay, disabled: !canReplay, pending: replayPending }}
      defeat={{ team, recommendedPower: floor.recommendedPower, onEditTeam }}
      onClose={onClose}
    />
  )
}

function describeTower(
  t: TFunction<'combat'>,
  element: string,
  towers: TowerSummary[],
  fetchedName: string | undefined,
) {
  // Slot alimenté par cette tour — vient de `useTowers()` (TowerSummary.slot),
  // jamais recopié : `useTower(element)` ne renvoie pas ce champ.
  const currentTower = towers.find((tw) => tw.element === element)
  const elementLabel = ELEMENT_LABELS[element as CardElement] ?? element
  // Nom propre de la tour, renvoyé par le back. Le titre disait « Tour Feu »
  // pendant que ses étages s'appelaient « Tour de Braise — étage 1 ».
  const towerName =
    currentTower?.name ??
    fetchedName ??
    t('combat:towerFloors.nameFallback', { element: elementLabel })
  const slotLabel = currentTower ? SLOT_LABELS[currentTower.slot] : null
  const subtitle = slotLabel
    ? t('combat:towerFloors.subtitleWithSlot', { slot: slotLabel })
    : t('combat:towerFloors.subtitleNoSlot')
  return { towerName, subtitle }
}

/** Butin annoncé d'un étage : premier passage ou lot unique du farm. */
function TowerRewards({ rp }: { rp: TowerFloorView['rewardPreview'] }) {
  const { t } = useTranslation('combat')
  // Les poids de rareté ne sont renseignés qu'en farm : au premier passage,
  // c'est la rareté plancher qui fait foi.
  const rarityOdds = Object.entries(rp.rarityWeights).filter(([, w]) => w > 0)
  return (
    <>
      <div className="mb-3 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-text-light/60">
        <Sparkles className="h-3 w-3 text-amber-600" />
        {t('combat:campaign.rewardsLabel')}
      </div>
      <div className="flex flex-wrap gap-2">
        <RewardPill
          color="#f59e0b"
          label={t('combat:campaign.goldLabel', { amount: rp.gold })}
          icon={Coins}
        />
        {!rp.farmDrop && (
          <RewardPill
            color="#38bdf8"
            label={t('combat:campaign.dustLabel', { amount: rp.dust })}
            icon={Sparkles}
          />
        )}
        <RewardPill
          color={XP_TONE}
          label={t('combat:campaign.xpLabel', { amount: rp.xp })}
          icon={Star}
        />
        {/* Premier passage : une pièce garantie, à rareté plancher.
            En farm, la pièce n'est qu'un des trois lots possibles. */}
        {!rp.farmDrop && (
          <RewardPill
            color="#ec4899"
            label={
              rp.guaranteedMinRarity
                ? t('combat:towerFloors.guaranteedEquipmentMin', {
                    rarity:
                      RARITY_LABEL_FR[rp.guaranteedMinRarity] ??
                      rp.guaranteedMinRarity,
                  })
                : t('combat:campaign.guaranteedEquipment')
            }
            icon={Shield}
          />
        )}
      </div>
      {rp.farmDrop && <FarmDropPills drop={rp.farmDrop} />}
      {rarityOdds.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {rarityOdds.map(([rarity, pct]) => (
            <span
              key={rarity}
              className="inline-flex items-center gap-1 font-mono text-[10px] text-text-light"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{
                  background: RARITY_COLOR_VAR[rarity] ?? 'currentColor',
                }}
              />
              {pct}%
            </span>
          ))}
        </div>
      )}
    </>
  )
}

/**
 * Aperçu avant combat — même principe que la campagne : on voit son équipe
 * face aux ennemis de l'étage, avec un verdict de puissance, avant d'engager
 * son énergie. Remplace l'ancienne ligne « Puissance recommandée … · N
 * ennemis », qui donnait le chiffre sans le contexte.
 */
function TowerPrepPopup({
  floor,
  towerName,
  team,
  currentPC,
  battleCost,
  isPending,
  sweepCost,
  sweepPending,
  hasTeam,
  onFight,
  onSweep,
  onClose,
}: {
  floor: TowerFloorView | null
  towerName: string
  team: TeamUnit[]
  currentPC: number
  battleCost: number
  isPending: boolean
  sweepCost: number
  sweepPending: boolean
  hasTeam: boolean
  onFight: () => void
  onSweep: (runs: number) => void
  onClose: () => void
}) {
  const { t } = useTranslation('combat')
  if (!floor) {
    return null
  }

  // Un étage déjà franchi se farme en combat multiple ; le rejouer à l'écran
  // reste possible, au second plan.
  const isCleared = floor.status === 'cleared'
  const canFight = team.length > 0 && currentPC >= battleCost && !isPending

  // Le libellé dit POURQUOI c'est bloqué, comme en campagne.
  const fightLabel = team.length
    ? currentPC < battleCost
      ? t('combat:battlePrep.reason.energyInsufficient')
      : t('combat:campaign.fight')
    : t('combat:battlePrep.reason.teamRequired')

  return (
    <Popup open onOpenChange={(v) => !v && onClose()}>
      <PopupContent size="lg">
        {/* Exactement la même coquille que la campagne. La tour n'expose pas
            d'aperçu de butin côté serveur, donc pas de pastilles de
            récompense, et elle n'a pas de balayage — deux emplacements vides,
            pas une autre mise en page. */}
        <BattlePrepModal
          eyebrow={
            <>
              {floor.isBoss
                ? t('combat:campaign.bossPrepEyebrow')
                : t('combat:campaign.prepEyebrow')}{' '}
              ·{' '}
              {t('combat:towerFloors.prepEyebrowSuffix', {
                towerName,
                floor: floor.index,
              })}
            </>
          }
          enemies={floor.enemies}
          isBoss={floor.isBoss}
          boardId={floor.boardId}
          recommendedPower={floor.recommendedPower}
          team={team}
          currentPC={currentPC}
          energyCost={isCleared ? sweepCost : battleCost}
          rewards={<TowerRewards rp={floor.rewardPreview} />}
          extraActions={
            isCleared ? (
              <MultiRunActions
                sweepCost={sweepCost}
                currentPC={currentPC}
                hasTeam={hasTeam}
                pending={sweepPending}
                onRun={onSweep}
              />
            ) : undefined
          }
          fightLabel={
            isCleared ? t('combat:battlePrep.replayFight') : fightLabel
          }
          canFight={canFight}
          onFight={isCleared && !canFight ? undefined : onFight}
          onClose={onClose}
        />
      </PopupContent>
    </Popup>
  )
}

function BattleResultPopup({
  result,
  onClose,
}: {
  result: TowerBattleResult | null
  onClose: () => void
}) {
  const { t } = useTranslation('combat')
  if (!result) {
    return null
  }
  return (
    <Popup open onOpenChange={(v) => !v && onClose()}>
      <PopupContent
        size="lg"
        className="border-0 bg-[#fbf8f3] p-0 shadow-[0_30px_80px_-12px_rgba(0,0,0,0.4)]"
      >
        <Dialog.Title className="sr-only">
          {t('combat:towerFloors.resultTitle')}
        </Dialog.Title>
        <ResultPanel halo={result.won}>
          <ResultBadge
            className={result.won ? RESULT_BADGE_WIN : RESULT_BADGE_LOSS}
            icon={
              result.won ? (
                <Trophy className="h-8 w-8" />
              ) : (
                <Swords className="h-8 w-8" />
              )
            }
          />
          <h2 className="mt-4 font-display text-3xl font-bold text-text">
            {result.won
              ? t('combat:battle.victoryTitle')
              : t('combat:battle.result.defeat')}
          </h2>

          {result.rewards && (
            <>
              <div className="mt-6 grid w-full grid-cols-2 gap-2.5">
                <RewardTile
                  icon={<Coins className="h-5 w-5" />}
                  label={t('combat:battle.rewards.gold')}
                  value={result.rewards.gold}
                  tone="#f59e0b"
                />
                <RewardTile
                  icon={<Star className="h-5 w-5" />}
                  label="XP"
                  value={result.rewards.xp}
                  tone={XP_TONE}
                />
              </div>
              {/* Mêmes tuiles compactes que la campagne. */}
              <LootGrid>
                {result.rewards.dust > 0 && (
                  <DustLootTile amount={result.rewards.dust} />
                )}
                {result.rewards.energy > 0 && (
                  <EnergyLootTile amount={result.rewards.energy} />
                )}
                {result.rewards.equipmentDrop && (
                  <EquipmentDropReward drop={result.rewards.equipmentDrop} />
                )}
              </LootGrid>
            </>
          )}

          <div className="mt-6 flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-center">
            <Button onClick={onClose} className="gap-2">
              {t('combat:farmResult.continue')}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </ResultPanel>
      </PopupContent>
    </Popup>
  )
}
