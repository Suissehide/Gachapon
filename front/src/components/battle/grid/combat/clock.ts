/** L'horloge des combats, en secondes. */
export const nowSec = () => performance.now() / 1000

/** L'avancement d'un geste lancé à `at`, ou -1 s'il ne se joue pas. */
export const pulse = (now: number, at: number, dur: number) => {
  const t = (now - at) / dur
  return t >= 0 && t <= 1 ? t : -1
}
