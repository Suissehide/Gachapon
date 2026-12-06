-- Le prestige offert remplace le premier prestige : un joueur qui a déjà fait
-- un prestige classique en gardant son jeton le perd.
UPDATE "User"
SET "freePrestigeTokens" = 0
WHERE "prestigeRank" > 0 AND "freePrestigeTokens" > 0;
