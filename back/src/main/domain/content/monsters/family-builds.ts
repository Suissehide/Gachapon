import type { FamilySlug } from '../bestiary.definitions'

/**
 * Ce qu'une famille de monstres a de physique, quel que soit son rôle : trois
 * multiplicateurs de stats et un écart de vitesse. Une inclinaison seulement —
 * le rôle (archétype, sort) vient de la variante.
 */
export type FamilyBuild = { hp: number; atk: number; def: number; spd: number }

export const FAMILY_BUILDS: Record<FamilySlug, FamilyBuild> = {
  // Mou et endurant : encaisse, frappe mollement.
  slimes: { hp: 1.15, atk: 0.9, def: 1, spd: -5 },
  // Coriace et lent, enraciné.
  mushrooms: { hp: 1.1, atk: 0.9, def: 1.05, spd: -10 },
  // Petit, nerveux, fragile.
  kobolds: { hp: 0.9, atk: 1.05, def: 1, spd: 8 },
  // Frêle et vif : une flammèche.
  wisps: { hp: 0.85, atk: 1.12, def: 0.98, spd: 10 },
  // Charognard hargneux : cogne, se protège mal.
  gnolls: { hp: 1, atk: 1.1, def: 0.9, spd: 3 },
  // Rapide, tout en attaque.
  wolves: { hp: 0.92, atk: 1.12, def: 0.9, spd: 10 },
  // Un coffre : dur à ouvrir, lent à mordre.
  mimics: { hp: 1, atk: 0.95, def: 1.15, spd: -8 },
  // Immatériel : peu de corps, beaucoup de mal.
  specters: { hp: 0.88, atk: 1.15, def: 0.92, spd: 4 },
  // Force brute des éléments, sans finesse.
  elementals: { hp: 1, atk: 1.08, def: 0.95, spd: 0 },
  // Massif : des PV et du cuir, peu d'allonge.
  minotaurs: { hp: 1.15, atk: 0.9, def: 1.05, spd: -6 },
  // Écailles de pierre.
  basilisks: { hp: 1.05, atk: 0.9, def: 1.15, spd: -4 },
  // Plusieurs têtes : endurante, mord fort, garde basse.
  hydras: { hp: 1.12, atk: 1.02, def: 0.88, spd: -3 },
  // Lourd et lent, tout en masse.
  krakens: { hp: 1.15, atk: 0.95, def: 0.95, spd: -8 },
  // Vive et fragile, frappe depuis les airs.
  wyverns: { hp: 0.9, atk: 1.12, def: 0.92, spd: 7 },
}
