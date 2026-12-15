-- Poussière de farm : campagne déplafonnée au-delà de 15-10, tours au-dessus
-- de la campagne de même difficulté, packs d'énergie +30 %. AUCUN changement
-- de schéma ; or et XP inchangés.
--
-- Migration de DONNÉES : le déploiement ne rejoue jamais le seed. Chaque
-- UPDATE est gardé sur l'ANCIENNE valeur, donc idempotent, et laisse survivre
-- un réglage manuel fait depuis /admin. Valeurs générées depuis
-- content/campaign.definitions.ts et content/tower.definitions.ts.

-- 1. Campagne, chapitres 16 à 20 : la poussière de farm suit la courbe au-delà
--    de 15-10.
UPDATE "CampaignStage" s
SET "lootTable" = jsonb_set(s."lootTable"::jsonb, '{farm,dust}', to_jsonb(v.new_dust))
FROM (VALUES
  (16, 3, 87, 88),
  (16, 4, 87, 89),
  (16, 5, 87, 89),
  (16, 6, 87, 90),
  (16, 7, 87, 91),
  (16, 8, 87, 92),
  (16, 9, 87, 92),
  (16, 10, 87, 95),
  (17, 1, 87, 94),
  (17, 2, 87, 95),
  (17, 3, 87, 95),
  (17, 4, 87, 96),
  (17, 5, 87, 97),
  (17, 6, 87, 98),
  (17, 7, 87, 98),
  (17, 8, 87, 99),
  (17, 9, 87, 100),
  (17, 10, 87, 102),
  (18, 1, 87, 101),
  (18, 2, 87, 102),
  (18, 3, 87, 103),
  (18, 4, 87, 104),
  (18, 5, 87, 105),
  (18, 6, 87, 105),
  (18, 7, 87, 106),
  (18, 8, 87, 107),
  (18, 9, 87, 108),
  (18, 10, 87, 110),
  (19, 1, 87, 109),
  (19, 2, 87, 110),
  (19, 3, 87, 111),
  (19, 4, 87, 112),
  (19, 5, 87, 113),
  (19, 6, 87, 113),
  (19, 7, 87, 114),
  (19, 8, 87, 115),
  (19, 9, 87, 116),
  (19, 10, 87, 118),
  (20, 1, 87, 117),
  (20, 2, 87, 118),
  (20, 3, 87, 119),
  (20, 4, 87, 120),
  (20, 5, 87, 121),
  (20, 6, 87, 121),
  (20, 7, 87, 122),
  (20, 8, 87, 123),
  (20, 9, 87, 124),
  (20, 10, 87, 126)
) AS v(chapter, idx, old_dust, new_dust)
WHERE s.chapter = v.chapter AND s.index = v.idx
  AND (s."lootTable"->'farm'->>'dust')::int = v.old_dust;

-- 2. Tours, étages 1 à 20 (les quatre éléments) : poussière de farm de la
--    table FARM_DUST.
UPDATE "TowerFloor" f
SET "lootTable" = jsonb_set(f."lootTable"::jsonb, '{farm,dust}', to_jsonb(v.new_dust))
FROM (VALUES
  (1, 5, 10),
  (2, 11, 19),
  (3, 20, 29),
  (4, 31, 39),
  (5, 43, 51),
  (6, 55, 75),
  (7, 65, 129),
  (8, 73, 134),
  (9, 80, 141),
  (10, 85, 145),
  (11, 85, 147),
  (12, 85, 149),
  (13, 85, 151),
  (14, 85, 153),
  (15, 85, 155),
  (16, 85, 157),
  (17, 85, 159),
  (18, 85, 161),
  (19, 85, 163),
  (20, 85, 165)
) AS v(idx, old_dust, new_dust)
WHERE f.index = v.idx
  AND (f."lootTable"->'farm'->>'dust')::int = v.old_dust;

-- 3. Packs d'énergie : prix +30 %, marge d'environ ×1,5 sur le meilleur farm
--    (sommet des tours).
UPDATE "ShopItem" SET cost = v.new_cost
FROM (VALUES
  ('Petite recharge', 1450, 1900),
  ('Recharge', 4100, 5300),
  ('Grande recharge', 9600, 12500)
) AS v(name_fr, old_cost, new_cost)
WHERE "ShopItem".type = 'ENERGY_PACK'
  AND "ShopItem"."nameFr" = v.name_fr AND "ShopItem".cost = v.old_cost;
