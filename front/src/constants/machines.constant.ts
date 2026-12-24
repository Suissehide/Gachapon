export const MACHINE_ROUTES = {
  list: '/machines',
  selected: '/machines/selected',
  seen: '/machines/seen',
}

export type Machine = {
  code: string
  name: string
  hint: string
  source: 'SHOP' | 'UNLOCK'
  /** En vente en ce moment : faux hors saison, et pour ce qui ne se vend pas. */
  onSale: boolean
  owned: boolean
  isNew: boolean
  progress: { current: number; target: number } | null
}

export type MachinesState = {
  /** `null` : machine de base. */
  selected: string | null
  machines: Machine[]
}

// Une image par machine du catalogue serveur (machines.definitions.ts), prise
// sur le vrai modèle 3D ; un test unitaire du back vérifie qu'aucune ne manque.
const IMAGES = import.meta.glob<string>('../assets/data/machine/*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
})

const imageOf = (code: string) => IMAGES[`../assets/data/machine/${code}.webp`]

/** Image d'une machine ; celle de base pour `null` ou un code inconnu. */
export const machineImage = (code: string | null | undefined): string =>
  (code && imageOf(code)) || imageOf('gashapon')
