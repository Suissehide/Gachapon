import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'

import { CampaignApi, type WandererBattleResult } from '../api/campaign.api.ts'
import { useAuthStore } from '../stores/auth.store.ts'

const CAMPAIGN_KEY = ['campaign']

export function useCampaign() {
  return useQuery({
    queryKey: CAMPAIGN_KEY,
    queryFn: CampaignApi.get,
  })
}

/**
 * Le monstre errant du jour, ou `null` quand il n'y en a pas (ou plus).
 * L'apparition suit une fenêtre de ~3h décidée côté serveur — un refetch
 * toutes les 5 min suffit à la détecter, mais pas à faire disparaître la
 * case à l'exacte seconde d'expiration : le tic d'une seconde ci-dessous
 * force un nouveau rendu pour que le filtre côté client (`Date.now() >=
 * expiresAt`) s'applique sans attendre le prochain refetch ni un
 * rechargement de page.
 */
export function useWanderer() {
  const enabled = useAuthStore((s) => Boolean(s.user))
  const query = useQuery({
    queryKey: ['campaign', 'wanderer'],
    queryFn: CampaignApi.wanderer,
    refetchInterval: 5 * 60_000,
    enabled,
  })
  const [, setTick] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 1000)
    return () => window.clearInterval(id)
  }, [])
  const raw = query.data?.wanderer ?? null
  const wanderer =
    raw && Date.now() < new Date(raw.expiresAt).getTime() ? raw : null
  return { ...query, data: { wanderer } }
}

/** Le défi de la semaine, ou `null` tant qu'aucun niveau n'est battu. */
export function useWeeklyChallenge() {
  const enabled = useAuthStore((s) => Boolean(s.user))
  return useQuery({
    queryKey: ['campaign', 'weekly-challenge'],
    queryFn: CampaignApi.weeklyChallenge,
    select: (data) => data.challenge,
    enabled,
  })
}

/**
 * Combat du défi de la semaine, mêmes réglages que `useFightWanderer` sans
 * reprise depuis `sessionStorage` : la récompense est versée au combat, et
 * le défi reste jouable après.
 */
export function useFightWeeklyChallenge(attempt: number, enabled: boolean) {
  return useQuery({
    queryKey: ['battle', 'weekly-challenge', attempt],
    queryFn: CampaignApi.fightWeeklyChallenge,
    enabled,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })
}

/** `h h mm` au-delà d'une heure, sinon `m:ss` (maquette). */
export function formatWandererCountdown(msLeft: number): string {
  const totalSeconds = Math.max(0, Math.round(msLeft / 1000))
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  if (h > 0) {
    return `${h} h ${String(m).padStart(2, '0')}`
  }
  return `${m}:${String(s).padStart(2, '0')}`
}

/**
 * Auto-fires a battle for the given stage. Uses useQuery (not useMutation) so
 * React 19 StrictMode's mount → unmount → mount cycle in dev cannot bill the
 * user twice — both mounts subscribe to the same in-flight request keyed by
 * stageId, and the result lands once.
 *
 * Rien n'est gardé d'un rechargement de page : on y retombe sur la phase de
 * placement, où rien n'est débité.
 *
 * - `staleTime: Infinity` + `refetchOnWindowFocus: false` keep the battle from
 *   being re-fired by focus events or stale-time expiry.
 * - `gcTime: 1000` removes react-query's own cached result shortly after the
 *   page leaves — longer than StrictMode's quick remount but short enough that
 *   a real navigate-away → navigate-back fires a new battle.
 * - `retry: false` so we don't quietly bill PC twice on network blips.
 */
/**
 * Un combat gardé par le navigateur peut dater d'avant le moteur de grille :
 * il n'a alors pas de durée, et la scène ne sait pas le rejouer.
 */
const isGridReplay = (battle: { durationMs?: unknown } | null | undefined) =>
  typeof battle?.durationMs === 'number'

/**
 * Jette les combats que react-query garde en mémoire. À appeler depuis toute
 * mutation qui change l'issue d'un combat (équipe, niveau, équipement).
 */
export function invalidateBattleCache(qc: QueryClient): void {
  qc.removeQueries({ queryKey: ['battle'] })
}

export function useAttackStage(stageId: string, enabled: boolean) {
  const qc = useQueryClient()
  const query = useQuery({
    queryKey: ['battle', stageId],
    queryFn: () => CampaignApi.battle(stageId),
    enabled,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })

  // Invalidate sibling caches every time a battle *fetch resolves* — success or
  // error. We key off dataUpdatedAt/errorUpdatedAt (which bump once per completed
  // fetch) rather than isSuccess/isError: `refetch()` (the "Rejouer"/"Réessayer"
  // button) keeps status === 'success' throughout, so a transition-into-settled
  // guard would fire only on the first battle and leave combat points, rewards
  // and campaign progress stale on every retry.
  const lastSettledAtRef = useRef(0)
  useEffect(() => {
    const settledAt = Math.max(query.dataUpdatedAt, query.errorUpdatedAt)
    if (settledAt === 0 || settledAt === lastSettledAtRef.current) {
      return
    }
    lastSettledAtRef.current = settledAt
    qc.invalidateQueries({ queryKey: CAMPAIGN_KEY })
    qc.invalidateQueries({ queryKey: ['combat', 'points'] })
    qc.invalidateQueries({ queryKey: ['equipment'] })
    qc.invalidateQueries({ queryKey: ['collection'] })
    qc.invalidateQueries({ queryKey: ['profile'] })
    // A cleared stage fires STAGE_CLEARED (+ LEVEL_UP) events that feed the
    // quest + achievement engines — refresh their progress.
    qc.invalidateQueries({ queryKey: ['quests'] })
    qc.invalidateQueries({ queryKey: ['achievements'] })
    // Gold/dust live in the Zustand auth store (topbar + upgrade panel read
    // from it), not in a query cache. We do NOT refresh it here: the battle
    // fetch resolves several seconds before the scene animation finishes and
    // the result popup slides in, so a refresh on settle would flash the new
    // gold in the topbar before the victory popup appears. The battle page
    // refreshes the store when it reveals the result popup instead.
  }, [query.dataUpdatedAt, query.errorUpdatedAt, qc])

  return query
}

/**
 * Victoire contre le monstre errant, gardée en `sessionStorage` jusqu'à
 * « Récupérer » : le lot est crédité dès le POST, et une page rechargée
 * pendant le combat relancerait un POST qui répond 404 (monstre déjà battu),
 * sans jamais révéler le butin. Une défaite ne coûte rien et n'est pas gardée.
 */
const WANDERER_REPLAY_KEY = 'wanderer-battle-won'
// Un rechargement rejoue tout de suite ; au-delà, la copie est périmée.
const WANDERER_REPLAY_TTL_MS = 10 * 60_000

function readWandererReplay(): WandererBattleResult | undefined {
  try {
    const raw = sessionStorage.getItem(WANDERER_REPLAY_KEY)
    if (!raw) {
      return undefined
    }
    const { savedAt, result } = JSON.parse(raw) as {
      savedAt: number
      result: WandererBattleResult
    }
    return Date.now() - savedAt < WANDERER_REPLAY_TTL_MS && isGridReplay(result)
      ? result
      : undefined
  } catch {
    return undefined
  }
}

function writeWandererReplay(result: WandererBattleResult): void {
  try {
    sessionStorage.setItem(
      WANDERER_REPLAY_KEY,
      JSON.stringify({ savedAt: Date.now(), result }),
    )
  } catch {
    // sessionStorage plein ou bloqué : pas de rejeu après rechargement.
  }
}

/** À appeler une fois le butin récupéré. */
export function clearWandererReplay(): void {
  try {
    sessionStorage.removeItem(WANDERER_REPLAY_KEY)
  } catch {
    // sessionStorage bloqué : rien à effacer.
  }
}

/**
 * Combat contre le monstre errant. Mêmes réglages que `useAttackStage` (une
 * seule requête sous le double montage de StrictMode, jamais relancée par le
 * focus). `attempt` fait partie de la clé, si bien que « Réessayer »
 * l'incrémente pour tirer un nouveau combat. La première tentative reprend
 * une victoire pas encore récupérée (voir `WANDERER_REPLAY_KEY`) au lieu de
 * relancer un combat.
 */
export function useFightWanderer(attempt: number, enabled: boolean) {
  return useQuery({
    queryKey: ['battle', 'wanderer', attempt],
    queryFn: async () => {
      const result = await CampaignApi.fightWanderer()
      if (result.won) {
        writeWandererReplay(result)
      }
      return result
    },
    initialData: () => (attempt === 0 ? readWandererReplay() : undefined),
    enabled,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })
}

export function useSweepStage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ stageId, runs }: { stageId: string; runs: number }) =>
      CampaignApi.sweep(stageId, runs),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: CAMPAIGN_KEY })
      qc.invalidateQueries({ queryKey: ['combat', 'points'] })
      qc.invalidateQueries({ queryKey: ['equipment'] })
      qc.invalidateQueries({ queryKey: ['collection'] })
      qc.invalidateQueries({ queryKey: ['profile'] })
      // Sweeping clears stages → STAGE_CLEARED (+ LEVEL_UP) events feed the
      // quest + achievement engines — refresh their progress.
      qc.invalidateQueries({ queryKey: ['quests'] })
      qc.invalidateQueries({ queryKey: ['achievements'] })
      // Refresh gold/dust in the auth store (see useAttackStage note).
      void useAuthStore.getState().fetchMe()
    },
  })
}
