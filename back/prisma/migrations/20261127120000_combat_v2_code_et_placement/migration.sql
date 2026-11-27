-- AlterTable
ALTER TABLE "Card" ADD COLUMN     "code" TEXT;

-- AlterTable
ALTER TABLE "UserCombatTeam" ADD COLUMN     "cells" JSONB;

-- CreateIndex
CREATE UNIQUE INDEX "Card_code_key" ON "Card"("code");


-- Le code d'une carte est le nom de fichier de son illustration quand il a la
-- forme d'un code de roster, et lui seul (« copie_HUM-037.png » n'en est pas un). Un code porté par deux cartes n'est donné à
-- aucune : l'unicité prime.
WITH candidats AS (
  SELECT id, substring("imageUrl" from '(?:^|/)([A-Z]{2,4}-[0-9]{3})\.[A-Za-z0-9]+$') AS code
  FROM "Card"
  WHERE "imageUrl" IS NOT NULL
), uniques AS (
  SELECT code FROM candidats WHERE code IS NOT NULL GROUP BY code HAVING count(*) = 1
)
UPDATE "Card" c SET "code" = k.code
FROM candidats k JOIN uniques u ON u.code = k.code
WHERE c.id = k.id;
