-- AlterTable
ALTER TABLE "RaidAttack" ALTER COLUMN "damage" SET DATA TYPE BIGINT;

-- AlterTable
ALTER TABLE "TeamRaid" ALTER COLUMN "maxHp" SET DATA TYPE BIGINT,
ALTER COLUMN "hp" SET DATA TYPE BIGINT;


-- Les PV de raid changent d'unité avec le moteur de grille. Les raids en
-- cours gardent leurs proportions : barre et contributions sont remises à la
-- même échelle. Un raid tué n'est pas touché.
UPDATE "RaidAttack" a SET "damage" = round(a."damage" * 4110634.0 / 246000)
FROM "TeamRaid" r WHERE a."raidId" = r."id" AND r."killedAt" IS NULL;
UPDATE "TeamRaid"
SET "hp" = round("hp" * 4110634.0 / 246000),
    "maxHp" = round("maxHp" * 4110634.0 / 246000)
WHERE "killedAt" IS NULL;

-- La configuration n'est remplacée que si elle porte encore l'ancien défaut.
-- Le diviseur des points d'équipe suit les PV, sinon un raid rapporterait
-- seize fois plus de points.
UPDATE "GlobalConfig" SET "value" = '4110634'
WHERE "key" = 'raid.baseHpPerMember' AND "value" = '246000';
UPDATE "GlobalConfig" SET "value" = '6772'
WHERE "key" = 'teamPoints.damagePerPoint' AND "value" = '405';
