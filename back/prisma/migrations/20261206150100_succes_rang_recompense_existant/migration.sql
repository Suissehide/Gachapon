-- Rang de prestige auquel chaque succès débloqué a été payé : le nombre de
-- prestiges faits avant son déblocage.
UPDATE "UserAchievement" ua
SET "rewardedRank" = sub.n
FROM (
  SELECT ua2.id, count(p.id)::int AS n
  FROM "UserAchievement" ua2
  JOIN "PrestigeArchive" p
    ON p."userId" = ua2."userId" AND p."createdAt" < ua2."unlockedAt"
  GROUP BY ua2.id
) sub
WHERE ua.id = sub.id;

-- Les compteurs des succès à regagner repartent de zéro, comme au prestige.
DELETE FROM "UserAchievementProgress" uap
USING "UserAchievement" ua, "User" u
WHERE ua."userId" = uap."userId"
  AND ua."achievementId" = uap."achievementId"
  AND u.id = ua."userId"
  AND ua."rewardedRank" < u."prestigeRank";
