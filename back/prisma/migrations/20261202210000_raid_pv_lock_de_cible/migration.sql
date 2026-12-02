-- PV de raid remis à l'échelle du contenu recalibré (cibles gardées tant
-- qu'elles sont à portée, bond d'ouverture des assassins différé). AUCUN
-- changement de schéma.
--
-- Les raids en cours gardent leurs proportions : barre et contributions
-- passent à la même échelle. Un raid tué n'est pas touché. La configuration
-- ne bouge que si elle porte encore l'ancien défaut, pour laisser survivre un
-- réglage manuel fait depuis /admin.
UPDATE "RaidAttack" a SET "damage" = round(a."damage" * 4484677.0 / 4487659)
FROM "TeamRaid" r WHERE a."raidId" = r."id" AND r."killedAt" IS NULL;
UPDATE "TeamRaid"
SET "hp" = round("hp" * 4484677.0 / 4487659),
    "maxHp" = round("maxHp" * 4484677.0 / 4487659)
WHERE "killedAt" IS NULL;

UPDATE "GlobalConfig" SET "value" = '4484677'
WHERE "key" = 'raid.baseHpPerMember' AND "value" = '4487659';
UPDATE "GlobalConfig" SET "value" = '7388'
WHERE "key" = 'teamPoints.damagePerPoint' AND "value" = '7393';
