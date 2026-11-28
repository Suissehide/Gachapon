-- Arbre du lot 3 : treize nœuds (déblocages, Routine, compromis) et derniers
-- niveaux à 2 points sur Ferveur et Vétéran. Miroir de prisma/seed/skills.ts
-- (le déploiement ne reseede jamais). Rejouable sans effet :
--   - un nœud n'est créé que si aucun nœud de son effectType n'existe ;
--   - un coût n'est relevé que là où il vaut encore 1 ;
--   - niveaux et arêtes en ON CONFLICT DO NOTHING.
-- Les points des joueurs ne sont pas touchés ici.

-- Rendements décroissants : Ferveur 9-12 et Vétéran 11-15 à 2 points.
UPDATE "SkillNodeLevel" l
SET cost = 2
FROM "SkillNode" n
WHERE l."nodeId" = n.id
  AND l.cost = 1
  AND (
    (n."effectType" = 'PULL_XP_BONUS' AND l.level BETWEEN 9 AND 12)
    OR (n."effectType" = 'COMBAT_XP_BONUS' AND l.level BETWEEN 11 AND 15)
  );

-- Nœuds : la vague 2 a pour parent un nœud de la vague 1, invisible dans le
-- même INSERT.
CREATE TEMP TABLE lot3_node (
  wave int, id text, parent_effect text, name_fr text, name_en text,
  description_fr text, description_en text, icon text, max_level int,
  effect_type text, pos_x int, pos_y int, source_handle text, target_handle text
);
INSERT INTO lot3_node VALUES
  (1, 'skill-carnet', 'DAILY_SHOP_SLOT', 'Carnet de commandes', 'Order Book',
    'Débloque les commandes', 'Unlocks orders',
    'ClipboardList', 1, 'UNLOCK_ORDERS', 288, 168, 's-right', 't-left'),
  (1, 'skill-laboratoire', 'DAILY_SHOP_SLOT', 'Laboratoire', 'Laboratory',
    'Débloque l''alchimie', 'Unlocks alchemy',
    'FlaskConical', 1, 'UNLOCK_ALCHEMY', 288, 504, 's-bottom', 't-top'),
  (1, 'skill-education', 'UPGRADE_DUST_DISCOUNT', 'Éducation', 'Tutoring',
    'Réduit le coût en or des niveaux de carte', 'Reduces the gold cost of card levels',
    'GraduationCap', 10, 'CARD_LEVEL_GOLD_DISCOUNT', -216, 504, 's-bottom', 't-top'),
  (1, 'skill-traque', 'PC_VAULT', 'Traque', 'Hunt',
    'Débloque le monstre errant', 'Unlocks the wandering monster',
    'Crosshair', 1, 'UNLOCK_WANDERER', -216, -288, 's-top', 't-bottom'),
  (1, 'skill-prospection', 'GOLD_BONUS', 'Prospection', 'Prospecting',
    'Plus de poussière au farm (campagne et tours)', 'More dust from farming (campaign and towers)',
    'Pickaxe', 3, 'FARM_DUST_BONUS', -408, -312, 's-top', 't-bottom'),
  (1, 'skill-pillard', 'GOLD_BONUS', 'Pillard', 'Raider',
    'Pièces d''équipement plus rares en combat, mais moins d''or et de poussière au farm',
    'Rarer equipment from battles, but less gold and dust from farming',
    'Skull', 1, 'TRADE_PILLAGE', -600, -144, 's-left', 't-right'),
  (1, 'skill-maitre-forgeron', 'EQUIP_UPGRADE_DISCOUNT', 'Maître forgeron', 'Master Smith',
    'Améliorer les équipements coûte moins cher, mais leur recyclage rend moins d''or',
    'Equipment upgrades cost less, but salvaging gives less gold',
    'Wrench', 1, 'TRADE_FORGE', -792, -144, 's-top', 't-bottom'),
  (1, 'skill-brocanteur', 'SALVAGE_BONUS', 'Brocanteur', 'Junk Dealer',
    'Plus d''or au recyclage des équipements, mais leur amélioration coûte plus cher',
    'More gold when salvaging equipment, but upgrading it costs more',
    'PackageOpen', 1, 'TRADE_SALVAGE', -792, 144, 's-left', 't-right'),
  (1, 'skill-endurant', 'COMBAT_XP_BONUS', 'Endurant', 'Enduring',
    'Chance qu''un combat de farm ne coûte pas d''énergie, mais moins d''or et de poussière au farm',
    'Chance for a farming battle to cost no energy, but less gold and dust from farming',
    'Dumbbell', 1, 'TRADE_ENDURANCE', -600, 312, 's-left', 't-right'),
  (2, 'skill-comptoir', 'UNLOCK_ORDERS', 'Comptoir', 'Counter',
    'Emplacements de commande supplémentaires', 'Extra order slots',
    'Inbox', 2, 'ORDER_SLOTS', 432, 168, 's-right', 't-left'),
  (2, 'skill-commis', 'UNLOCK_ORDERS', 'Commis', 'Clerk',
    'Réduit le délai d''arrivée des nouvelles commandes', 'Reduces the wait before new orders arrive',
    'Clock', 4, 'ORDER_COOLDOWN', 432, 336, 's-right', 't-left'),
  (2, 'skill-diplomate', 'UNLOCK_ORDERS', 'Diplomate', 'Diplomat',
    'Renvois de commande gratuits supplémentaires par jour', 'Extra free order dismissals per day',
    'Handshake', 2, 'ORDER_FREE_DISMISS', 432, 504, 's-bottom', 't-top'),
  (2, 'skill-pisteur', 'UNLOCK_WANDERER', 'Pisteur', 'Tracker',
    'Le monstre errant reste plus longtemps', 'The wandering monster stays longer',
    'Footprints', 3, 'WANDERER_DURATION', -288, -456, 's-top', 't-bottom');

INSERT INTO "SkillNode" (id, "branchId", "nameFr", "nameEn", "descriptionFr",
  "descriptionEn", icon, "maxLevel", "effectType", "posX", "posY")
SELECT d.id, p."branchId", d.name_fr, d.name_en, d.description_fr,
  d.description_en, d.icon, d.max_level, d.effect_type::"SkillEffectType", d.pos_x, d.pos_y
FROM lot3_node d
JOIN LATERAL (
  SELECT "branchId" FROM "SkillNode"
  WHERE "effectType" = d.parent_effect::"SkillEffectType" LIMIT 1
) p ON true
WHERE d.wave = 1
  AND NOT EXISTS (
    SELECT 1 FROM "SkillNode" WHERE "effectType" = d.effect_type::"SkillEffectType"
  );

INSERT INTO "SkillNode" (id, "branchId", "nameFr", "nameEn", "descriptionFr",
  "descriptionEn", icon, "maxLevel", "effectType", "posX", "posY")
SELECT d.id, p."branchId", d.name_fr, d.name_en, d.description_fr,
  d.description_en, d.icon, d.max_level, d.effect_type::"SkillEffectType", d.pos_x, d.pos_y
FROM lot3_node d
JOIN LATERAL (
  SELECT "branchId" FROM "SkillNode"
  WHERE "effectType" = d.parent_effect::"SkillEffectType" LIMIT 1
) p ON true
WHERE d.wave = 2
  AND NOT EXISTS (
    SELECT 1 FROM "SkillNode" WHERE "effectType" = d.effect_type::"SkillEffectType"
  );

-- Niveaux : (nœud, niveau, effet, coût, malus).
INSERT INTO "SkillNodeLevel" ("nodeId", level, effect, cost, malus)
SELECT v.node_id, v.level, v.effect, v.cost, v.malus
FROM (
  VALUES
    ('skill-carnet', 1, 1, 3, NULL::float8),
    ('skill-laboratoire', 1, 1, 3, NULL),
    ('skill-traque', 1, 1, 3, NULL),
    ('skill-comptoir', 1, 1, 2, NULL), ('skill-comptoir', 2, 2, 2, NULL),
    ('skill-commis', 1, 15, 1, NULL), ('skill-commis', 2, 30, 1, NULL),
    ('skill-commis', 3, 45, 1, NULL), ('skill-commis', 4, 60, 1, NULL),
    ('skill-diplomate', 1, 1, 2, NULL), ('skill-diplomate', 2, 2, 2, NULL),
    ('skill-pisteur', 1, 30, 1, NULL), ('skill-pisteur', 2, 60, 1, NULL),
    ('skill-pisteur', 3, 90, 1, NULL),
    ('skill-prospection', 1, 10, 1, NULL), ('skill-prospection', 2, 18, 1, NULL),
    ('skill-prospection', 3, 25, 2, NULL),
    ('skill-brocanteur', 1, 25, 3, 10),
    ('skill-maitre-forgeron', 1, 10, 3, 25),
    ('skill-pillard', 1, 15, 3, 15),
    ('skill-endurant', 1, 10, 3, 12)
) AS v(node_id, level, effect, cost, malus)
WHERE EXISTS (SELECT 1 FROM "SkillNode" WHERE id = v.node_id)
ON CONFLICT DO NOTHING;

-- Éducation : -3 % par niveau, les cinq derniers à 2 points.
INSERT INTO "SkillNodeLevel" ("nodeId", level, effect, cost)
SELECT 'skill-education', g, g * 3, CASE WHEN g <= 5 THEN 1 ELSE 2 END
FROM generate_series(1, 10) g
WHERE EXISTS (SELECT 1 FROM "SkillNode" WHERE id = 'skill-education')
ON CONFLICT DO NOTHING;

-- Arêtes : seulement vers les nœuds créés par cette migration.
INSERT INTO "SkillEdge" ("fromNodeId", "toNodeId", "minLevel", "sourceHandle", "targetHandle")
SELECT p.id, d.id, 1, d.source_handle, d.target_handle
FROM lot3_node d
JOIN "SkillNode" c ON c.id = d.id
JOIN "SkillNode" p ON p."effectType" = d.parent_effect::"SkillEffectType"
ON CONFLICT DO NOTHING;

DROP TABLE lot3_node;
