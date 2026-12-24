import {
  type ForwardRefExoticComponent,
  type LazyExoticComponent,
  lazy,
  type RefAttributes,
} from 'react'

import i18n from '../../i18n/index.ts'
import type { MachineHandle, MachineProps } from './type/shared/machineRun'

// Identifiants stables : un déblocage (article de boutique, succès…) désigne
// la machine par le sien.
export const MACHINE_IDS = [
  'none',
  'gashapon',
  'station',
  'diner',
  'cat',
  'christmas',
  'claw',
  'greenhouse',
  'arcade',
  'clockwork',
] as const
export type MachineId = (typeof MACHINE_IDS)[number]

/**
 * Machine à montrer pour le choix enregistré du joueur : celle de base si rien
 * n'est choisi, ou si le code n'est pas connu de cette version du front.
 */
export const ownMachineId = (code: string | null | undefined): MachineId =>
  MACHINE_IDS.find((id) => id === code && id !== 'none') ?? 'gashapon'

type MachineComponent = LazyExoticComponent<
  ForwardRefExoticComponent<MachineProps & RefAttributes<MachineHandle>>
>

export type MachineDefinition = {
  id: MachineId
  name: string
  description: string
  /** `null` : tirage direct, sans animation. */
  component: MachineComponent | null
}

// Chaque machine est chargée à part : la page de tirage ne télécharge que
// celle qu'elle montre.
const COMPONENTS: Record<MachineId, MachineComponent | null> = {
  none: null,
  gashapon: lazy(async () => ({
    default: (await import('./type/GashaponMachine')).GashaponMachine,
  })),
  station: lazy(async () => ({
    default: (await import('./type/StationMachine')).StationMachine,
  })),
  diner: lazy(async () => ({
    default: (await import('./type/DinerMachine')).DinerMachine,
  })),
  cat: lazy(async () => ({
    default: (await import('./type/CatMachine')).CatMachine,
  })),
  christmas: lazy(async () => ({
    default: (await import('./type/ChristmasMachine')).ChristmasMachine,
  })),
  claw: lazy(async () => ({
    default: (await import('./type/ClawMachine')).ClawMachine,
  })),
  greenhouse: lazy(async () => ({
    default: (await import('./type/GreenhouseMachine')).GreenhouseMachine,
  })),
  arcade: lazy(async () => ({
    default: (await import('./type/ArcadeMachine')).ArcadeMachine,
  })),
  clockwork: lazy(async () => ({
    default: (await import('./type/ClockworkMachine')).ClockworkMachine,
  })),
}

// Libellés résolus une fois au chargement du module : sûr ici parce que
// `useLocale().switchTo` fait toujours un rechargement dur de la page (voir
// `i18n/useLocale.ts`), donc ce module est réévalué à chaque changement de
// langue. Même motif que `constants/card.constant.ts` et `libs/rarity.ts`.
export const MACHINE_REGISTRY: Record<MachineId, MachineDefinition> =
  Object.fromEntries(
    MACHINE_IDS.map((id) => [
      id,
      {
        id,
        name: i18n.t(`machine:registry.${id}.name`),
        description: i18n.t(`machine:registry.${id}.description`),
        component: COMPONENTS[id],
      },
    ]),
  ) as Record<MachineId, MachineDefinition>
