-- Prix de boutique recalés sur l'énergie par l'attente, et stock d'énergie
-- maximum porté à 300 (Endurance +180 au rang max). AUCUN changement de schéma.
--
-- Migration de DONNÉES : le déploiement ne rejoue jamais le seed. Chaque
-- UPDATE est gardé sur l'ANCIENNE valeur, donc idempotent, et laisse survivre
-- un réglage manuel fait depuis /admin. La boutique du jour n'est pas touchée.

-- 1. Prix ×2 : packs de jetons (sauf le Starter), jetons de capsule, boosts,
--    cosmétiques.
UPDATE "ShopItem" SET cost = cost * 2
WHERE (type, "nameFr", cost) IN (
  ('TOKEN_PACK', 'Pack Aventurier', 22500),
  ('TOKEN_PACK', 'Pack Légende', 60000),
  ('BOOST', 'Boost Rare+', 200),
  ('BOOST', 'Boost Épique', 800),
  ('CAPSULE', 'Jeton astral', 400),
  ('CAPSULE', '10 jetons astraux', 4000),
  ('CAPSULE', 'Jeton Feu', 150),
  ('CAPSULE', '10 jetons Feu', 1500),
  ('CAPSULE', 'Jeton Eau', 150),
  ('CAPSULE', '10 jetons Eau', 1500),
  ('CAPSULE', 'Jeton Nature', 150),
  ('CAPSULE', '10 jetons Nature', 1500),
  ('CAPSULE', 'Jeton Terre', 150),
  ('CAPSULE', '10 jetons Terre', 1500),
  ('CAPSULE', 'Jeton Constellation', 250),
  ('CAPSULE', '10 jetons Constellation', 2500),
  ('COSMETIC', 'Cadre Doré', 300),
  ('COSMETIC', 'Fond Étoilé', 150)
);

-- Le Pack Starter garde 5 000 or, le meilleur prix au jeton pour le début de
-- partie, mais deux achats par jour au plus (`value.dailyCap`).
UPDATE "ShopItem" SET
  value = value || '{"dailyCap": 2}'::jsonb,
  "descriptionFr" = '10 jetons pour démarrer ton aventure. Deux fois par jour.',
  "descriptionEn" = '10 tokens to kick off your adventure. Twice a day.'
WHERE type = 'TOKEN_PACK' AND "nameFr" = 'Pack Starter' AND cost = 5000
  AND NOT (value ? 'dailyCap');

-- 2. Packs d'énergie étalés : 20 / 60 / 150 points à ~72 / 68 / 64 poussière
--    le point, soit plus de 2× le rendement du meilleur étage de farm.
UPDATE "ShopItem" SET
  cost = v.new_cost,
  value = jsonb_build_object('combatPoints', v.new_points),
  "descriptionFr" = v.desc_fr,
  "descriptionEn" = v.desc_en
FROM (VALUES
  ('Petite recharge', 900, 15, 1450, 20,
   '+20 points de combat, même au-delà du plafond.',
   '+20 combat points, even above the cap.'),
  ('Recharge', 2280, 40, 4100, 60,
   '+60 points de combat — le bon compromis.',
   '+60 combat points — the solid middle ground.'),
  ('Grande recharge', 4860, 90, 9600, 150,
   '+150 points de combat pour enchaîner les batailles.',
   '+150 combat points to chain battles back-to-back.')
) AS v(name_fr, old_cost, old_points, new_cost, new_points, desc_fr, desc_en)
WHERE "ShopItem".type = 'ENERGY_PACK'
  AND "ShopItem"."nameFr" = v.name_fr
  AND "ShopItem".cost = v.old_cost
  AND ("ShopItem".value ->> 'combatPoints')::int = v.old_points;

-- 3. Endurance (PC_VAULT) : +30…160 -> +36…180, stock max 120 + 180 = 300.
UPDATE "SkillNodeLevel" l SET effect = v.new
FROM "SkillNode" n,
  (VALUES (1, 30, 36), (2, 60, 72), (3, 90, 108), (4, 120, 144), (5, 160, 180)) AS v(level, old, new)
WHERE l."nodeId" = n.id AND n."effectType" = 'PC_VAULT'::"SkillEffectType"
  AND l.level = v.level AND l.effect = v.old;
