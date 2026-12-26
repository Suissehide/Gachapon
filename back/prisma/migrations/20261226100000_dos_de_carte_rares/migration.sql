-- Les cinq dos de carte rares vendus en boutique. Migration de DONNÉES : le
-- déploiement ne rejoue jamais le seed (cf. content/shop.definitions.ts).
-- Idempotente : un dos déjà en vente n'est pas recréé, son prix reste celui
-- réglé depuis /admin.
INSERT INTO "ShopItem" (id, "nameFr", "nameEn", "descriptionFr", "descriptionEn", type, cost, currency, value)
SELECT gen_random_uuid()::text, v.name_fr, v.name_en, v.desc_fr, v.desc_en,
  'COSMETIC'::"ShopItemType", v.cost, v.currency, jsonb_build_object('cardBack', v.code)
FROM (VALUES
  ('Dos Papillon', 'Butterfly card back', 'Un monarque aux ailes ocellées, au dos de tes cartes.', 'A monarch with jewelled wings, on the back of your cards.', 75000, 'DUST'::"ShopCurrency", 'papillon'),
  ('Dos Koï', 'Koi card back', 'Deux carpes qui tournent autour d’un lotus, au dos de tes cartes.', 'Two koi circling a lotus, on the back of your cards.', 150000, 'DUST'::"ShopCurrency", 'koi'),
  ('Dos Galaxie', 'Galaxy card back', 'Une spirale d’étoiles et ses planètes, au dos de tes cartes.', 'A spiral of stars and its planets, on the back of your cards.', 300000, 'DUST'::"ShopCurrency", 'galaxie'),
  ('Dos Scarabée', 'Scarab card back', 'Un scarabée d’or et de turquoise sous son soleil, au dos de tes cartes.', 'A scarab of gold and turquoise under its sun, on the back of your cards.', 1500000, 'GOLD'::"ShopCurrency", 'scarabee'),
  ('Dos Coffre royal', 'Royal Chest card back', 'Un coffre qui déborde d’or et de gemmes, au dos de tes cartes.', 'A chest brimming with gold and gems, on the back of your cards.', 5000000, 'GOLD'::"ShopCurrency", 'coffre-royal')
) AS v(name_fr, name_en, desc_fr, desc_en, cost, currency, code)
WHERE NOT EXISTS (
  SELECT 1 FROM "ShopItem" s WHERE s.value ->> 'cardBack' = v.code
);
