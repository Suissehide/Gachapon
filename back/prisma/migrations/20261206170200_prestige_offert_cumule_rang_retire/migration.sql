-- Joueurs qui ont fait un prestige classique en gardant leur jeton offert,
-- puis l'ont utilisé : le prestige offert devait remplacer le premier, pas s'y
-- ajouter. Le rang en trop est retiré.
--
-- Reconnus à leur archive de rang 2 : le jeton était encore là au second
-- prestige (le premier ne l'avait pas consommé), et il est parti depuis.
BEGIN;

CREATE TEMP TABLE corrected ON COMMIT DROP AS
SELECT u.id AS "userId"
FROM "User" u
JOIN "PrestigeArchive" a ON a."userId" = u.id AND a.rank = 2
WHERE u."prestigeRank" = 2
  AND u."freePrestigeTokens" = 0
  AND COALESCE((a.snapshot -> 'user' ->> 'freePrestigeTokens')::int, 0) >= 1;

-- Arbre remis à zéro, points investis rendus, moins ceux du rang retiré.
UPDATE "User" u
SET "skillPoints" = GREATEST(
      0,
      u."skillPoints" + COALESCE(s.total, 0) - COALESCE(
        (SELECT g.value::int FROM "GlobalConfig" g WHERE g.key = 'prestige.pointsPerRank'),
        15
      )
    ),
    "prestigeRank" = 1,
    "prestigeCorrectionNoticePending" = true
FROM corrected c
LEFT JOIN (
  SELECT us."userId", SUM(l.cost) AS total
  FROM "UserSkill" us
  JOIN "SkillNodeLevel" l ON l."nodeId" = us."nodeId" AND l.level <= us.level
  GROUP BY us."userId"
) s ON s."userId" = c."userId"
WHERE u.id = c."userId";

DELETE FROM "UserSkill" us USING corrected c WHERE us."userId" = c."userId";

-- Récompenses de la partie en cours (`p2:`) rattachées au rang 1 ; celles que
-- le rang 1 avait déjà versées partent, elles se regagneront au vrai rang 2.
DELETE FROM "UserRewards" r2
USING corrected c
WHERE r2."userId" = c."userId"
  AND r2."sourceId" LIKE 'p2:%'
  AND EXISTS (
    SELECT 1 FROM "UserRewards" r1
    WHERE r1."userId" = r2."userId"
      AND r1.source = r2.source
      AND r1."sourceId" = 'p1:' || substr(r2."sourceId", 4)
  );

UPDATE "UserRewards" r
SET "sourceId" = 'p1:' || substr(r."sourceId", 4)
FROM corrected c
WHERE r."userId" = c."userId" AND r."sourceId" LIKE 'p2:%';

UPDATE "UserAchievement" ua
SET "rewardedRank" = 1
FROM corrected c
WHERE ua."userId" = c."userId" AND ua."rewardedRank" > 1;

COMMIT;
