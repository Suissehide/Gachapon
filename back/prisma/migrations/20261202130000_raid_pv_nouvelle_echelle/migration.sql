-- PV de raid remis à l'échelle du contenu recalibré (avantage élémentaire
-- ×1,15 / ×0,85, sorts Lumière/Ténèbres renforcés). AUCUN changement de schéma.
--
-- Les raids en cours gardent leurs proportions : barre et contributions
-- passent à la même échelle. Un raid tué n'est pas touché. La configuration
-- ne bouge que si elle porte encore l'ancien défaut, pour laisser survivre un
-- réglage manuel fait depuis /admin.
UPDATE "RaidAttack" a SET "damage" = round(a."damage" * 4487659.0 / 4173384)
FROM "TeamRaid" r WHERE a."raidId" = r."id" AND r."killedAt" IS NULL;
UPDATE "TeamRaid"
SET "hp" = round("hp" * 4487659.0 / 4173384),
    "maxHp" = round("maxHp" * 4487659.0 / 4173384)
WHERE "killedAt" IS NULL;

UPDATE "GlobalConfig" SET "value" = '4487659'
WHERE "key" = 'raid.baseHpPerMember' AND "value" = '4173384';
UPDATE "GlobalConfig" SET "value" = '7393'
WHERE "key" = 'teamPoints.damagePerPoint' AND "value" = '6875';
