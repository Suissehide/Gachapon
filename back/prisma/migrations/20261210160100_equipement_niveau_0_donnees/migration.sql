-- Les pièces démarrent désormais au niveau 0 (EQUIP_START_LEVEL) : chaque pièce
-- existante descend d'un niveau. Les formules suivent le même décalage
-- (bonus × (1 + 0,1 × niveau), coût base × exp^niveau), donc une pièce garde
-- exactement ses stats et le prix de sa prochaine amélioration. Une pièce au
-- maximum (12) passe à 11 et peut gagner un niveau de plus.
UPDATE "UserEquipment" SET "level" = GREATEST(0, "level" - 1);
