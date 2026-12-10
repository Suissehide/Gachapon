-- PV de raid remis à l'échelle du contenu recalibré après le rééquilibrage
-- des archétypes (Assassin PV ×1,2, Tireur ATQ ×1,02) puis du passage de
-- l'équipement au niveau 0 (bonus × (1 + 0,1 × niveau)). AUCUN changement de
-- schéma.
--
-- Les raids en cours gardent leurs proportions : barre et contributions
-- passent à la même échelle. Un raid tué n'est pas touché. La configuration
-- ne bouge que si elle porte encore l'ancien défaut, pour laisser survivre un
-- réglage manuel fait depuis /admin.
UPDATE "RaidAttack" a SET "damage" = round(a."damage" * 4475288.0 / 4484677)
FROM "TeamRaid" r WHERE a."raidId" = r."id" AND r."killedAt" IS NULL;
UPDATE "TeamRaid"
SET "hp" = round("hp" * 4475288.0 / 4484677),
    "maxHp" = round("maxHp" * 4475288.0 / 4484677)
WHERE "killedAt" IS NULL;

UPDATE "GlobalConfig" SET "value" = '4475288'
WHERE "key" = 'raid.baseHpPerMember' AND "value" = '4484677';
UPDATE "GlobalConfig" SET "value" = '7373'
WHERE "key" = 'teamPoints.damagePerPoint' AND "value" = '7388';
