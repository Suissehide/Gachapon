import type { MachineDefinition } from '../../types/domain/machines/machines.types'

/**
 * Machines à débloquer. Purement visuelles : aucune ne change les chances. La
 * machine de base (`gashapon`) est à tout le monde et n'est pas listée. Les
 * prix vivent avec les autres articles, dans `shop.definitions.ts`.
 */
export const MACHINES: readonly MachineDefinition[] = [
  {
    code: 'station',
    nameFr: 'Station',
    nameEn: 'Station',
    hintFr: 'En vente en boutique',
    hintEn: 'Sold in the shop',
    unlock: { kind: 'SHOP' },
  },
  {
    code: 'diner',
    nameFr: 'Diner',
    nameEn: 'Diner',
    hintFr: 'En vente en boutique',
    hintEn: 'Sold in the shop',
    unlock: { kind: 'SHOP' },
  },
  {
    code: 'claw',
    nameFr: 'Pince',
    nameEn: 'Claw',
    hintFr: 'En vente en boutique',
    hintEn: 'Sold in the shop',
    unlock: { kind: 'SHOP' },
  },
  {
    code: 'greenhouse',
    nameFr: 'Serre',
    nameEn: 'Greenhouse',
    hintFr: 'En vente en boutique',
    hintEn: 'Sold in the shop',
    unlock: { kind: 'SHOP' },
  },
  {
    code: 'christmas',
    nameFr: 'Noël',
    nameEn: 'Christmas',
    hintFr: 'En boutique du 1er décembre au 6 janvier',
    hintEn: 'In the shop from December 1 to January 6',
    unlock: { kind: 'SHOP', season: { from: '12-01', to: '01-06' } },
  },
  {
    code: 'cat',
    nameFr: 'Chat',
    nameEn: 'Cat',
    hintFr: 'Possède 150 cartes différentes',
    hintEn: 'Own 150 different cards',
    unlock: { kind: 'CARDS', count: 150 },
  },
  {
    code: 'arcade',
    nameFr: "Borne d'arcade",
    nameEn: 'Arcade cabinet',
    hintFr: 'Termine le chapitre 10 de la campagne',
    hintEn: 'Clear campaign chapter 10',
    unlock: { kind: 'CHAPTER', chapter: 10 },
  },
  {
    code: 'clockwork',
    nameFr: 'Horlogerie',
    nameEn: 'Clockwork',
    hintFr: 'Fais ton premier prestige',
    hintEn: 'Prestige for the first time',
    unlock: { kind: 'PRESTIGE', rank: 1 },
  },
]

export const machineByCode = (code: string): MachineDefinition | undefined =>
  MACHINES.find((machine) => machine.code === code)
