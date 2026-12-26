import { create } from 'zustand'

import {
  type GraphicsChoice,
  type Tier,
  thisDevice,
  tierOf,
} from '../components/battle/grid/quality.ts'

const CHOICE_KEY = 'graphics'
const STRUGGLED_KEY = 'graphics-struggled'

type GraphicsState = {
  choice: GraphicsChoice
  /** Cet appareil n'a pas tenu la cadence : le mode auto reste léger. */
  struggled: boolean
  setChoice: (choice: GraphicsChoice) => void
  /** Rend vrai si la scène passe au mode léger. */
  struggle: () => boolean
}

/** `localStorage` peut lever en navigation privée : on joue alors sans. */
const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Le réglage vaut au moins jusqu'à la fermeture de la page.
  }
}

const savedChoice = (): GraphicsChoice => {
  const saved = read(CHOICE_KEY)
  return saved === 'high' || saved === 'light' ? saved : 'auto'
}

/** La qualité des décors 3D, un réglage de l'appareil et non du compte. */
export const useGraphicsStore = create<GraphicsState>((set, get) => ({
  choice: savedChoice(),
  struggled: read(STRUGGLED_KEY) === '1',
  setChoice: (choice) => {
    write(CHOICE_KEY, choice)
    // Choisir de nouveau « auto » redonne sa chance à l'appareil.
    write(STRUGGLED_KEY, '0')
    set({ choice, struggled: false })
  },
  struggle: () => {
    const { choice, struggled } = get()
    if (choice !== 'auto' || struggled) {
      return false
    }
    write(STRUGGLED_KEY, '1')
    set({ struggled: true })
    return true
  },
}))

export const useGraphicsTier = (): Tier =>
  useGraphicsStore((s) => tierOf(s.choice, s.struggled, thisDevice()))
