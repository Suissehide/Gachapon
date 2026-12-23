// Les modèles de chaque décor, un fichier par thème dans `props/`.
import type { BufferGeometry } from 'three'

import type { ThemeId } from '../boardThemes.ts'
import { modelAt } from './modeling.ts'
import { BLOCKERS } from './props/blockers.ts'
import { crystal } from './props/crystal.ts'
import { lava } from './props/lava.ts'
import { meadow } from './props/meadow.ts'
import { sand } from './props/sand.ts'
import { shadow } from './props/shadow.ts'
import type { PropModel, PropSet } from './props/shared.ts'
import { snow } from './props/snow.ts'
import { stone } from './props/stone.ts'
import { water } from './props/water.ts'

const BUILDERS: Record<ThemeId, () => PropSet> = {
  meadow,
  lava,
  water,
  crystal,
  snow,
  sand,
  stone,
  shadow,
}

const blockers = new Map<ThemeId, PropModel[]>()

/** Les obstacles d'un décor, bâtis au premier usage puis gardés. */
export function blockersOf(id: ThemeId): PropModel[] {
  const made = blockers.get(id) ?? BLOCKERS[id]()
  blockers.set(id, made)
  return made
}

const built = new Map<ThemeId, PropSet>()

/** Les modèles d'un décor, bâtis au premier usage puis gardés. */
export function propsOf(id: ThemeId): PropSet {
  let set = built.get(id)
  if (!set) {
    set = modelAt(true, BUILDERS[id])
    const simple = modelAt(false, BUILDERS[id])
    const pair = (model: PropModel, far: BufferGeometry) => {
      model.far = far
    }
    for (const kind of ['tall', 'low', 'cover'] as const) {
      set[kind].forEach((model, i) => {
        pair(model, simple[kind][i].geometry)
      })
    }
    built.set(id, set)
  }
  return set
}
