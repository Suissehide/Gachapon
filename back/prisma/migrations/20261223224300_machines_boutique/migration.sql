-- Les machines de tirage vendues en boutique. Migration de DONNÉES : le
-- déploiement ne rejoue jamais le seed (cf. content/shop.definitions.ts).
-- Idempotente : une machine déjà en vente n'est pas recréée, son prix reste
-- celui réglé depuis /admin.
INSERT INTO "ShopItem" (id, "nameFr", "nameEn", "descriptionFr", "descriptionEn", type, cost, currency, value)
SELECT gen_random_uuid()::text, v.name_fr, v.name_en, v.desc_fr, v.desc_en,
  'MACHINE'::"ShopItemType", v.cost, v.currency, jsonb_build_object('machineId', v.code)
FROM (VALUES
  ('Machine Station', 'Station machine', 'Une colonne japonaise à vitrine carrée, pour tes tirages.', 'A Japanese column with a square window, for your pulls.', 60000, 'GOLD'::"ShopCurrency", 'station'),
  ('Machine Diner', 'Diner machine', 'Menthe, chrome et néons des années 50, pour tes tirages.', 'Mint, chrome and 1950s neon, for your pulls.', 8000, 'DUST'::"ShopCurrency", 'diner'),
  ('Machine Pince', 'Claw machine', 'Elle vise, plonge et remonte ta capsule.', 'It aims, dives and lifts your capsule.', 120000, 'GOLD'::"ShopCurrency", 'claw'),
  ('Machine Serre', 'Greenhouse machine', 'Ta capsule se cueille sur un arbre.', 'Your capsule is picked from a tree.', 15000, 'DUST'::"ShopCurrency", 'greenhouse'),
  ('Machine Noël', 'Christmas machine', 'Une boule à neige posée sur un cadeau. En vente jusqu’au 6 janvier.', 'A snow globe sitting on a gift. On sale until January 6.', 30000, 'GOLD'::"ShopCurrency", 'christmas')
) AS v(name_fr, name_en, desc_fr, desc_en, cost, currency, code)
WHERE NOT EXISTS (
  SELECT 1 FROM "ShopItem" s WHERE s.value ->> 'machineId' = v.code
);
