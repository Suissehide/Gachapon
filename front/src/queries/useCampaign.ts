import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'

import {
  type BattleResult,
  CampaignApi,
  type WandererBattleResult,
} from '../api/campaign.api.ts'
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
 * The last result is also persisted in `sessionStorage` so a full page refresh
 * on /battle/$id replays the same battle instead of consuming another combat
 * point. That replay is gated by `foughtThisSession` (see below) so it only
 * happens on a genuine reload — NOT when the player navigates back onto a stage
 * they already fought this session, which must bill a fresh battle.
 * `refetch()` (called by "Rejouer"/"Réessayer") always fires a fresh battle.
 *
 * - `staleTime: Infinity` + `refetchOnWindowFocus: false` keep the battle from
 *   being re-fired by focus events or stale-time expiry.
 * - `gcTime: 1000` removes react-query's own cached result shortly after the
 *   page leaves — longer than StrictMode's quick remount but short enough that
 *   a real navigate-away → navigate-back fires a new battle.
 * - `retry: false` so we don't quietly bill PC twice on network blips.
 */
const BATTLE_STORAGE_PREFIX = 'battle-result:'

// Stages whose battle has actually been *fetched* from the server during the
// current app lifetime. This is module scope, so it is wiped on a full page
// reload but survives client-side navigation. It lets us tell two look-alike
// cases apart when landing on /battle/$id with a sessionStorage copy present:
//   • Page refresh (F5) on a battle we just ran — the app rebooted, so the
//     stage is ABSENT here → replay the cached result without re-billing.
//   • Navigating back onto a stage already fought this session (e.g. "Rejouer"
//     then "Combattre") — the stage is PRESENT here → ignore the cache and
//     fire a fresh, billed battle.
// We record the stage only inside `queryFn` (a real fetch), never on mount, so
// StrictMode's mount→unmount→mount cannot flip a replay into a billed fetch.
const foughtThisSession = new Set<string>()

/**
 * Un combat gardé par le navigateur peut dater d'avant le moteur de grille :
 * il n'a alors pas de durée, et la scène ne sait pas le rejouer.
 */
const isGridReplay = (battle: { durationMs?: unknown } | null | undefined) =>
  typeof battle?.durationMs === 'number'

function readReplayableBattle(stageId: string): BattleResult | null {
  // A stage already fought in-memory this session must fight fresh, not replay
  // a stale sessionStorage copy — otherwise a navigate-back would be free.
  if (foughtThisSession.has(stageId)) {
    return null
  }
  return readCachedBattle(stageId)
}

function readCachedBattle(stageId: string): BattleResult | null {
  try {
    const raw = sessionStorage.getItem(BATTLE_STORAGE_PREFIX + stageId)
    const cached = raw ? (JSON.parse(raw) as BattleResult) : null
    if (cached && !isGridReplay(cached)) {
      sessionStorage.removeItem(BATTLE_STORAGE_PREFIX + stageId)
      return null
    }
    return cached
  } catch {
    return null
  }
}

function writeCachedBattle(stageId: string, result: BattleResult): void {
  try {
    sessionStorage.setItem(
      BATTLE_STORAGE_PREFIX + stageId,
      JSON.stringify(result),
    )
  } catch {
    // sessionStorage full or blocked — silently skip; page still works.
  }
}

/** Drop every persisted battle result from sessionStorage. */
function clearCachedBattles(): void {
  try {
    const keys: string[] = []
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i)
      if (key?.startsWith(BATTLE_STORAGE_PREFIX)) {
        keys.push(key)
      }
    }
    for (const key of keys) {
      sessionStorage.removeItem(key)
    }
  } catch {
    // sessionStorage blocked — nothing to clear.
  }
}

/**
 * Invalidate every cached battle — both the sessionStorage replay cache (keyed
 * only by stageId) and react-query's own ['battle',*] entries. Call this from
 * any mutation that changes a battle's outcome (team swap, card level-up/ascend,
 * equip/unequip) so a later navigation back to /battle/$id fires a *fresh*
 * battle instead of replaying one fought with the previous stats. Without it the
 * cache would replay a stale battle even after the player strengthened their
 * cards.
 */
export function invalidateBattleCache(qc: QueryClient): void {
  clearCachedBattles()
  qc.removeQueries({ queryKey: ['battle'] })
}

export function useAttackStage(stageId: string, enabled: boolean) {
  const qc = useQueryClient()
  const cached = useMemo(() => readReplayableBattle(stageId), [stageId])

  const query = useQuery({
    queryKey: ['battle', stageId],
    queryFn: () => {
      // Mark before awaiting: any fetch means this stage was fought fresh this
      // session, so a later navigate-back replays nothing (see
      // `foughtThisSession`).
      foughtThisSession.add(stageId)
      return CampaignApi.battle(stageId)
    },
    // If we hydrated a result from sessionStorage, seed react-query with it so
    // the query starts satisfied and no new battle is fired on mount.
    initialData: cached ?? undefined,
    enabled,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })

  // Persist every fresh success to sessionStorage so a page refresh replays
  // the same result instead of firing a new battle.
  useEffect(() => {
    if (query.isSuccess && query.data) {
      writeCachedBattle(stageId, query.data)
    }
  }, [query.isSuccess, query.data, stageId])

  // Invalidate sibling caches every time a battle *fetch resolves* — success or
  // error. We key off dataUpdatedAt/errorUpdatedAt (which bump once per completed
  // fetch) rather than isSuccess/isError: `refetch()` (the "Rejouer"/"Réessayer"
  // button) keeps status === 'success' throughout, so a transition-into-settled
  // guard would fire only on the first battle and leave combat points, rewards
  // and campaign progress stale on every retry. A result hydrated from
  // sessionStorage has updatedAt === 0, so the page-refresh replay stays inert
  // (no phantom re-invalidation for a battle that wasn't actually re-fought).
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
