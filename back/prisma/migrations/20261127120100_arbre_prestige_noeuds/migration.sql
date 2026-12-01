-- Arbre agrandi pour le prestige : paliers ajoutés à huit nœuds et deux
-- nœuds de remontée. Miroir de prisma/seed/skills.ts (le déploiement ne
-- reseede jamais). Chaque bloc est gardé par l'effectType ET l'ancien
-- maxLevel, pour ne pas écraser une retouche faite depuis l'admin.
-- Les points de compétence des joueurs ne sont PAS recalculés : ils
-- contiennent les points de prestige.

-- Paliers ajoutés : (effectType, ancien maxLevel, niveau, effet)
WITH ext(effect_type, old_max, level, effect) AS (
  VALUES
    ('PULL_XP_BONUS', 4, 5, 15), ('PULL_XP_BONUS', 4, 6, 18),
    ('PULL_XP_BONUS', 4, 7, 21), ('PULL_XP_BONUS', 4, 8, 24),
    ('PULL_XP_BONUS', 4, 9, 28), ('PULL_XP_BONUS', 4, 10, 32),
    ('PULL_XP_BONUS', 4, 11, 36), ('PULL_XP_BONUS', 4, 12, 40),
    ('COMBAT_XP_BONUS', 5, 6, 20), ('COMBAT_XP_BONUS', 5, 7, 24),
    ('COMBAT_XP_BONUS', 5, 8, 28), ('COMBAT_XP_BONUS', 5, 9, 32),
    ('COMBAT_XP_BONUS', 5, 10, 36), ('COMBAT_XP_BONUS', 5, 11, 40),
    ('COMBAT_XP_BONUS', 5, 12, 45), ('COMBAT_XP_BONUS', 5, 13, 50),
    ('COMBAT_XP_BONUS', 5, 14, 55), ('COMBAT_XP_BONUS', 5, 15, 60),
    ('DUST_HARVEST', 5, 6, 33), ('DUST_HARVEST', 5, 7, 36), ('DUST_HARVEST', 5, 8, 40),
    ('UPGRADE_DUST_DISCOUNT', 5, 6, 32), ('UPGRADE_DUST_DISCOUNT', 5, 7, 34),
    ('UPGRADE_DUST_DISCOUNT', 5, 8, 36),
    ('GOLD_BONUS', 4, 5, 16), ('GOLD_BONUS', 4, 6, 19), ('GOLD_BONUS', 4, 7, 22),
    ('SALVAGE_BONUS', 3, 4, 40), ('SALVAGE_BONUS', 3, 5, 50), ('SALVAGE_BONUS', 3, 6, 60),
    ('EQUIP_UPGRADE_DISCOUNT', 3, 4, 18), ('EQUIP_UPGRADE_DISCOUNT', 3, 5, 21),
    ('EQUIP_UPGRADE_DISCOUNT', 3, 6, 24),
    ('VARIANT_LUCK', 5, 6, 16), ('VARIANT_LUCK', 5, 7, 18), ('VARIANT_LUCK', 5, 8, 20)
),
targets AS (
  SELECT n.id, e.effect_type, max(e.level) AS new_max
  FROM "SkillNode" n
  JOIN ext e ON n."effectType" = e.effect_type::"SkillEffectType"
    AND n."maxLevel" = e.old_max
  GROUP BY n.id, e.effect_type
),
inserted AS (
  INSERT INTO "SkillNodeLevel" ("nodeId", level, effect)
  SELECT t.id, e.level, e.effect
  FROM targets t
  JOIN ext e ON e.effect_type = t.effect_type
  ON CONFLICT DO NOTHING
  RETURNING "nodeId"
)
UPDATE "SkillNode" n
SET "maxLevel" = t.new_max
FROM targets t
WHERE n.id = t.id;

-- Héritage (MILESTONE_BONUS), au-dessus de Ferveur dans sa branche.
INSERT INTO "SkillNode" (id, "branchId", "nameFr", "nameEn", "descriptionFr",
  "descriptionEn", icon, "maxLevel", "effectType", "posX", "posY")
SELECT 'skill-heritage', p."branchId", 'Héritage', 'Legacy',
  'Plus de jetons et de poussière aux paliers de niveau',
  'More tokens and dust from level milestones',
  'Landmark', 10, 'MILESTONE_BONUS', -144, -672
FROM "SkillNode" p
WHERE p."effectType" = 'PULL_XP_BONUS'
  AND NOT EXISTS (SELECT 1 FROM "SkillNode" WHERE "effectType" = 'MILESTONE_BONUS')
LIMIT 1;

INSERT INTO "SkillNodeLevel" ("nodeId", level, effect)
SELECT 'skill-heritage', g, g * 10
FROM generate_series(1, 10) g
WHERE EXISTS (SELECT 1 FROM "SkillNode" WHERE id = 'skill-heritage')
ON CONFLICT DO NOTHING;

INSERT INTO "SkillEdge" ("fromNodeId", "toNodeId", "minLevel", "sourceHandle", "targetHandle")
SELECT p.id, 'skill-heritage', 1, 's-top', 't-bottom'
FROM "SkillNode" p
WHERE p."effectType" = 'PULL_XP_BONUS'
  AND EXISTS (SELECT 1 FROM "SkillNode" WHERE id = 'skill-heritage')
ON CONFLICT DO NOTHING;

-- Déjà-vu (FIRST_CLEAR_BONUS), sous Vétéran dans sa branche.
INSERT INTO "SkillNode" (id, "branchId", "nameFr", "nameEn", "descriptionFr",
  "descriptionEn", icon, "maxLevel", "effectType", "posX", "posY")
SELECT 'skill-deja-vu', p."branchId", 'Déjà-vu', 'Déjà vu',
  'Plus d''or et d''XP au premier passage d''un étage',
  'More gold and XP the first time you clear a stage or floor',
  'History', 15, 'FIRST_CLEAR_BONUS', -408, 312
FROM "SkillNode" p
WHERE p."effectType" = 'COMBAT_XP_BONUS'
  AND NOT EXISTS (SELECT 1 FROM "SkillNode" WHERE "effectType" = 'FIRST_CLEAR_BONUS')
LIMIT 1;

INSERT INTO "SkillNodeLevel" ("nodeId", level, effect)
SELECT 'skill-deja-vu', g, g * 4
FROM generate_series(1, 15) g
WHERE EXISTS (SELECT 1 FROM "SkillNode" WHERE id = 'skill-deja-vu')
ON CONFLICT DO NOTHING;

INSERT INTO "SkillEdge" ("fromNodeId", "toNodeId", "minLevel", "sourceHandle", "targetHandle")
SELECT p.id, 'skill-deja-vu', 1, 's-bottom', 't-top'
FROM "SkillNode" p
WHERE p."effectType" = 'COMBAT_XP_BONUS'
  AND EXISTS (SELECT 1 FROM "SkillNode" WHERE id = 'skill-deja-vu')
ON CONFLICT DO NOTHING;
