-- Dix cartes dont le sort sert surtout l'équipe passent en Soutien (classeur
-- tcg_kit, colonne « Archétype ») : il n'y avait que 46 soutiens sur 602, et
-- aucun chez les nains, dragons, morts-vivants ni puazis. Leurs sorts sont
-- remis au budget Soutien dans content/spells/.
--
-- Migration de DONNÉES : le déploiement ne seede jamais. Valeurs absolues,
-- idempotent.

UPDATE "Card"
SET "archetype" = 'SUPPORT'::"CardArchetype"
WHERE "code" IN (
  'ANG-026',
  'CEN-023',
  'DRA-030',
  'DRE-002',
  'DRE-011',
  'HUM-009',
  'LAM-010',
  'MOR-031',
  'NAI-027',
  'PUA-010'
)
  AND "archetype" <> 'SUPPORT'::"CardArchetype";
