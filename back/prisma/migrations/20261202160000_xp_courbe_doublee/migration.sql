-- XP : chaque niveau demande deux fois plus d'XP (xp.base 500 → 1000,
-- xp.slope 220 → 440) et le bonus d'XP d'équipe passe de +30 % à +15 % au
-- plafond (teamPerk.xp.perRank 3 → 1,5).
--
-- La courbe est linéaire en base et en pente : doubler l'XP de chaque joueur
-- le garde exactement au même niveau, au point près. Le doublement est gardé
-- par l'ancienne valeur de xp.base, dans la même transaction que sa mise à
-- jour : rejouée, la migration ne double rien une seconde fois.
--
-- Le bootstrap de GlobalConfig est create-only et purge Redis au démarrage.
-- L'ancien conteneur doit être arrêté AVANT cette migration : avec l'ancienne
-- courbe en cache, une XP doublée ferait monter les joueurs de niveaux.
BEGIN;

UPDATE "User" SET xp = xp * 2
WHERE EXISTS (
  SELECT 1 FROM "GlobalConfig" WHERE key = 'xp.base' AND value = '500'
);

UPDATE "GlobalConfig" SET value = '1000', "updatedAt" = now()
WHERE key = 'xp.base' AND value = '500';
UPDATE "GlobalConfig" SET value = '440', "updatedAt" = now()
WHERE key = 'xp.slope' AND value = '220';
UPDATE "GlobalConfig" SET value = '1.5', "updatedAt" = now()
WHERE key = 'teamPerk.xp.perRank' AND value = '3';

COMMIT;
