import { describe, expect, it } from '@jest/globals'

import { hashSeed, mulberry32 } from '../../main/domain/combat/grid/rng'

describe('générateur aléatoire du moteur de grille', () => {
  // Valeurs relevées avant que le générateur ne quitte l'ancien moteur : une
  // graine de combat doit continuer de rendre le même combat.
  it('rend les tirages de toujours pour une graine donnée', () => {
    expect(hashSeed('fixture')).toBe(3893363353)
    const next = mulberry32(hashSeed('fixture'))
    expect(Array.from({ length: 10 }, () => next())).toEqual([
      0.36223904928192496, 0.9868343770503998, 0.037377412896603346,
      0.6630404647439718, 0.38255942636169493, 0.7092205749358982,
      0.14779593120329082, 0.12749385018832982, 0.7440733958501369,
      0.7116411963943392,
    ])
  })
})
