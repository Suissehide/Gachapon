// Un monstre n'a pas de rareté. Ces deux cadres se passent partout où une carte
// attend la sienne : le simple pour un monstre ou un totem, l'orfèvre pour un
// boss, sans les losanges qui comptent la rareté.
export const monsterFrame = (boss?: boolean) => (boss ? 'BOSS' : 'MONSTER')

export const isMonsterFrame = (rarity: string): boolean =>
  rarity === 'BOSS' || rarity === 'MONSTER'
