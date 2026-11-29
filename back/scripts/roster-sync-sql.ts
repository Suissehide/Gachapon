// Imprime l'instruction SQL qui aligne l'élément, l'archétype et la rareté
// des cartes en base sur le roster. Sert à écrire une migration de données
// quand le roster change.
//   npx tsx scripts/roster-sync-sql.ts
import { CARD_ROSTER } from '../src/main/domain/content/card-roster'

const rows = Object.entries(CARD_ROSTER)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(
    ([code, card]) =>
      `  ('${code}', '${card.element}', '${card.archetype}', '${card.rarity}')`,
  )

console.log(`UPDATE "Card" c
SET "element" = v."element"::"CardElement",
    "archetype" = v."archetype"::"CardArchetype",
    "rarity" = v."rarity"::"CardRarity",
    -- Une carte qui change de rareté prend le poids de tirage de la nouvelle.
    "dropWeight" = CASE
      WHEN c."rarity"::text = v."rarity" THEN c."dropWeight"
      ELSE CASE v."rarity"
        WHEN 'COMMON' THEN 85
        WHEN 'UNCOMMON' THEN 38
        WHEN 'RARE' THEN 16
        WHEN 'EPIC' THEN 4
        ELSE 1
      END
    END
FROM (VALUES
${rows.join(',\n')}
) AS v("code", "element", "archetype", "rarity")
WHERE c."code" = v."code"
  AND (c."element"::text, c."archetype"::text, c."rarity"::text)
      IS DISTINCT FROM (v."element", v."archetype", v."rarity");`)
