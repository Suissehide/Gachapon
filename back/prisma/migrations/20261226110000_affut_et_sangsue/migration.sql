-- Bonus de set : Affût 25 -> 14 % de chance de critique, Sangsue 8 -> 12 % de
-- vol de vie (config.service.ts, DEFAULTS). GlobalConfig est create-only.
-- Gardé par « config encore à l'ancienne valeur », pour laisser survivre un
-- réglage fait depuis /admin.
UPDATE "GlobalConfig" SET "value" = '14', "updatedAt" = now()
WHERE "key" = 'set.affutCritRatePct' AND "value"::numeric = 25;

UPDATE "GlobalConfig" SET "value" = '12', "updatedAt" = now()
WHERE "key" = 'set.sangsueLifestealPct' AND "value"::numeric = 8;
