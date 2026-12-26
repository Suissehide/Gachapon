-- Revue du catalogue : 7 cartes dont le rôle contredisait l'illustration et 15
-- cartes dont l'élément la contredisait. Tiré de scripts/roster-sync-sql.ts,
-- réduit aux cartes changées. Les sorts vivent dans le code.
UPDATE "Card" c
SET "element" = v."element"::"CardElement",
    "archetype" = v."archetype"::"CardArchetype",
    "rarity" = v."rarity"::"CardRarity",
    -- Une carte qui change de rareté prend le poids de tirage de la nouvelle.
    "dropWeight" = CASE
      WHEN c."rarity"::text = v."rarity" THEN c."dropWeight"
      ELSE CASE v."rarity"
        WHEN 'COMMON' THEN 85
        WHEN 'UNCOMMON' THEN 38
        WHEN 'RARE' THEN 16
        WHEN 'EPIC' THEN 4
        ELSE 1
      END
    END
FROM (VALUES
  ('ANG-005', 'FIRE', 'FIGHTER', 'COMMON'),
  ('ANG-011', 'FIRE', 'BALANCED', 'COMMON'),
  ('ANG-015', 'WATER', 'BALANCED', 'COMMON'),
  ('DEM-031', 'FIRE', 'TANK', 'LEGENDARY'),
  ('DRA-001', 'NATURE', 'FIGHTER', 'COMMON'),
  ('DRA-003', 'FIRE', 'FIGHTER', 'COMMON'),
  ('DRA-004', 'WATER', 'MAGE', 'COMMON'),
  ('DRA-005', 'NATURE', 'FIGHTER', 'COMMON'),
  ('DRA-013', 'FIRE', 'FIGHTER', 'COMMON'),
  ('DRA-014', 'WATER', 'MAGE', 'COMMON'),
  ('DRA-022', 'WATER', 'FIGHTER', 'RARE'),
  ('DRA-024', 'FIRE', 'MAGE', 'RARE'),
  ('DRA-025', 'WATER', 'TANK', 'EPIC'),
  ('ELF-006', 'FIRE', 'BALANCED', 'COMMON'),
  ('ELF-017', 'WATER', 'BALANCED', 'UNCOMMON'),
  ('GOB-017', 'NATURE', 'FIGHTER', 'COMMON'),
  ('LAM-028', 'NATURE', 'SUPPORT', 'RARE'),
  ('NAI-023', 'FIRE', 'FIGHTER', 'RARE'),
  ('NAI-028', 'FIRE', 'FIGHTER', 'RARE'),
  ('PUA-015', 'FIRE', 'RANGER', 'COMMON'),
  ('SIR-001', 'WATER', 'TANK', 'COMMON'),
  ('SIR-008', 'WATER', 'SUPPORT', 'COMMON')
) AS v("code", "element", "archetype", "rarity")
WHERE c."code" = v."code"
  AND (c."element"::text, c."archetype"::text, c."rarity"::text)
      IS DISTINCT FROM (v."element", v."archetype", v."rarity");
