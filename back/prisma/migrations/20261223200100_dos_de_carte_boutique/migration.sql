-- Les quatre dos de carte vendus en boutique. Migration de DONNÉES : le
-- déploiement ne rejoue jamais le seed (cf. content/shop.definitions.ts).
-- Idempotente : un dos déjà en vente n'est pas recréé, son prix reste celui
-- réglé depuis /admin.
INSERT INTO "ShopItem" (id, "nameFr", "nameEn", "descriptionFr", "descriptionEn", type, cost, currency, value)
SELECT gen_random_uuid()::text, v.name_fr, v.name_en, v.desc_fr, v.desc_en,
  'COSMETIC'::"ShopItemType", v.cost, v.currency, jsonb_build_object('cardBack', v.code)
FROM (VALUES
  ('Dos Aurore', 'Daybreak card back', 'Un soleil brodé d’or et d’azur, au dos de tes cartes.', 'A sun embroidered in gold and azure, on the back of your cards.', 4000, 'DUST'::"ShopCurrency", 'aurore'),
  ('Dos Éclipse', 'Eclipse card back', 'Une lune violette cernée de flammes, au dos de tes cartes.', 'A violet moon ringed with flames, on the back of your cards.', 4000, 'DUST'::"ShopCurrency", 'eclipse'),
  ('Dos Rosace', 'Rose Window card back', 'Une fleur de vitrail brodée, au dos de tes cartes.', 'An embroidered stained-glass flower, on the back of your cards.', 2500, 'DUST'::"ShopCurrency", 'rosace'),
  ('Dos Grand rouage', 'Great Cog card back', 'Un engrenage de laiton et de turquoise, au dos de tes cartes.', 'A cog of brass and turquoise, on the back of your cards.', 60000, 'GOLD'::"ShopCurrency", 'grand-rouage')
) AS v(name_fr, name_en, desc_fr, desc_en, cost, currency, code)
WHERE NOT EXISTS (
  SELECT 1 FROM "ShopItem" s WHERE s.value ->> 'cardBack' = v.code
);
