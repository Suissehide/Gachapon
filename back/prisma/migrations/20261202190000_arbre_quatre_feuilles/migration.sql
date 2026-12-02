-- Quatre feuilles ajoutées, généré depuis prisma/seed/skills.ts comme
-- 20261202140000_arbre_aligne_sur_le_seed : Constance (derrière Réveil),
-- Pourboire (derrière Comptoir), Prime (derrière Pisteur) et Assidu (derrière
-- Destin). Un nœud est reconnu par (branche, nameFr) ; ceux qui ne sont plus
-- dans le seed partent en cascade.
--
-- Points investis rendus et notice « arbre refait » affichée, comme à chaque
-- réécriture. Rejouable sans effet ; sur une base vierge, le seed fait le
-- travail.
BEGIN;

UPDATE "User" u
SET "skillPoints" = u."skillPoints" + s.total,
    "skillTreeResetNoticePending" = true
FROM (
  SELECT us."userId", SUM(l.cost) AS total
  FROM "UserSkill" us
  JOIN "SkillNodeLevel" l ON l."nodeId" = us."nodeId" AND l.level <= us.level
  GROUP BY us."userId"
) s
WHERE u.id = s."userId";

DELETE FROM "UserSkill";
DROP TABLE IF EXISTS canon_node, canon_level, canon_edge;

CREATE TEMP TABLE canon_node (
  new_id text, branch text, name_fr text, name_en text, description_fr text,
  description_en text, icon text, max_level int, effect_type text, pos_x int, pos_y int
) ON COMMIT DROP;
INSERT INTO canon_node VALUES
  ('skill-regeneration', 'Flux', 'Régénération', 'Regeneration', 'Réduit le délai de régénération des jetons', 'Reduces token regeneration time', 'Timer', 5, 'REGEN', -72, -168),
  ('skill-stockage', 'Flux', 'Stockage', 'Storage', 'Augmente le stockage max de jetons', 'Increases max token storage', 'Database', 6, 'TOKEN_VAULT', 72, -168),
  ('skill-multi-jetons', 'Flux', 'Multi-jetons', 'Multi-Token', 'Chance de recevoir plusieurs jetons à la fois', 'Chance to receive several tokens at once', 'Layers', 5, 'MULTI_TOKEN_CHANCE', -72, -336),
  ('skill-tirage-gratuit', 'Flux', 'Tirage gratuit', 'Free Pull', 'Chance de tirer sans consommer de jeton', 'Chance to pull without spending a token', 'Gift', 5, 'FREE_PULL_CHANCE', 72, -336),
  ('skill-reveil', 'Flux', 'Réveil', 'Wake-up', 'Jetons offerts à la première connexion du jour', 'Free tokens on your first login of the day', 'Sunrise', 3, 'WAKE_TOKENS', 0, -504),
  ('skill-ferveur', 'Flux', 'Ferveur', 'Fervor', 'Bonus d''XP par tirage', 'XP bonus per pull', 'BookOpen', 5, 'PULL_XP_BONUS', -144, -504),
  ('skill-heritage', 'Flux', 'Héritage', 'Legacy', 'Plus de jetons et de poussière aux paliers de niveau', 'More tokens and dust from level milestones', 'Landmark', 5, 'MILESTONE_BONUS', -144, -672),
  ('skill-chance', 'Fortune', 'Chance', 'Luck', 'Multiplie les chances de tirer une carte Rare ou mieux (jusqu''à ×1,12)', 'Multiplies the odds of pulling a Rare card or better (up to ×1.12)', 'Star', 5, 'LUCK', 216, -48),
  ('skill-boule-d-or', 'Fortune', 'Boule d''or', 'Golden Ball', 'Chance d''obtenir une boule en or', 'Chance to get a golden ball', 'Trophy', 4, 'GOLDEN_BALL_CHANCE', 408, -120),
  ('skill-v-u-exauce', 'Fortune', 'Vœu exaucé', 'Wish Granted', 'Chance qu''un tirage donne une carte souhaitée de même rareté', 'Chance for a pull to give a wished card of the same rarity', 'Star', 4, 'WISHLIST_PULL_CHANCE', 408, 24),
  ('skill-opulence', 'Fortune', 'Opulence', 'Opulence', 'Relève la limite journalière d''achat de packs d''énergie (3 → 6)', 'Raises the daily energy pack purchase limit (3 → 6)', 'PackagePlus', 2, 'ENERGY_PACK_CAP', 600, -48),
  ('skill-destin', 'Fortune', 'Destin', 'Fate', 'Abaisse le seuil de pitié', 'Lowers the pity threshold', 'Compass', 5, 'PITY_BOOST', 600, -192),
  ('skill-prisme', 'Fortune', 'Prisme', 'Prism', 'Augmente les chances de variantes Brillante/Holo', 'Increases the odds of Brilliant/Holo variants', 'Diamond', 8, 'VARIANT_LUCK', 600, 120),
  ('skill-echo', 'Fortune', 'Écho', 'Echo', 'Chance qu''un doublon tiré donne une copie de plus', 'Chance for a pulled duplicate to give an extra copy', 'Copy', 3, 'DUPLICATE_ECHO', 792, 120),
  ('skill-recyclage', 'Collection', 'Recyclage', 'Recycling', 'Plus de poussière lors du recyclage de doublons', 'More dust when recycling duplicates', 'RefreshCw', 8, 'DUST_HARVEST', -72, 168),
  ('skill-reduction', 'Collection', 'Réduction', 'Discount', 'Réduit les prix en poussière de la boutique', 'Reduces dust prices in the shop', 'BadgePercent', 3, 'SHOP_DISCOUNT', 0, 336),
  ('skill-artisan', 'Collection', 'Artisan', 'Artisan', 'Réduit le coût en poussière d''amélioration des cartes', 'Reduces the dust cost of card upgrades', 'Hammer', 4, 'UPGRADE_DUST_DISCOUNT', -144, 336),
  ('skill-marchandeur', 'Collection', 'Marchandeur', 'Haggler', 'Réduit les prix en or de la boutique', 'Reduces gold prices in the shop', 'ShoppingBag', 3, 'GOLD_SHOP_DISCOUNT', -72, 504),
  ('skill-apogee-de-collection', 'Collection', 'Apogée de Collection', 'Collection Apex', 'Plus de cartes rares au marché', 'More rare cards in the market', 'Gem', 4, 'DAILY_SHOP_LUCK', 144, 336),
  ('skill-collectionneur', 'Collection', 'Collectionneur', 'Collector', 'Emplacements de vœu supplémentaires (2 de base)', 'Extra wish slots (2 by default)', 'Heart', 3, 'WISHLIST_SLOTS', 144, 504),
  ('skill-etal-elargi', 'Collection', 'Étal élargi', 'Expanded Stall', 'Cartes supplémentaires au marché', 'Extra cards in the market', 'Store', 2, 'DAILY_SHOP_SLOT', 144, 168),
  ('skill-carnet-de-commandes', 'Collection', 'Carnet de commandes', 'Order Book', 'Débloque les commandes', 'Unlocks orders', 'ClipboardList', 1, 'UNLOCK_ORDERS', 288, 168),
  ('skill-laboratoire', 'Collection', 'Laboratoire', 'Laboratory', 'Débloque l''alchimie', 'Unlocks alchemy', 'FlaskConical', 1, 'UNLOCK_ALCHEMY', 288, 504),
  ('skill-comptoir', 'Collection', 'Comptoir', 'Counter', 'Emplacements de commande supplémentaires', 'Extra order slots', 'Inbox', 2, 'ORDER_SLOTS', 432, 168),
  ('skill-commis', 'Collection', 'Commis', 'Clerk', 'Réduit le délai d''arrivée des nouvelles commandes', 'Reduces the wait before new orders arrive', 'Clock', 4, 'ORDER_COOLDOWN', 432, 336),
  ('skill-diplomate', 'Collection', 'Diplomate', 'Diplomat', 'Renvois de commande gratuits supplémentaires par jour', 'Extra free order dismissals per day', 'Handshake', 2, 'ORDER_FREE_DISMISS', 432, 504),
  ('skill-education', 'Collection', 'Éducation', 'Tutoring', 'Réduit le coût en or des niveaux de carte', 'Reduces the gold cost of card levels', 'GraduationCap', 4, 'CARD_LEVEL_GOLD_DISCOUNT', -216, 504),
  ('skill-endurance', 'Combat', 'Endurance', 'Endurance', 'Augmente le stock maximum d''énergie', 'Increases max energy storage', 'BatteryCharging', 5, 'PC_VAULT', -216, -96),
  ('skill-recuperation', 'Combat', 'Récupération', 'Recovery', 'Réduit le délai de régénération de l''énergie', 'Reduces energy regeneration time', 'Timer', 4, 'PC_REGEN', -216, 96),
  ('skill-butin-dore', 'Combat', 'Butin doré', 'Golden Loot', 'Bonus de gold sur les victoires', 'Gold bonus on victories', 'Coins', 7, 'GOLD_BONUS', -408, -144),
  ('skill-logistique', 'Combat', 'Logistique', 'Logistics', 'Réduit le coût du farm', 'Reduces farming cost', 'Truck', 1, 'SWEEP_COST', -408, 0),
  ('skill-veteran', 'Combat', 'Vétéran', 'Veteran', 'Bonus d''XP combat', 'Battle XP bonus', 'Medal', 5, 'COMBAT_XP_BONUS', -408, 144),
  ('skill-apogee-de-combat', 'Combat', 'Apogée de Combat', 'Combat Apex', 'Relève la rareté des pièces d''équipement gagnées en combat', 'Raises the rarity of equipment won in battle', 'Swords', 4, 'DROP_BONUS', -600, 0),
  ('skill-forgeron', 'Combat', 'Forgeron', 'Blacksmith', 'Réduit le coût en or d''amélioration des équipements', 'Reduces the gold cost of equipment upgrades', 'Anvil', 6, 'EQUIP_UPGRADE_DISCOUNT', -792, 0),
  ('skill-ferrailleur', 'Combat', 'Ferrailleur', 'Scrapper', 'Plus d''or au recyclage des équipements', 'More gold when salvaging equipment', 'Recycle', 6, 'SALVAGE_BONUS', -600, 144),
  ('skill-retraite', 'Combat', 'Retraite', 'Retreat', 'Rend une part de l''énergie après une défaite en campagne ou en tour', 'Refunds part of the energy after a defeat in the campaign or a tower', 'Undo2', 3, 'RETREAT_ENERGY', -408, 312),
  ('skill-traque', 'Combat', 'Traque', 'Hunt', 'Débloque le monstre errant', 'Unlocks the wandering monster', 'Crosshair', 1, 'UNLOCK_WANDERER', -216, -288),
  ('skill-pisteur', 'Combat', 'Pisteur', 'Tracker', 'Le monstre errant reste plus longtemps', 'The wandering monster stays longer', 'Footprints', 3, 'WANDERER_DURATION', -288, -456),
  ('skill-prospection', 'Combat', 'Prospection', 'Prospecting', 'Plus de poussière au farm (campagne et tours)', 'More dust from farming (campaign and towers)', 'Pickaxe', 3, 'FARM_DUST_BONUS', -408, -312),
  ('skill-pillard', 'Combat', 'Pillard', 'Raider', 'Pièces d''équipement plus rares en combat, mais moins d''or et de poussière au farm', 'Rarer equipment from battles, but less gold and dust from farming', 'Skull', 1, 'TRADE_PILLAGE', -600, -144),
  ('skill-maitre-forgeron', 'Combat', 'Maître forgeron', 'Master Smith', 'Améliorer les équipements coûte moins cher, mais leur recyclage rend moins d''or', 'Equipment upgrades cost less, but salvaging gives less gold', 'Wrench', 1, 'TRADE_FORGE', -792, -144),
  ('skill-brocanteur', 'Combat', 'Brocanteur', 'Junk Dealer', 'Plus d''or au recyclage des équipements, mais leur amélioration coûte plus cher', 'More gold when salvaging equipment, but upgrading it costs more', 'PackageOpen', 1, 'TRADE_SALVAGE', -792, 144),
  ('skill-endurant', 'Combat', 'Endurant', 'Enduring', 'Chance qu''un combat de farm ne coûte pas d''énergie, mais moins d''or et de poussière au farm', 'Chance for a farming battle to cost no energy, but less gold and dust from farming', 'Dumbbell', 1, 'TRADE_ENDURANCE', -600, 312),
  ('skill-constance', 'Flux', 'Constance', 'Steadiness', 'Un jour manqué de temps en temps ne casse pas ta série', 'Missing a day now and then does not break your streak', 'ShieldCheck', 3, 'STREAK_SHIELD', 0, -672),
  ('skill-pourboire', 'Collection', 'Pourboire', 'Tip', 'Plus d''or sur les commandes', 'More gold from orders', 'HandCoins', 3, 'ORDER_GOLD_BONUS', 576, 312),
  ('skill-prime', 'Combat', 'Prime', 'Bounty', 'Plus de butin sur le monstre errant', 'More loot from the wandering monster', 'Award', 3, 'WANDERER_LOOT_BONUS', -288, -624),
  ('skill-assidu', 'Fortune', 'Assidu', 'Diligent', 'Plus d''or, de poussière et de jetons sur les quêtes hebdo', 'More gold, dust and tokens from weekly quests', 'CalendarCheck', 3, 'QUEST_REWARD_BONUS', 792, -192);

CREATE TEMP TABLE canon_level (branch text, name_fr text, level int, effect double precision, cost int, malus double precision) ON COMMIT DROP;
INSERT INTO canon_level VALUES
  ('Flux', 'Régénération', 1, 5, 1, NULL),
  ('Flux', 'Régénération', 2, 9, 1, NULL),
  ('Flux', 'Régénération', 3, 12, 1, NULL),
  ('Flux', 'Régénération', 4, 15, 1, NULL),
  ('Flux', 'Régénération', 5, 20, 1, NULL),
  ('Flux', 'Stockage', 1, 4, 1, NULL),
  ('Flux', 'Stockage', 2, 8, 1, NULL),
  ('Flux', 'Stockage', 3, 12, 1, NULL),
  ('Flux', 'Stockage', 4, 16, 1, NULL),
  ('Flux', 'Stockage', 5, 19, 1, NULL),
  ('Flux', 'Stockage', 6, 22, 1, NULL),
  ('Flux', 'Multi-jetons', 1, 2, 1, NULL),
  ('Flux', 'Multi-jetons', 2, 4, 1, NULL),
  ('Flux', 'Multi-jetons', 3, 6, 1, NULL),
  ('Flux', 'Multi-jetons', 4, 9, 1, NULL),
  ('Flux', 'Multi-jetons', 5, 12, 1, NULL),
  ('Flux', 'Tirage gratuit', 1, 1, 1, NULL),
  ('Flux', 'Tirage gratuit', 2, 2, 1, NULL),
  ('Flux', 'Tirage gratuit', 3, 4, 1, NULL),
  ('Flux', 'Tirage gratuit', 4, 6, 1, NULL),
  ('Flux', 'Tirage gratuit', 5, 10, 1, NULL),
  ('Flux', 'Réveil', 1, 2, 2, NULL),
  ('Flux', 'Réveil', 2, 4, 2, NULL),
  ('Flux', 'Réveil', 3, 6, 2, NULL),
  ('Flux', 'Ferveur', 1, 4, 1, NULL),
  ('Flux', 'Ferveur', 2, 8, 1, NULL),
  ('Flux', 'Ferveur', 3, 12, 1, NULL),
  ('Flux', 'Ferveur', 4, 16, 1, NULL),
  ('Flux', 'Ferveur', 5, 20, 1, NULL),
  ('Flux', 'Héritage', 1, 20, 2, NULL),
  ('Flux', 'Héritage', 2, 40, 2, NULL),
  ('Flux', 'Héritage', 3, 60, 2, NULL),
  ('Flux', 'Héritage', 4, 80, 2, NULL),
  ('Flux', 'Héritage', 5, 100, 2, NULL),
  ('Fortune', 'Chance', 1, 2, 1, NULL),
  ('Fortune', 'Chance', 2, 4, 1, NULL),
  ('Fortune', 'Chance', 3, 6, 1, NULL),
  ('Fortune', 'Chance', 4, 9, 1, NULL),
  ('Fortune', 'Chance', 5, 12, 1, NULL),
  ('Fortune', 'Boule d''or', 1, 2, 1, NULL),
  ('Fortune', 'Boule d''or', 2, 4, 1, NULL),
  ('Fortune', 'Boule d''or', 3, 6, 1, NULL),
  ('Fortune', 'Boule d''or', 4, 8, 1, NULL),
  ('Fortune', 'Vœu exaucé', 1, 2, 1, NULL),
  ('Fortune', 'Vœu exaucé', 2, 4, 1, NULL),
  ('Fortune', 'Vœu exaucé', 3, 6, 1, NULL),
  ('Fortune', 'Vœu exaucé', 4, 8, 1, NULL),
  ('Fortune', 'Opulence', 1, 1, 1, NULL),
  ('Fortune', 'Opulence', 2, 2, 1, NULL),
  ('Fortune', 'Destin', 1, 5, 1, NULL),
  ('Fortune', 'Destin', 2, 10, 1, NULL),
  ('Fortune', 'Destin', 3, 20, 1, NULL),
  ('Fortune', 'Destin', 4, 30, 1, NULL),
  ('Fortune', 'Destin', 5, 40, 1, NULL),
  ('Fortune', 'Prisme', 1, 4, 1, NULL),
  ('Fortune', 'Prisme', 2, 7, 1, NULL),
  ('Fortune', 'Prisme', 3, 10, 1, NULL),
  ('Fortune', 'Prisme', 4, 12, 1, NULL),
  ('Fortune', 'Prisme', 5, 14, 1, NULL),
  ('Fortune', 'Prisme', 6, 16, 1, NULL),
  ('Fortune', 'Prisme', 7, 18, 1, NULL),
  ('Fortune', 'Prisme', 8, 20, 1, NULL),
  ('Fortune', 'Écho', 1, 5, 2, NULL),
  ('Fortune', 'Écho', 2, 10, 2, NULL),
  ('Fortune', 'Écho', 3, 15, 2, NULL),
  ('Collection', 'Recyclage', 1, 8, 1, NULL),
  ('Collection', 'Recyclage', 2, 14, 1, NULL),
  ('Collection', 'Recyclage', 3, 20, 1, NULL),
  ('Collection', 'Recyclage', 4, 25, 1, NULL),
  ('Collection', 'Recyclage', 5, 30, 1, NULL),
  ('Collection', 'Recyclage', 6, 33, 1, NULL),
  ('Collection', 'Recyclage', 7, 36, 1, NULL),
  ('Collection', 'Recyclage', 8, 40, 1, NULL),
  ('Collection', 'Réduction', 1, 4, 1, NULL),
  ('Collection', 'Réduction', 2, 8, 1, NULL),
  ('Collection', 'Réduction', 3, 12, 1, NULL),
  ('Collection', 'Artisan', 1, 5, 2, NULL),
  ('Collection', 'Artisan', 2, 10, 2, NULL),
  ('Collection', 'Artisan', 3, 15, 2, NULL),
  ('Collection', 'Artisan', 4, 20, 2, NULL),
  ('Collection', 'Marchandeur', 1, 7, 1, NULL),
  ('Collection', 'Marchandeur', 2, 13, 1, NULL),
  ('Collection', 'Marchandeur', 3, 18, 1, NULL),
  ('Collection', 'Apogée de Collection', 1, 10, 1, NULL),
  ('Collection', 'Apogée de Collection', 2, 20, 1, NULL),
  ('Collection', 'Apogée de Collection', 3, 35, 1, NULL),
  ('Collection', 'Apogée de Collection', 4, 50, 1, NULL),
  ('Collection', 'Collectionneur', 1, 1, 1, NULL),
  ('Collection', 'Collectionneur', 2, 2, 1, NULL),
  ('Collection', 'Collectionneur', 3, 3, 1, NULL),
  ('Collection', 'Étal élargi', 1, 1, 1, NULL),
  ('Collection', 'Étal élargi', 2, 2, 1, NULL),
  ('Collection', 'Carnet de commandes', 1, 1, 3, NULL),
  ('Collection', 'Laboratoire', 1, 1, 3, NULL),
  ('Collection', 'Comptoir', 1, 1, 2, NULL),
  ('Collection', 'Comptoir', 2, 2, 2, NULL),
  ('Collection', 'Commis', 1, 15, 1, NULL),
  ('Collection', 'Commis', 2, 30, 1, NULL),
  ('Collection', 'Commis', 3, 45, 1, NULL),
  ('Collection', 'Commis', 4, 60, 1, NULL),
  ('Collection', 'Diplomate', 1, 1, 2, NULL),
  ('Collection', 'Diplomate', 2, 2, 2, NULL),
  ('Collection', 'Éducation', 1, 5, 2, NULL),
  ('Collection', 'Éducation', 2, 10, 2, NULL),
  ('Collection', 'Éducation', 3, 15, 2, NULL),
  ('Collection', 'Éducation', 4, 20, 2, NULL),
  ('Combat', 'Endurance', 1, 36, 1, NULL),
  ('Combat', 'Endurance', 2, 72, 1, NULL),
  ('Combat', 'Endurance', 3, 108, 1, NULL),
  ('Combat', 'Endurance', 4, 144, 1, NULL),
  ('Combat', 'Endurance', 5, 180, 1, NULL),
  ('Combat', 'Récupération', 1, 20, 1, NULL),
  ('Combat', 'Récupération', 2, 40, 1, NULL),
  ('Combat', 'Récupération', 3, 60, 1, NULL),
  ('Combat', 'Récupération', 4, 70, 1, NULL),
  ('Combat', 'Butin doré', 1, 3, 1, NULL),
  ('Combat', 'Butin doré', 2, 6, 1, NULL),
  ('Combat', 'Butin doré', 3, 10, 1, NULL),
  ('Combat', 'Butin doré', 4, 13, 1, NULL),
  ('Combat', 'Butin doré', 5, 16, 1, NULL),
  ('Combat', 'Butin doré', 6, 19, 1, NULL),
  ('Combat', 'Butin doré', 7, 22, 1, NULL),
  ('Combat', 'Logistique', 1, 1, 1, NULL),
  ('Combat', 'Vétéran', 1, 4, 2, NULL),
  ('Combat', 'Vétéran', 2, 8, 2, NULL),
  ('Combat', 'Vétéran', 3, 12, 2, NULL),
  ('Combat', 'Vétéran', 4, 16, 2, NULL),
  ('Combat', 'Vétéran', 5, 20, 2, NULL),
  ('Combat', 'Apogée de Combat', 1, 12, 1, NULL),
  ('Combat', 'Apogée de Combat', 2, 22, 1, NULL),
  ('Combat', 'Apogée de Combat', 3, 31, 1, NULL),
  ('Combat', 'Apogée de Combat', 4, 40, 1, NULL),
  ('Combat', 'Forgeron', 1, 5, 1, NULL),
  ('Combat', 'Forgeron', 2, 10, 1, NULL),
  ('Combat', 'Forgeron', 3, 15, 1, NULL),
  ('Combat', 'Forgeron', 4, 18, 1, NULL),
  ('Combat', 'Forgeron', 5, 21, 1, NULL),
  ('Combat', 'Forgeron', 6, 24, 1, NULL),
  ('Combat', 'Ferrailleur', 1, 10, 1, NULL),
  ('Combat', 'Ferrailleur', 2, 20, 1, NULL),
  ('Combat', 'Ferrailleur', 3, 30, 1, NULL),
  ('Combat', 'Ferrailleur', 4, 40, 1, NULL),
  ('Combat', 'Ferrailleur', 5, 50, 1, NULL),
  ('Combat', 'Ferrailleur', 6, 60, 1, NULL),
  ('Combat', 'Retraite', 1, 25, 2, NULL),
  ('Combat', 'Retraite', 2, 50, 2, NULL),
  ('Combat', 'Retraite', 3, 75, 2, NULL),
  ('Combat', 'Traque', 1, 1, 3, NULL),
  ('Combat', 'Pisteur', 1, 30, 1, NULL),
  ('Combat', 'Pisteur', 2, 60, 1, NULL),
  ('Combat', 'Pisteur', 3, 90, 1, NULL),
  ('Combat', 'Prospection', 1, 10, 1, NULL),
  ('Combat', 'Prospection', 2, 18, 1, NULL),
  ('Combat', 'Prospection', 3, 25, 2, NULL),
  ('Combat', 'Pillard', 1, 15, 3, 15),
  ('Combat', 'Maître forgeron', 1, 10, 3, 25),
  ('Combat', 'Brocanteur', 1, 25, 3, 10),
  ('Combat', 'Endurant', 1, 10, 3, 12),
  ('Flux', 'Constance', 1, 2, 2, NULL),
  ('Flux', 'Constance', 2, 3, 2, NULL),
  ('Flux', 'Constance', 3, 4, 2, NULL),
  ('Collection', 'Pourboire', 1, 10, 2, NULL),
  ('Collection', 'Pourboire', 2, 20, 2, NULL),
  ('Collection', 'Pourboire', 3, 30, 2, NULL),
  ('Combat', 'Prime', 1, 15, 2, NULL),
  ('Combat', 'Prime', 2, 30, 2, NULL),
  ('Combat', 'Prime', 3, 45, 2, NULL),
  ('Fortune', 'Assidu', 1, 10, 2, NULL),
  ('Fortune', 'Assidu', 2, 20, 2, NULL),
  ('Fortune', 'Assidu', 3, 30, 2, NULL);

CREATE TEMP TABLE canon_edge (from_branch text, from_name text, to_branch text, to_name text, min_level int, source_handle text, target_handle text) ON COMMIT DROP;
INSERT INTO canon_edge VALUES
  ('Flux', 'Régénération', 'Flux', 'Multi-jetons', 1, 's-top', 't-bottom'),
  ('Flux', 'Stockage', 'Flux', 'Tirage gratuit', 1, 's-top', 't-bottom'),
  ('Flux', 'Multi-jetons', 'Flux', 'Réveil', 1, 's-top', 't-left'),
  ('Flux', 'Tirage gratuit', 'Flux', 'Réveil', 1, 's-top', 't-right'),
  ('Flux', 'Multi-jetons', 'Flux', 'Ferveur', 1, 's-top', 't-bottom'),
  ('Flux', 'Ferveur', 'Flux', 'Héritage', 1, 's-top', 't-bottom'),
  ('Fortune', 'Chance', 'Fortune', 'Boule d''or', 1, 's-right', 't-left'),
  ('Fortune', 'Chance', 'Fortune', 'Vœu exaucé', 1, 's-right', 't-left'),
  ('Fortune', 'Boule d''or', 'Fortune', 'Opulence', 1, 's-right', 't-left'),
  ('Fortune', 'Vœu exaucé', 'Fortune', 'Opulence', 1, 's-right', 't-left'),
  ('Fortune', 'Boule d''or', 'Fortune', 'Destin', 1, 's-right', 't-left'),
  ('Fortune', 'Vœu exaucé', 'Fortune', 'Prisme', 1, 's-right', 't-left'),
  ('Fortune', 'Prisme', 'Fortune', 'Écho', 1, 's-right', 't-left'),
  ('Collection', 'Étal élargi', 'Collection', 'Apogée de Collection', 1, 's-bottom', 't-top'),
  ('Collection', 'Apogée de Collection', 'Collection', 'Collectionneur', 1, 's-bottom', 't-top'),
  ('Collection', 'Recyclage', 'Collection', 'Artisan', 1, 's-bottom', 't-right'),
  ('Collection', 'Recyclage', 'Collection', 'Réduction', 1, 's-bottom', 't-left'),
  ('Collection', 'Artisan', 'Collection', 'Marchandeur', 1, 's-bottom', 't-left'),
  ('Collection', 'Réduction', 'Collection', 'Marchandeur', 1, 's-bottom', 't-right'),
  ('Collection', 'Étal élargi', 'Collection', 'Carnet de commandes', 1, 's-right', 't-left'),
  ('Collection', 'Étal élargi', 'Collection', 'Laboratoire', 1, 's-bottom', 't-top'),
  ('Collection', 'Carnet de commandes', 'Collection', 'Comptoir', 1, 's-right', 't-left'),
  ('Collection', 'Carnet de commandes', 'Collection', 'Commis', 1, 's-right', 't-left'),
  ('Collection', 'Carnet de commandes', 'Collection', 'Diplomate', 1, 's-bottom', 't-top'),
  ('Collection', 'Artisan', 'Collection', 'Éducation', 1, 's-bottom', 't-top'),
  ('Combat', 'Vétéran', 'Combat', 'Retraite', 1, 's-bottom', 't-top'),
  ('Combat', 'Endurance', 'Combat', 'Butin doré', 1, 's-left', 't-right'),
  ('Combat', 'Endurance', 'Combat', 'Logistique', 1, 's-left', 't-right'),
  ('Combat', 'Récupération', 'Combat', 'Vétéran', 1, 's-left', 't-right'),
  ('Combat', 'Butin doré', 'Combat', 'Apogée de Combat', 1, 's-left', 't-right'),
  ('Combat', 'Vétéran', 'Combat', 'Apogée de Combat', 1, 's-left', 't-right'),
  ('Combat', 'Apogée de Combat', 'Combat', 'Forgeron', 1, 's-left', 't-right'),
  ('Combat', 'Vétéran', 'Combat', 'Ferrailleur', 1, 's-left', 't-right'),
  ('Combat', 'Endurance', 'Combat', 'Traque', 1, 's-top', 't-bottom'),
  ('Combat', 'Traque', 'Combat', 'Pisteur', 1, 's-top', 't-bottom'),
  ('Combat', 'Butin doré', 'Combat', 'Prospection', 1, 's-top', 't-bottom'),
  ('Combat', 'Butin doré', 'Combat', 'Pillard', 1, 's-left', 't-right'),
  ('Combat', 'Forgeron', 'Combat', 'Maître forgeron', 1, 's-top', 't-bottom'),
  ('Combat', 'Ferrailleur', 'Combat', 'Brocanteur', 1, 's-left', 't-right'),
  ('Combat', 'Vétéran', 'Combat', 'Endurant', 1, 's-left', 't-right'),
  ('Flux', 'Réveil', 'Flux', 'Constance', 1, 's-top', 't-bottom'),
  ('Collection', 'Comptoir', 'Collection', 'Pourboire', 1, 's-right', 't-left'),
  ('Combat', 'Pisteur', 'Combat', 'Prime', 1, 's-top', 't-bottom'),
  ('Fortune', 'Destin', 'Fortune', 'Assidu', 1, 's-right', 't-left');

-- Nœuds absents du seed : niveaux et arêtes partent en cascade.
DELETE FROM "SkillNode" n
USING "SkillBranch" b
WHERE b.id = n."branchId"
  AND NOT EXISTS (
    SELECT 1 FROM canon_node c WHERE c.branch = b."nameFr" AND c.name_fr = n."nameFr"
  );

UPDATE "SkillNode" n
SET "nameEn" = c.name_en,
    "descriptionFr" = c.description_fr,
    "descriptionEn" = c.description_en,
    icon = c.icon,
    "maxLevel" = c.max_level,
    "effectType" = c.effect_type::"SkillEffectType",
    "posX" = c.pos_x,
    "posY" = c.pos_y
FROM canon_node c, "SkillBranch" b
WHERE b.id = n."branchId" AND c.branch = b."nameFr" AND c.name_fr = n."nameFr";

INSERT INTO "SkillNode" (id, "branchId", "nameFr", "nameEn", "descriptionFr", "descriptionEn", icon, "maxLevel", "effectType", "posX", "posY")
SELECT c.new_id, b.id, c.name_fr, c.name_en, c.description_fr, c.description_en,
  c.icon, c.max_level, c.effect_type::"SkillEffectType", c.pos_x, c.pos_y
FROM canon_node c
JOIN "SkillBranch" b ON b."nameFr" = c.branch
WHERE NOT EXISTS (
  SELECT 1 FROM "SkillNode" n WHERE n."branchId" = b.id AND n."nameFr" = c.name_fr
);

DELETE FROM "SkillNodeLevel";
INSERT INTO "SkillNodeLevel" ("nodeId", level, effect, cost, malus)
SELECT n.id, l.level, l.effect, l.cost, l.malus
FROM canon_level l
JOIN "SkillBranch" b ON b."nameFr" = l.branch
JOIN "SkillNode" n ON n."branchId" = b.id AND n."nameFr" = l.name_fr;

DELETE FROM "SkillEdge";
INSERT INTO "SkillEdge" ("fromNodeId", "toNodeId", "minLevel", "sourceHandle", "targetHandle")
SELECT f.id, t.id, e.min_level, e.source_handle, e.target_handle
FROM canon_edge e
JOIN "SkillBranch" fb ON fb."nameFr" = e.from_branch
JOIN "SkillNode" f ON f."branchId" = fb.id AND f."nameFr" = e.from_name
JOIN "SkillBranch" tb ON tb."nameFr" = e.to_branch
JOIN "SkillNode" t ON t."branchId" = tb.id AND t."nameFr" = e.to_name;

COMMIT;
