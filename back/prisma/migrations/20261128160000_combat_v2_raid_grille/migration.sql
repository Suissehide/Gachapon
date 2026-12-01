-- AlterTable
ALTER TABLE "RaidAttack" ALTER COLUMN "damage" SET DATA TYPE BIGINT;

-- AlterTable
ALTER TABLE "TeamRaid" ALTER COLUMN "maxHp" SET DATA TYPE BIGINT,
ALTER COLUMN "hp" SET DATA TYPE BIGINT;


-- Les PV de raid changent d'unité avec le moteur de grille. Les raids en
-- cours gardent leurs proportions : barre et contributions sont remises à la
-- même échelle. Un raid tué n'est pas touché.
UPDATE "RaidAttack" a SET "damage" = round(a."damage" * 4173384.0 / 246000)
FROM "TeamRaid" r WHERE a."raidId" = r."id" AND r."killedAt" IS NULL;
UPDATE "TeamRaid"
SET "hp" = round("hp" * 4173384.0 / 246000),
    "maxHp" = round("maxHp" * 4173384.0 / 246000)
WHERE "killedAt" IS NULL;

-- La configuration suit la même échelle, quelle que soit sa valeur : une clé
-- restée à l'ancienne unité donnerait au raid suivant une barre seize fois
-- trop courte, ou seize fois trop de points d'équipe. Les anciens défauts
-- prennent exactement les nouveaux.
UPDATE "GlobalConfig"
SET "value" = round("value"::numeric * 4173384 / 246000)::text
WHERE "key" = 'raid.baseHpPerMember';
UPDATE "GlobalConfig"
SET "value" = CASE
  WHEN "value" = '405' THEN '6875'
  ELSE round("value"::numeric * 4173384 / 246000)::text
END
WHERE "key" = 'teamPoints.damagePerPoint';
