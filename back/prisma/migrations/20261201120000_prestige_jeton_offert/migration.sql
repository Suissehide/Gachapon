-- AlterTable
ALTER TABLE "User" ADD COLUMN     "freePrestigeTokens" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "prestigeGiftNoticePending" BOOLEAN NOT NULL DEFAULT false;

-- Un prestige offert à chaque joueur déjà inscrit (pas aux invités), annoncé par un message.
UPDATE "User" SET "freePrestigeTokens" = 1, "prestigeGiftNoticePending" = true
WHERE "role" <> 'GUEST';
