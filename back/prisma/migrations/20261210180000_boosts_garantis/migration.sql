-- Boosts de la boutique : le « ×2 de poids » sur 10 tirages devient une
-- rareté GARANTIE sur 10 tirages (Rare+ 300, Épique 3 000 poussière).
-- AUCUN changement de schéma : la garantie existe déjà (UserBoost.guaranteedRarity).
--
-- Migration de DONNÉES : le déploiement ne rejoue jamais le seed. Chaque
-- UPDATE est gardé sur l'ANCIENNE valeur, donc idempotent, et laisse survivre
-- un réglage manuel fait depuis /admin. Les boosts ×2 déjà achetés et en
-- cours (UserBoost) vont au bout de leurs tirages, inchangés.
UPDATE "ShopItem" SET
  cost = v.new_cost,
  value = v.new_value::jsonb,
  "descriptionFr" = v.desc_fr,
  "descriptionEn" = v.desc_en
FROM (VALUES
  ('Boost Rare+', 400, 'RARE', 300,
   '{"guaranteedRarity": "RARE", "pulls": 10}',
   'Une carte RARE ou mieux garantie dans tes 10 prochains tirages.',
   'A RARE or better card guaranteed in your next 10 pulls.'),
  ('Boost Épique', 1600, 'EPIC', 3000,
   '{"guaranteedRarity": "EPIC", "pulls": 10}',
   'Une carte ÉPIQUE ou mieux garantie dans tes 10 prochains tirages.',
   'An EPIC or better card guaranteed in your next 10 pulls.')
) AS v(name_fr, old_cost, rarity, new_cost, new_value, desc_fr, desc_en)
WHERE "ShopItem".type = 'BOOST'
  AND "ShopItem"."nameFr" = v.name_fr
  AND "ShopItem".cost = v.old_cost
  AND "ShopItem".value = jsonb_build_object('multiplier', 2, 'rarity', v.rarity, 'pulls', 10);
