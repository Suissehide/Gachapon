-- Remise à zéro unique de l'arbre au déploiement du lot 3 : les points
-- investis sont rendus. Chaque niveau coûtait 1 avant le lot 3, donc
-- SUM("level") = points dépensés. Les joueurs sans UserSkill ne sont ni
-- crédités ni notifiés.
BEGIN;

UPDATE "User" u
SET "skillPoints" = u."skillPoints" + s.total,
    "skillTreeResetNoticePending" = true
FROM (SELECT "userId", SUM("level") AS total FROM "UserSkill" GROUP BY "userId") s
WHERE u.id = s."userId";

DELETE FROM "UserSkill";

COMMIT;
