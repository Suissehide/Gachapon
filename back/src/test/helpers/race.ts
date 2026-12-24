/**
 * Rejoue une course de façon DÉTERMINISTE : la première requête est figée au
 * passage de `target[method]`, `rival` s'exécute en entier pendant ce temps,
 * puis la première reprend avec ce qu'elle avait lu.
 *
 * Deux `app.inject` en parallèle ne tombent dans la fenêtre qu'une fois sur
 * N ; ici elle est ouverte à chaque passage.
 *
 * `when: 'before'` fige avant l'appel (typiquement l'ouverture d'une
 * transaction), `'after'` juste après (une lecture déjà faite).
 */
export async function raceDuring<T>(opts: {
  target: any
  method: string
  when: 'before' | 'after'
  first: () => Promise<T>
  rival: () => Promise<unknown>
}): Promise<T> {
  const { target, method, when, first, rival } = opts
  const original = target[method]
  let resume = () => {}
  const gate = new Promise<void>((resolve) => {
    resume = resolve
  })
  let paused = false
  let reached = () => {}
  const atGate = new Promise<void>((resolve) => {
    reached = resolve
  })

  target[method] = async function (this: unknown, ...args: unknown[]) {
    if (paused) {
      return original.apply(target, args)
    }
    paused = true
    if (when === 'before') {
      reached()
      await gate
      return original.apply(target, args)
    }
    const result = await original.apply(target, args)
    reached()
    await gate
    return result
  }

  try {
    const running = first()
    await Promise.race([atGate, running])
    if (!paused) {
      throw new Error(`raceDuring : ${method} n'a jamais été appelée`)
    }
    try {
      await rival()
    } finally {
      resume()
    }
    return await running
  } finally {
    delete target[method]
    if (target[method] !== original) {
      target[method] = original
    }
  }
}
