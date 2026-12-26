-- PV de raid remis à l'échelle du contenu recalibré après la baisse du set
-- Affût, que porte le joueur de référence. AUCUN changement de schéma.
--
-- Les raids en cours gardent leurs proportions : barre et contributions
-- passent à la même échelle. Un raid tué n'est pas touché. La configuration
-- ne bouge que si elle porte encore l'ancien défaut, pour laisser survivre un
-- réglage manuel fait depuis /admin.
UPDATE "RaidAttack" a SET "damage" = round(a."damage" * 4206350.0 / 4475288)
FROM "TeamRaid" r WHERE a."raidId" = r."id" AND r."killedAt" IS NULL;
UPDATE "TeamRaid"
SET "hp" = round("hp" * 4206350.0 / 4475288),
    "maxHp" = round("maxHp" * 4206350.0 / 4475288)
WHERE "killedAt" IS NULL;

UPDATE "GlobalConfig" SET "value" = '4206350'
WHERE "key" = 'raid.baseHpPerMember' AND "value" = '4475288';
UPDATE "GlobalConfig" SET "value" = '6930'
WHERE "key" = 'teamPoints.damagePerPoint' AND "value" = '7373';
