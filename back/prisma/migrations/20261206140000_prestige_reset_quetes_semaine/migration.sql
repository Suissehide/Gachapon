-- Joueurs ayant fait un prestige pendant la semaine en cours : leurs quêtes de
-- la semaine validées avant le prestige se refont, et les récompenses touchées
-- pour ces quêtes (bonus de semaine compris) sont retirées pour être regagnées.
-- Ce qui a été accompli après le prestige n'est pas touché.
WITH week AS (
  SELECT date_trunc('week', now() AT TIME ZONE 'UTC') AS start,
         to_char(date_trunc('week', now() AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS key
),
last_prestige AS (
  SELECT p."userId", max(p."createdAt") AS at
  FROM "PrestigeArchive" p, week
  WHERE p."createdAt" >= week.start
  GROUP BY p."userId"
)
DELETE FROM "UserQuest" uq
USING last_prestige lp, week
WHERE uq."userId" = lp."userId"
  AND uq."periodKey" = week.key
  AND uq."completed" = true
  AND uq."completedAt" <= lp.at;

WITH week AS (
  SELECT date_trunc('week', now() AT TIME ZONE 'UTC') AS start,
         to_char(date_trunc('week', now() AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS key
),
last_prestige AS (
  SELECT p."userId", max(p."createdAt") AS at
  FROM "PrestigeArchive" p, week
  WHERE p."createdAt" >= week.start
  GROUP BY p."userId"
)
DELETE FROM "UserRewards" ur
USING last_prestige lp, week
WHERE ur."userId" = lp."userId"
  AND ur."source" = 'QUEST'
  AND ur."sourceId" LIKE '%:' || week.key
  AND ur."createdAt" <= lp.at;
