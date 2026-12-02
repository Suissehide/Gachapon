-- Les comptes passés au prestige avant que celui-ci efface les quêtes uniques
-- les refont, comme après un prestige. Une récompense non encore réclamée
-- est gardée avec sa quête, pour rester réclamable.
DELETE FROM "UserRewards"
WHERE "source" = 'QUEST'
  AND "sourceId" LIKE '%:oneshot'
  AND "claimedAt" IS NOT NULL
  AND "userId" IN (SELECT "id" FROM "User" WHERE "prestigeRank" > 0);

DELETE FROM "UserQuest" uq
USING "Quest" q
WHERE uq."questId" = q."id"
  AND uq."periodKey" = 'oneshot'
  AND uq."userId" IN (SELECT "id" FROM "User" WHERE "prestigeRank" > 0)
  AND NOT EXISTS (
    SELECT 1 FROM "UserRewards" ur
    WHERE ur."userId" = uq."userId"
      AND ur."source" = 'QUEST'
      AND ur."sourceId" = q."key" || ':oneshot'
      AND ur."claimedAt" IS NULL
  );
