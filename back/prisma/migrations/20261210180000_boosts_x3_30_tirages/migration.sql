-- Boosts de la boutique : ×2 sur 10 tirages → ×3 sur 30 tirages
-- (Rare+ 1 000, Épique 2 500 poussière). AUCUN changement de schéma.
--
-- Migration de DONNÉES : le déploiement ne rejoue jamais le seed. Chaque
-- UPDATE est gardé sur l'ANCIENNE valeur, donc idempotent, et laisse survivre
-- un réglage manuel fait depuis /admin. Les boosts ×2 déjà achetés et en
-- cours (UserBoost) vont au bout de leurs tirages, inchangés.
UPDATE "ShopItem" SET
  cost = v.new_cost,
  value = jsonb_build_object('multiplier', 3, 'rarity', v.rarity, 'pulls', 30),
  "descriptionFr" = v.desc_fr,
  "descriptionEn" = v.desc_en
FROM (VALUES
  ('Boost Rare+', 400, 'RARE', 1000,
   'Multiplie par 3 les chances d''obtenir des cartes RARES pendant 30 tirages.',
   'Triples your odds of pulling RARE cards for 30 pulls.'),
  ('Boost Épique', 1600, 'EPIC', 2500,
   'Multiplie par 3 les chances d''obtenir des cartes ÉPIQUES pendant 30 tirages.',
   'Triples your odds of pulling EPIC cards for 30 pulls.')
) AS v(name_fr, old_cost, rarity, new_cost, desc_fr, desc_en)
WHERE "ShopItem".type = 'BOOST'
  AND "ShopItem"."nameFr" = v.name_fr
  AND "ShopItem".cost = v.old_cost
  AND "ShopItem".value = jsonb_build_object('multiplier', 2, 'rarity', v.rarity, 'pulls', 10);
