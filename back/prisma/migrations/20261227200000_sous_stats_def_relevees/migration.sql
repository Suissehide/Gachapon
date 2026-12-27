-- Sous-stats de DEF relevées (config.service.ts, DEFAULTS) :
--   defFlat 5-15 -> 15-45 (x3)
--   defPct  3-8  -> 6-16  (x2), avec ses propres clés de config
--
-- Migration de DONNEES : GlobalConfig est create-only. Les pieces deja tirees
-- sont rescalees du meme facteur, sinon tout l'inventaire existant serait
-- inferieur aux nouveaux drops.

-- DEF plate : pieces, puis config. Garde par « config encore a l'ancienne
-- valeur » : un reglage fait depuis /admin n'est pas ecrase.
UPDATE "UserEquipment" ue
SET substats = (
  SELECT jsonb_agg(
    CASE
      WHEN e->>'key' = 'defFlat'
        THEN jsonb_set(e, '{value}', to_jsonb(round((e->>'value')::numeric * 3)))
      ELSE e
    END
    ORDER BY ord
  )
  FROM jsonb_array_elements(ue.substats) WITH ORDINALITY AS a(e, ord)
)
WHERE ue.substats @> '[{"key": "defFlat"}]'::jsonb
  AND COALESCE((SELECT value::numeric FROM "GlobalConfig" WHERE key = 'equip.substatDefFlatMin'), 5) = 5
  AND COALESCE((SELECT value::numeric FROM "GlobalConfig" WHERE key = 'equip.substatDefFlatMax'), 15) = 15;

UPDATE "GlobalConfig" SET value = '15', "updatedAt" = now()
WHERE key = 'equip.substatDefFlatMin' AND value::numeric = 5;
UPDATE "GlobalConfig" SET value = '45', "updatedAt" = now()
WHERE key = 'equip.substatDefFlatMax' AND value::numeric = 15;

-- DEF en % : elle quitte la plage commune des % (equip.substatPct*). Ses deux
-- cles sont creees au demarrage par le bootstrap ; leur absence dit que les
-- pieces sont encore a l'ancienne echelle.
UPDATE "UserEquipment" ue
SET substats = (
  SELECT jsonb_agg(
    CASE
      WHEN e->>'key' = 'defPct'
        THEN jsonb_set(e, '{value}', to_jsonb(round((e->>'value')::numeric * 2)))
      ELSE e
    END
    ORDER BY ord
  )
  FROM jsonb_array_elements(ue.substats) WITH ORDINALITY AS a(e, ord)
)
WHERE ue.substats @> '[{"key": "defPct"}]'::jsonb
  AND NOT EXISTS (SELECT 1 FROM "GlobalConfig" WHERE key = 'equip.substatDefPctMin');
