import { type RefObject, useEffect, useMemo } from 'react'
import {
  type Group,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Texture,
} from 'three'

import type { CardRarity } from '../../../constants/card.constant.ts'
import { getRarityTone } from '../../shared/tcg-card/config.ts'
import { backTexture, cardGeometry, faceTexture } from './cardFaces.ts'

export type Ingredient = {
  id: string
  imageUrl: string | null
  rarity: CardRarity
}

const geometry = cardGeometry()

/** Carte d'ingrédient : éclairée par le feu et le breuvage, mais jamais au
 *  point de devenir illisible dans l'ombre. */
export function IngredientCard({
  card,
  groupRef,
}: {
  card: Ingredient
  groupRef: (g: Group | null) => void
}) {
  const { imageUrl, rarity } = card
  const mats = useMemo(() => {
    const map = faceTexture(imageUrl, rarity)
    return [
      new MeshStandardMaterial({
        map,
        emissiveMap: map,
        emissive: '#ffffff',
        emissiveIntensity: 0.5,
        roughness: 0.45,
      }),
      new MeshStandardMaterial({
        color: getRarityTone(rarity).light,
        roughness: 0.4,
      }),
    ]
  }, [imageUrl, rarity])
  useEffect(
    () => () => {
      mats[0].map?.dispose()
      for (const m of mats) {
        m.dispose()
      }
    },
    [mats],
  )
  return (
    <group ref={groupRef} visible={false}>
      <mesh geometry={geometry} material={mats} />
    </group>
  )
}

/** Dos des cartes obtenues : matière sans éclairage, aux couleurs exactes de
 *  l'image que la révélation affichera à la même place. */
function useBackMaterials(rarity: CardRarity, outlined: boolean) {
  const mats = useMemo(() => {
    const map: Texture = backTexture(outlined)
    // `transparent` : pour passer après le halo, qui ignore la profondeur
    return [
      new MeshBasicMaterial({ map, transparent: true }),
      new MeshBasicMaterial({
        color: getRarityTone(rarity).light,
        transparent: true,
      }),
    ]
  }, [rarity, outlined])
  useEffect(
    () => () => {
      mats[0].map?.dispose()
      for (const m of mats) {
        m.dispose()
      }
    },
    [mats],
  )
  return mats
}

export function BackCards({
  count,
  rarity,
  refs,
}: {
  count: number
  rarity: CardRarity
  refs: RefObject<(Group | null)[]>
}) {
  const mats = useBackMaterials(rarity, count > 1)
  return Array.from({ length: count }, (_, i) => (
    <group
      key={mats[0].uuid + String(i)}
      ref={(g) => {
        refs.current[i] = g
      }}
      visible={false}
    >
      <mesh geometry={geometry} material={mats} renderOrder={10} />
    </group>
  ))
}
