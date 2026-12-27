-- PV de raid remis à l'échelle du contenu recalibré après la hausse des
-- sous-stats de DEF, que porte le joueur de référence. AUCUN changement de schéma.
--
-- Les raids en cours gardent leurs proportions : barre et contributions
-- passent à la même échelle. Un raid tué n'est pas touché. La configuration
-- ne bouge que si elle porte encore l'ancien défaut, pour laisser survivre un
-- réglage manuel fait depuis /admin.
UPDATE "RaidAttack" a SET "damage" = round(a."damage" * 3983794.0 / 4206350)
FROM "TeamRaid" r WHERE a."raidId" = r."id" AND r."killedAt" IS NULL;
UPDATE "TeamRaid"
SET "hp" = round("hp" * 3983794.0 / 4206350),
    "maxHp" = round("maxHp" * 3983794.0 / 4206350)
WHERE "killedAt" IS NULL;

UPDATE "GlobalConfig" SET "value" = '3983794'
WHERE "key" = 'raid.baseHpPerMember' AND "value" = '4206350';
UPDATE "GlobalConfig" SET "value" = '6563'
WHERE "key" = 'teamPoints.damagePerPoint' AND "value" = '6930';
