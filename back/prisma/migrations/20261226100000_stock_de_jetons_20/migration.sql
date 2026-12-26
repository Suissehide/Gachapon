-- Stock de jetons de base : tokenMaxStock 10 -> 20 (config.service.ts,
-- DEFAULTS). GlobalConfig est create-only. Gardé par « config encore à
-- l'ancienne valeur », pour laisser survivre un réglage fait depuis /admin.
UPDATE "GlobalConfig" SET "value" = '20', "updatedAt" = now()
WHERE "key" = 'tokenMaxStock' AND "value"::numeric = 10;
