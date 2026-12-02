import type { PrismaClient } from '../../src/generated/client'
import {
  SKILL_BRANCH_TEXT,
  SKILL_NODE_TEXT,
} from '../../src/main/domain/content/skills.definitions'

type Tx = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0]

export async function seedSkills(tx: Tx) {
  // SkillConfig
  await tx.skillConfig.upsert({
    where: { id: 1 },
    create: { id: 1, resetCostPerPoint: 50 },
    update: {},
  })

  // ══════════════════════════════════════════════
  //  Branches — order maps to center handle:
  //  1 = top, 2 = right, 3 = bottom, 4 = left
  // ══════════════════════════════════════════════

  const flux = await tx.skillBranch.create({
    data: {
      ...SKILL_BRANCH_TEXT.flux,
      icon: 'Zap',
      color: '#6c47ff',
      order: 1,
    },
  })
  const fortune = await tx.skillBranch.create({
    data: {
      ...SKILL_BRANCH_TEXT.fortune,
      icon: 'Sparkles',
      color: '#f59e0b',
      order: 2,
    },
  })
  const collection = await tx.skillBranch.create({
    data: {
      ...SKILL_BRANCH_TEXT.collection,
      icon: 'Gem',
      color: '#10b981',
      order: 3,
    },
  })
  const combat = await tx.skillBranch.create({
    data: {
      ...SKILL_BRANCH_TEXT.combat,
      icon: 'Swords',
      color: '#ef4444',
      order: 4,
    },
  })

  // ══════════════════════════════════════════════
  //  FLUX — spreads upward from center (top handle)
  //
  //    [Ferveur]      [Trop-plein]
  //        |          /        \
  //   [Multi-jetons]      [Tirage gratuit]
  //        \                    /
  //       [Regen]          [Stockage]
  //            \           /
  //             (center)
  //
  //  Grande réserve et Second souffle ont disparu : tous deux reprenaient
  //  l'effectType de leur porte (TOKEN_VAULT, REGEN) en rendant PLUS au
  //  point, ce qui rendait les paliers 2+ de la porte invendables. Leur
  //  plafond est reparti dans Stockage et Régénération.
  // ══════════════════════════════════════════════

  const regen = await tx.skillNode.create({
    data: {
      branchId: flux.id,
      ...SKILL_NODE_TEXT.regen,
      icon: 'Timer',
      maxLevel: 5,
      effectType: 'REGEN',
      posX: -72,
      posY: -168,
      // Plafond ramené de 30 à 20 min : l'intervalle plancher passe de 30 à
      // 40 min, soit 36 jetons/jour au lieu de 48. Le buff de Stockage
      // ci-dessous est ce qui amortit l'absence, pas la vitesse de regen.
      levels: {
        create: [
          { level: 1, effect: 5 },
          { level: 2, effect: 9 },
          { level: 3, effect: 12 },
          { level: 4, effect: 15 },
          { level: 5, effect: 20 },
        ],
      },
    },
  })
  const stockage = await tx.skillNode.create({
    data: {
      branchId: flux.id,
      ...SKILL_NODE_TEXT.stockage,
      icon: 'Database',
      maxLevel: 6,
      effectType: 'TOKEN_VAULT',
      posX: 72,
      posY: -168,
      // Absorbe Grande réserve ET encaisse un buff : +22 au lieu de +14
      // (6 + 8 avant). Plafond 32 jetons, soit ~21 h d'accumulation
      // hors-ligne à 40 min l'unité, contre 10 h auparavant.
      levels: {
        create: [
          { level: 1, effect: 4 },
          { level: 2, effect: 8 },
          { level: 3, effect: 12 },
          { level: 4, effect: 16 },
          { level: 5, effect: 19 },
          { level: 6, effect: 22 },
        ],
      },
    },
  })
  const multiToken = await tx.skillNode.create({
    data: {
      branchId: flux.id,
      ...SKILL_NODE_TEXT.multiToken,
      icon: 'Layers',
      maxLevel: 5,
      effectType: 'MULTI_TOKEN_CHANCE',
      posX: -72,
      posY: -336,
      // Reprend le plafond de Déferlante (6 + 6 = 12 %), qui change d'effet
      // ci-dessous : sans ça, la refonte nerferait le multi-jetons de moitié.
      levels: {
        create: [
          { level: 1, effect: 2 },
          { level: 2, effect: 4 },
          { level: 3, effect: 6 },
          { level: 4, effect: 9 },
          { level: 5, effect: 12 },
        ],
      },
    },
  })
  const tirageGratuitFlux = await tx.skillNode.create({
    data: {
      branchId: flux.id,
      ...SKILL_NODE_TEXT.tirageGratuitFlux,
      icon: 'Gift',
      maxLevel: 5,
      effectType: 'FREE_PULL_CHANCE',
      posX: 72,
      posY: -336,
      levels: {
        create: [
          { level: 1, effect: 1 },
          { level: 2, effect: 2 },
          { level: 3, effect: 4 },
          { level: 4, effect: 6 },
          { level: 5, effect: 10 },
        ],
      },
    },
  })
  const reveil = await tx.skillNode.create({
    data: {
      branchId: flux.id,
      ...SKILL_NODE_TEXT.reveil,
      icon: 'Sunrise',
      maxLevel: 3,
      effectType: 'WAKE_TOKENS',
      posX: 0,
      posY: -504,
      // Jetons versés à la première connexion du jour : récompense le joueur régulier.
      levels: {
        create: [
          { level: 1, effect: 2, cost: 2 },
          { level: 2, effect: 4, cost: 2 },
          { level: 3, effect: 6, cost: 2 },
        ],
      },
    },
  })
  const ferveur = await tx.skillNode.create({
    data: {
      branchId: flux.id,
      ...SKILL_NODE_TEXT.ferveur,
      icon: 'BookOpen',
      maxLevel: 5,
      effectType: 'PULL_XP_BONUS',
      posX: -144,
      posY: -504,
      // Se multiplie avec Vétéran et le bonus d'XP d'équipe : plafond bas.
      levels: {
        create: [
          { level: 1, effect: 4 },
          { level: 2, effect: 8 },
          { level: 3, effect: 12 },
          { level: 4, effect: 16 },
          { level: 5, effect: 20 },
        ],
      },
    },
  })
  const heritage = await tx.skillNode.create({
    data: {
      branchId: flux.id,
      ...SKILL_NODE_TEXT.heritage,
      icon: 'Landmark',
      maxLevel: 5,
      effectType: 'MILESTONE_BONUS',
      posX: -144,
      posY: -672,
      // Remontée : les paliers de niveau se repaient à chaque partie (prestige).
      levels: {
        create: [
          { level: 1, effect: 20, cost: 2 },
          { level: 2, effect: 40, cost: 2 },
          { level: 3, effect: 60, cost: 2 },
          { level: 4, effect: 80, cost: 2 },
          { level: 5, effect: 100, cost: 2 },
        ],
      },
    },
  })
  await tx.skillEdge.createMany({
    data: [
      {
        fromNodeId: regen.id,
        toNodeId: multiToken.id,
        minLevel: 1,
        sourceHandle: 's-top',
        targetHandle: 't-bottom',
      },
      {
        fromNodeId: stockage.id,
        toNodeId: tirageGratuitFlux.id,
        minLevel: 1,
        sourceHandle: 's-top',
        targetHandle: 't-bottom',
      },
      {
        fromNodeId: multiToken.id,
        toNodeId: reveil.id,
        minLevel: 1,
        sourceHandle: 's-top',
        targetHandle: 't-left',
      },
      {
        fromNodeId: tirageGratuitFlux.id,
        toNodeId: reveil.id,
        minLevel: 1,
        sourceHandle: 's-top',
        targetHandle: 't-right',
      },
      {
        fromNodeId: multiToken.id,
        toNodeId: ferveur.id,
        minLevel: 1,
        sourceHandle: 's-top',
        targetHandle: 't-bottom',
      },
      {
        fromNodeId: ferveur.id,
        toNodeId: heritage.id,
        minLevel: 1,
        sourceHandle: 's-top',
        targetHandle: 't-bottom',
      },
    ],
  })

  // ══════════════════════════════════════════════
  //  FORTUNE — spreads right from center (right handle)
  //
  //                            [Destin]
  //                           /
  //  (center) — [Chance] — [Boule d'or]  — [Opulence]
  //                      \— [Tirage gratuit] —/
  //                       [Tirage gratuit] —[Prisme]
  //
  //  Kaléidoscope a disparu (doublon de VARIANT_LUCK avec Prisme, et plus
  //  rentable au point que lui). Apogée de Fortune dupliquait LUCK avec
  //  Chance : elle garde sa place en capstone mais change d'effet — la
  //  branche n'avait plus aucun levier gacha neuf à offrir.
  // ══════════════════════════════════════════════

  const luck = await tx.skillNode.create({
    data: {
      branchId: fortune.id,
      ...SKILL_NODE_TEXT.luck,
      icon: 'Star',
      maxLevel: 5,
      effectType: 'LUCK',
      posX: 216,
      posY: -48,
      // Reprend le plafond d'Apogée de Fortune (×1,05 + ×1,07 = ×1,12), qui
      // change d'effet ci-dessous : sans ça, la refonte nerferait le
      // multiplicateur de rareté de plus de moitié.
      levels: {
        create: [
          { level: 1, effect: 2 },
          { level: 2, effect: 4 },
          { level: 3, effect: 6 },
          { level: 4, effect: 9 },
          { level: 5, effect: 12 },
        ],
      },
    },
  })
  const bouleDor = await tx.skillNode.create({
    data: {
      branchId: fortune.id,
      ...SKILL_NODE_TEXT.bouleDor,
      icon: 'Trophy',
      maxLevel: 4,
      effectType: 'GOLDEN_BALL_CHANCE',
      posX: 408,
      posY: -120,
      levels: {
        create: [
          { level: 1, effect: 2 },
          { level: 2, effect: 4 },
          { level: 3, effect: 6 },
          { level: 4, effect: 8 },
        ],
      },
    },
  })
  const voeuExauce = await tx.skillNode.create({
    data: {
      branchId: fortune.id,
      ...SKILL_NODE_TEXT.voeuExauce,
      icon: 'Star',
      maxLevel: 4,
      effectType: 'WISHLIST_PULL_CHANCE',
      posX: 408,
      posY: 24,
      // Aligné sur « Boule d'or » le 2026-09-21 — même branche, même nombre
      // de niveaux, désormais même courbe. Le nœud ne touche JAMAIS aux cotes
      // de rareté : il choisit LAQUELLE des cartes de la rareté tirée on
      // reçoit. À 40 %, il divisait par deux le nombre de tirages d'une
      // ascension ciblée (6 doublons de la carte exacte), soit cinq fois
      // l'effet de son voisin direct. À 8 % il influence sans décider.
      levels: {
        create: [
          { level: 1, effect: 2 },
          { level: 2, effect: 4 },
          { level: 3, effect: 6 },
          { level: 4, effect: 8 },
        ],
      },
    },
  })
  const opulence = await tx.skillNode.create({
    data: {
      branchId: fortune.id,
      ...SKILL_NODE_TEXT.opulence,
      icon: 'PackagePlus',
      maxLevel: 2,
      effectType: 'ENERGY_PACK_CAP',
      posX: 600,
      posY: -48,
      // Fortune au sens richesse, pas au sens hasard : l'espace gacha était
      // déjà saturé par Chance, Boule d'or, Tirage gratuit, Destin et
      // Prisme — c'est précisément pourquoi ce nœud était un doublon.
      levels: {
        create: [
          { level: 1, effect: 1 },
          { level: 2, effect: 2 },
        ],
      },
    },
  })
  const destin = await tx.skillNode.create({
    data: {
      branchId: fortune.id,
      ...SKILL_NODE_TEXT.destin,
      icon: 'Compass',
      maxLevel: 5,
      effectType: 'PITY_BOOST',
      posX: 600,
      posY: -192,
      levels: {
        create: [
          { level: 1, effect: 5 },
          { level: 2, effect: 10 },
          { level: 3, effect: 20 },
          { level: 4, effect: 30 },
          { level: 5, effect: 40 },
        ],
      },
    },
  })
  const prisme = await tx.skillNode.create({
    data: {
      branchId: fortune.id,
      ...SKILL_NODE_TEXT.prisme,
      icon: 'Diamond',
      maxLevel: 8,
      effectType: 'VARIANT_LUCK',
      posX: 600,
      posY: 120,
      // Absorbe Kaléidoscope : 8 + 6 = +14 %, même plafond qu'avant, en une
      // seule courbe décroissante au lieu de deux nœuds dont le second
      // rendait plus au point que le premier.
      levels: {
        create: [
          { level: 1, effect: 4 },
          { level: 2, effect: 7 },
          { level: 3, effect: 10 },
          { level: 4, effect: 12 },
          { level: 5, effect: 14 },
          { level: 6, effect: 16 },
          { level: 7, effect: 18 },
          { level: 8, effect: 20 },
        ],
      },
    },
  })
  const echo = await tx.skillNode.create({
    data: {
      branchId: fortune.id,
      ...SKILL_NODE_TEXT.echo,
      icon: 'Copy',
      maxLevel: 3,
      effectType: 'DUPLICATE_ECHO',
      posX: 792,
      posY: 120,
      // Un doublon tiré a cette chance de donner une copie de plus (ascension).
      levels: {
        create: [
          { level: 1, effect: 5, cost: 2 },
          { level: 2, effect: 10, cost: 2 },
          { level: 3, effect: 15, cost: 2 },
        ],
      },
    },
  })
  await tx.skillEdge.createMany({
    data: [
      {
        fromNodeId: luck.id,
        toNodeId: bouleDor.id,
        minLevel: 1,
        sourceHandle: 's-right',
        targetHandle: 't-left',
      },
      {
        fromNodeId: luck.id,
        toNodeId: voeuExauce.id,
        minLevel: 1,
        sourceHandle: 's-right',
        targetHandle: 't-left',
      },
      {
        fromNodeId: bouleDor.id,
        toNodeId: opulence.id,
        minLevel: 1,
        sourceHandle: 's-right',
        targetHandle: 't-left',
      },
      {
        fromNodeId: voeuExauce.id,
        toNodeId: opulence.id,
        minLevel: 1,
        sourceHandle: 's-right',
        targetHandle: 't-left',
      },
      {
        fromNodeId: bouleDor.id,
        toNodeId: destin.id,
        minLevel: 1,
        sourceHandle: 's-right',
        targetHandle: 't-left',
      },
      {
        fromNodeId: voeuExauce.id,
        toNodeId: prisme.id,
        minLevel: 1,
        sourceHandle: 's-right',
        targetHandle: 't-left',
      },
      {
        fromNodeId: prisme.id,
        toNodeId: echo.id,
        minLevel: 1,
        sourceHandle: 's-right',
        targetHandle: 't-left',
      },
    ],
  })

  // ══════════════════════════════════════════════
  //  COLLECTION — spreads downward from center (bottom handle)
  //
  //  Les deux racines sont les nœuds les plus DÉSIRABLES : la branche était
  //  délaissée parce qu'elle s'ouvrait sur des remises, effet invisible au
  //  premier point. « Étal élargi » se voit dès la boutique du lendemain.
  //
  //              (center)
  //               /        \
  //    [Étal élargi]        [Recyclage]
  //          |               /        \
  //  [Apogée Collection] [Artisan]  [Réduction]
  //          |                \      /
  //    [Négociant]           [Marchandeur]
  // ══════════════════════════════════════════════

  const recyclage = await tx.skillNode.create({
    data: {
      branchId: collection.id,
      ...SKILL_NODE_TEXT.recyclage,
      icon: 'RefreshCw',
      maxLevel: 8,
      effectType: 'DUST_HARVEST',
      posX: -72,
      posY: 168,
      levels: {
        create: [
          { level: 1, effect: 8 },
          { level: 2, effect: 14 },
          { level: 3, effect: 20 },
          { level: 4, effect: 25 },
          { level: 5, effect: 30 },
          { level: 6, effect: 33 },
          { level: 7, effect: 36 },
          { level: 8, effect: 40 },
        ],
      },
    },
  })
  const reduction = await tx.skillNode.create({
    data: {
      branchId: collection.id,
      ...SKILL_NODE_TEXT.reduction,
      icon: 'BadgePercent',
      maxLevel: 3,
      effectType: 'SHOP_DISCOUNT',
      posX: 0,
      posY: 336,
      levels: {
        create: [
          { level: 1, effect: 4 },
          { level: 2, effect: 8 },
          { level: 3, effect: 12 },
        ],
      },
    },
  })
  const artisan = await tx.skillNode.create({
    data: {
      branchId: collection.id,
      ...SKILL_NODE_TEXT.artisan,
      icon: 'Hammer',
      maxLevel: 4,
      effectType: 'UPGRADE_DUST_DISCOUNT',
      posX: -144,
      posY: 336,
      levels: {
        create: [
          { level: 1, effect: 5, cost: 2 },
          { level: 2, effect: 10, cost: 2 },
          { level: 3, effect: 15, cost: 2 },
          { level: 4, effect: 20, cost: 2 },
        ],
      },
    },
  })
  const marchandeur = await tx.skillNode.create({
    data: {
      branchId: collection.id,
      ...SKILL_NODE_TEXT.marchandeur,
      icon: 'ShoppingBag',
      maxLevel: 3,
      effectType: 'GOLD_SHOP_DISCOUNT',
      posX: -72,
      posY: 504,
      levels: {
        create: [
          { level: 1, effect: 7 },
          { level: 2, effect: 13 },
          { level: 3, effect: 18 },
        ],
      },
    },
  })
  const apexCollection = await tx.skillNode.create({
    data: {
      branchId: collection.id,
      ...SKILL_NODE_TEXT.apexCollection,
      icon: 'Gem',
      maxLevel: 4,
      effectType: 'DAILY_SHOP_LUCK',
      posX: 144,
      posY: 336,
      levels: {
        create: [
          { level: 1, effect: 10 },
          { level: 2, effect: 20 },
          { level: 3, effect: 35 },
          { level: 4, effect: 50 },
        ],
      },
    },
  })
  const collectionneur = await tx.skillNode.create({
    data: {
      branchId: collection.id,
      ...SKILL_NODE_TEXT.collectionneur,
      icon: 'Heart',
      maxLevel: 3,
      effectType: 'WISHLIST_SLOTS',
      posX: 144,
      posY: 504,
      levels: {
        create: [
          { level: 1, effect: 1 },
          { level: 2, effect: 2 },
          { level: 3, effect: 3 },
        ],
      },
    },
  })
  const etalElargi = await tx.skillNode.create({
    data: {
      branchId: collection.id,
      ...SKILL_NODE_TEXT.etalElargi,
      icon: 'Store',
      maxLevel: 2,
      effectType: 'DAILY_SHOP_SLOT',
      posX: 144,
      posY: 168,
      levels: {
        create: [
          { level: 1, effect: 1 },
          { level: 2, effect: 2 },
        ],
      },
    },
  })
  await tx.skillEdge.createMany({
    data: [
      {
        fromNodeId: etalElargi.id,
        toNodeId: apexCollection.id,
        minLevel: 1,
        sourceHandle: 's-bottom',
        targetHandle: 't-top',
      },
      {
        fromNodeId: apexCollection.id,
        toNodeId: collectionneur.id,
        minLevel: 1,
        sourceHandle: 's-bottom',
        targetHandle: 't-top',
      },
      {
        fromNodeId: recyclage.id,
        toNodeId: artisan.id,
        minLevel: 1,
        sourceHandle: 's-bottom',
        targetHandle: 't-right',
      },
      {
        fromNodeId: recyclage.id,
        toNodeId: reduction.id,
        minLevel: 1,
        sourceHandle: 's-bottom',
        targetHandle: 't-left',
      },
      {
        fromNodeId: artisan.id,
        toNodeId: marchandeur.id,
        minLevel: 1,
        sourceHandle: 's-bottom',
        targetHandle: 't-left',
      },
      {
        fromNodeId: reduction.id,
        toNodeId: marchandeur.id,
        minLevel: 1,
        sourceHandle: 's-bottom',
        targetHandle: 't-right',
      },
    ],
  })

  // ══════════════════════════════════════════════
  //  COLLECTION — déblocages et Routine (aile droite, sous Étal élargi)
  //
  //  [Étal élargi] — [Carnet] — [Comptoir]
  //          \           |   \
  //           \          |    [Commis]
  //       [Laboratoire]  [Diplomate]
  //
  //  Les déblocages partent d'Étal élargi : Recyclage, l'autre racine, est
  //  cerné par Artisan, Réduction et Récupération (branche combat).
  // ══════════════════════════════════════════════

  const carnet = await tx.skillNode.create({
    data: {
      branchId: collection.id,
      ...SKILL_NODE_TEXT.carnet,
      icon: 'ClipboardList',
      maxLevel: 1,
      effectType: 'UNLOCK_ORDERS',
      posX: 288,
      posY: 168,
      levels: { create: [{ level: 1, effect: 1, cost: 3 }] },
    },
  })
  const laboratoire = await tx.skillNode.create({
    data: {
      branchId: collection.id,
      ...SKILL_NODE_TEXT.laboratoire,
      icon: 'FlaskConical',
      maxLevel: 1,
      effectType: 'UNLOCK_ALCHEMY',
      posX: 288,
      posY: 504,
      levels: { create: [{ level: 1, effect: 1, cost: 3 }] },
    },
  })
  const comptoir = await tx.skillNode.create({
    data: {
      branchId: collection.id,
      ...SKILL_NODE_TEXT.comptoir,
      icon: 'Inbox',
      maxLevel: 2,
      effectType: 'ORDER_SLOTS',
      posX: 432,
      posY: 168,
      levels: {
        create: [
          { level: 1, effect: 1, cost: 2 },
          { level: 2, effect: 2, cost: 2 },
        ],
      },
    },
  })
  const commis = await tx.skillNode.create({
    data: {
      branchId: collection.id,
      ...SKILL_NODE_TEXT.commis,
      icon: 'Clock',
      maxLevel: 4,
      effectType: 'ORDER_COOLDOWN',
      posX: 432,
      posY: 336,
      levels: {
        create: [
          { level: 1, effect: 15 },
          { level: 2, effect: 30 },
          { level: 3, effect: 45 },
          { level: 4, effect: 60 },
        ],
      },
    },
  })
  const diplomate = await tx.skillNode.create({
    data: {
      branchId: collection.id,
      ...SKILL_NODE_TEXT.diplomate,
      icon: 'Handshake',
      maxLevel: 2,
      effectType: 'ORDER_FREE_DISMISS',
      posX: 432,
      posY: 504,
      levels: {
        create: [
          { level: 1, effect: 1, cost: 2 },
          { level: 2, effect: 2, cost: 2 },
        ],
      },
    },
  })
  const education = await tx.skillNode.create({
    data: {
      branchId: collection.id,
      ...SKILL_NODE_TEXT.education,
      icon: 'GraduationCap',
      maxLevel: 4,
      effectType: 'CARD_LEVEL_GOLD_DISCOUNT',
      posX: -216,
      posY: 504,
      levels: {
        create: [
          { level: 1, effect: 5, cost: 2 },
          { level: 2, effect: 10, cost: 2 },
          { level: 3, effect: 15, cost: 2 },
          { level: 4, effect: 20, cost: 2 },
        ],
      },
    },
  })
  await tx.skillEdge.createMany({
    data: [
      {
        fromNodeId: etalElargi.id,
        toNodeId: carnet.id,
        minLevel: 1,
        sourceHandle: 's-right',
        targetHandle: 't-left',
      },
      {
        fromNodeId: etalElargi.id,
        toNodeId: laboratoire.id,
        minLevel: 1,
        sourceHandle: 's-bottom',
        targetHandle: 't-top',
      },
      {
        fromNodeId: carnet.id,
        toNodeId: comptoir.id,
        minLevel: 1,
        sourceHandle: 's-right',
        targetHandle: 't-left',
      },
      {
        fromNodeId: carnet.id,
        toNodeId: commis.id,
        minLevel: 1,
        sourceHandle: 's-right',
        targetHandle: 't-left',
      },
      {
        fromNodeId: carnet.id,
        toNodeId: diplomate.id,
        minLevel: 1,
        sourceHandle: 's-bottom',
        targetHandle: 't-top',
      },
      {
        fromNodeId: artisan.id,
        toNodeId: education.id,
        minLevel: 1,
        sourceHandle: 's-bottom',
        targetHandle: 't-top',
      },
    ],
  })

  // ══════════════════════════════════════════════
  //  COMBAT — spreads leftward from center (left handle)
  //
  //             [Butin doré]
  //            /             \
  //  [Endurance]—[Logistique]  [Apogée de Combat] — [Forgeron]
  //            \             /
  //          [Récupération]—[Vétéran] — [Ferrailleur]
  // ══════════════════════════════════════════════

  const endurance = await tx.skillNode.create({
    data: {
      branchId: combat.id,
      ...SKILL_NODE_TEXT.endurance,
      icon: 'BatteryCharging',
      maxLevel: 5,
      effectType: 'PC_VAULT',
      posX: -216,
      posY: -96,
      levels: {
        create: [
          { level: 1, effect: 36 },
          { level: 2, effect: 72 },
          { level: 3, effect: 108 },
          { level: 4, effect: 144 },
          { level: 5, effect: 180 },
        ],
      },
    },
  })
  const recuperation = await tx.skillNode.create({
    data: {
      branchId: combat.id,
      ...SKILL_NODE_TEXT.recuperation,
      icon: 'Timer',
      maxLevel: 4,
      effectType: 'PC_REGEN',
      posX: -216,
      posY: 96,
      levels: {
        create: [
          { level: 1, effect: 20 },
          { level: 2, effect: 40 },
          { level: 3, effect: 60 },
          { level: 4, effect: 70 },
        ],
      },
    },
  })
  const butinDore = await tx.skillNode.create({
    data: {
      branchId: combat.id,
      ...SKILL_NODE_TEXT.butinDore,
      icon: 'Coins',
      maxLevel: 7,
      effectType: 'GOLD_BONUS',
      posX: -408,
      posY: -144,
      levels: {
        create: [
          { level: 1, effect: 3 },
          { level: 2, effect: 6 },
          { level: 3, effect: 10 },
          { level: 4, effect: 13 },
          { level: 5, effect: 16 },
          { level: 6, effect: 19 },
          { level: 7, effect: 22 },
        ],
      },
    },
  })
  const logistique = await tx.skillNode.create({
    data: {
      branchId: combat.id,
      ...SKILL_NODE_TEXT.logistique,
      icon: 'Truck',
      maxLevel: 1,
      effectType: 'SWEEP_COST',
      posX: -408,
      posY: 0,
      levels: {
        create: [{ level: 1, effect: 1 }],
      },
    },
  })
  const veteran = await tx.skillNode.create({
    data: {
      branchId: combat.id,
      ...SKILL_NODE_TEXT.veteran,
      icon: 'Medal',
      maxLevel: 5,
      effectType: 'COMBAT_XP_BONUS',
      posX: -408,
      posY: 144,
      // Peu de niveaux mais chers : se multiplie avec le bonus d'XP d'équipe.
      levels: {
        create: [
          { level: 1, effect: 4, cost: 2 },
          { level: 2, effect: 8, cost: 2 },
          { level: 3, effect: 12, cost: 2 },
          { level: 4, effect: 16, cost: 2 },
          { level: 5, effect: 20, cost: 2 },
        ],
      },
    },
  })
  const apexCombat = await tx.skillNode.create({
    data: {
      branchId: combat.id,
      ...SKILL_NODE_TEXT.apexCombat,
      icon: 'Swords',
      maxLevel: 4,
      effectType: 'DROP_BONUS',
      posX: -600,
      posY: 0,
      levels: {
        create: [
          { level: 1, effect: 12 },
          { level: 2, effect: 22 },
          { level: 3, effect: 31 },
          { level: 4, effect: 40 },
        ],
      },
    },
  })
  const forgeron = await tx.skillNode.create({
    data: {
      branchId: combat.id,
      ...SKILL_NODE_TEXT.forgeron,
      icon: 'Anvil',
      maxLevel: 6,
      effectType: 'EQUIP_UPGRADE_DISCOUNT',
      posX: -792,
      posY: 0,
      levels: {
        create: [
          { level: 1, effect: 5 },
          { level: 2, effect: 10 },
          { level: 3, effect: 15 },
          { level: 4, effect: 18 },
          { level: 5, effect: 21 },
          { level: 6, effect: 24 },
        ],
      },
    },
  })
  const ferrailleur = await tx.skillNode.create({
    data: {
      branchId: combat.id,
      ...SKILL_NODE_TEXT.ferrailleur,
      icon: 'Recycle',
      maxLevel: 6,
      effectType: 'SALVAGE_BONUS',
      posX: -600,
      posY: 144,
      levels: {
        create: [
          { level: 1, effect: 10 },
          { level: 2, effect: 20 },
          { level: 3, effect: 30 },
          { level: 4, effect: 40 },
          { level: 5, effect: 50 },
          { level: 6, effect: 60 },
        ],
      },
    },
  })
  const retraite = await tx.skillNode.create({
    data: {
      branchId: combat.id,
      ...SKILL_NODE_TEXT.retraite,
      icon: 'Undo2',
      maxLevel: 3,
      effectType: 'RETREAT_ENERGY',
      posX: -408,
      posY: 312,
      // Part de l'énergie rendue après une défaite en campagne ou en tour.
      levels: {
        create: [
          { level: 1, effect: 25, cost: 2 },
          { level: 2, effect: 50, cost: 2 },
          { level: 3, effect: 75, cost: 2 },
        ],
      },
    },
  })
  await tx.skillEdge.createMany({
    data: [
      {
        fromNodeId: veteran.id,
        toNodeId: retraite.id,
        minLevel: 1,
        sourceHandle: 's-bottom',
        targetHandle: 't-top',
      },
      {
        fromNodeId: endurance.id,
        toNodeId: butinDore.id,
        minLevel: 1,
        sourceHandle: 's-left',
        targetHandle: 't-right',
      },
      {
        fromNodeId: endurance.id,
        toNodeId: logistique.id,
        minLevel: 1,
        sourceHandle: 's-left',
        targetHandle: 't-right',
      },
      {
        fromNodeId: recuperation.id,
        toNodeId: veteran.id,
        minLevel: 1,
        sourceHandle: 's-left',
        targetHandle: 't-right',
      },
      {
        fromNodeId: butinDore.id,
        toNodeId: apexCombat.id,
        minLevel: 1,
        sourceHandle: 's-left',
        targetHandle: 't-right',
      },
      {
        fromNodeId: veteran.id,
        toNodeId: apexCombat.id,
        minLevel: 1,
        sourceHandle: 's-left',
        targetHandle: 't-right',
      },
      {
        fromNodeId: apexCombat.id,
        toNodeId: forgeron.id,
        minLevel: 1,
        sourceHandle: 's-left',
        targetHandle: 't-right',
      },
      {
        fromNodeId: veteran.id,
        toNodeId: ferrailleur.id,
        minLevel: 1,
        sourceHandle: 's-left',
        targetHandle: 't-right',
      },
    ],
  })

  // ══════════════════════════════════════════════
  //  COMBAT — déblocage, Routine et compromis
  //
  //                    [Pisteur]
  //                       |
  //    [Prospection]   [Traque]
  //         |             |
  //  [Pillard]—[Butin doré]  [Endurance]
  //
  //  [Maître forgeron] au-dessus de [Forgeron]
  //  [Brocanteur] — [Ferrailleur]
  //  [Endurant] — [Vétéran]
  //
  //  Un compromis porte son malus dans `malus`, au même niveau que l'effet.
  // ══════════════════════════════════════════════

  const traque = await tx.skillNode.create({
    data: {
      branchId: combat.id,
      ...SKILL_NODE_TEXT.traque,
      icon: 'Crosshair',
      maxLevel: 1,
      effectType: 'UNLOCK_WANDERER',
      posX: -216,
      posY: -288,
      levels: { create: [{ level: 1, effect: 1, cost: 3 }] },
    },
  })
  const pisteur = await tx.skillNode.create({
    data: {
      branchId: combat.id,
      ...SKILL_NODE_TEXT.pisteur,
      icon: 'Footprints',
      maxLevel: 3,
      effectType: 'WANDERER_DURATION',
      posX: -288,
      posY: -456,
      levels: {
        create: [
          { level: 1, effect: 30 },
          { level: 2, effect: 60 },
          { level: 3, effect: 90 },
        ],
      },
    },
  })
  const prospection = await tx.skillNode.create({
    data: {
      branchId: combat.id,
      ...SKILL_NODE_TEXT.prospection,
      icon: 'Pickaxe',
      maxLevel: 3,
      effectType: 'FARM_DUST_BONUS',
      posX: -408,
      posY: -312,
      // Plafond tenu par energy-pack-pricing.test.ts : la poussière du farm
      // ne doit jamais rembourser un pack d'énergie.
      levels: {
        create: [
          { level: 1, effect: 10 },
          { level: 2, effect: 18 },
          { level: 3, effect: 25, cost: 2 },
        ],
      },
    },
  })
  const pillard = await tx.skillNode.create({
    data: {
      branchId: combat.id,
      ...SKILL_NODE_TEXT.pillard,
      icon: 'Skull',
      maxLevel: 1,
      effectType: 'TRADE_PILLAGE',
      posX: -600,
      posY: -144,
      levels: { create: [{ level: 1, effect: 15, cost: 3, malus: 15 }] },
    },
  })
  const maitreForgeron = await tx.skillNode.create({
    data: {
      branchId: combat.id,
      ...SKILL_NODE_TEXT.maitreForgeron,
      icon: 'Wrench',
      maxLevel: 1,
      effectType: 'TRADE_FORGE',
      posX: -792,
      posY: -144,
      levels: { create: [{ level: 1, effect: 10, cost: 3, malus: 25 }] },
    },
  })
  const brocanteur = await tx.skillNode.create({
    data: {
      branchId: combat.id,
      ...SKILL_NODE_TEXT.brocanteur,
      icon: 'PackageOpen',
      maxLevel: 1,
      effectType: 'TRADE_SALVAGE',
      posX: -792,
      posY: 144,
      levels: { create: [{ level: 1, effect: 25, cost: 3, malus: 10 }] },
    },
  })
  const endurant = await tx.skillNode.create({
    data: {
      branchId: combat.id,
      ...SKILL_NODE_TEXT.endurant,
      icon: 'Dumbbell',
      maxLevel: 1,
      effectType: 'TRADE_ENDURANCE',
      posX: -600,
      posY: 312,
      // Combat de farm offert : tenu par energy-pack-pricing.test.ts.
      levels: { create: [{ level: 1, effect: 10, cost: 3, malus: 12 }] },
    },
  })
  await tx.skillEdge.createMany({
    data: [
      {
        fromNodeId: endurance.id,
        toNodeId: traque.id,
        minLevel: 1,
        sourceHandle: 's-top',
        targetHandle: 't-bottom',
      },
      {
        fromNodeId: traque.id,
        toNodeId: pisteur.id,
        minLevel: 1,
        sourceHandle: 's-top',
        targetHandle: 't-bottom',
      },
      {
        fromNodeId: butinDore.id,
        toNodeId: prospection.id,
        minLevel: 1,
        sourceHandle: 's-top',
        targetHandle: 't-bottom',
      },
      {
        fromNodeId: butinDore.id,
        toNodeId: pillard.id,
        minLevel: 1,
        sourceHandle: 's-left',
        targetHandle: 't-right',
      },
      {
        fromNodeId: forgeron.id,
        toNodeId: maitreForgeron.id,
        minLevel: 1,
        sourceHandle: 's-top',
        targetHandle: 't-bottom',
      },
      {
        fromNodeId: ferrailleur.id,
        toNodeId: brocanteur.id,
        minLevel: 1,
        sourceHandle: 's-left',
        targetHandle: 't-right',
      },
      {
        fromNodeId: veteran.id,
        toNodeId: endurant.id,
        minLevel: 1,
        sourceHandle: 's-left',
        targetHandle: 't-right',
      },
    ],
  })

  // ══════════════════════════════════════════════
  //  Feuilles de fin de branche : série, commandes, monstre errant, quêtes.
  // ══════════════════════════════════════════════

  const constance = await tx.skillNode.create({
    data: {
      branchId: flux.id,
      ...SKILL_NODE_TEXT.constance,
      icon: 'ShieldCheck',
      maxLevel: 3,
      effectType: 'STREAK_SHIELD',
      posX: 0,
      posY: -672,
      // Jours manqués pardonnés à la série sur 4 semaines (un tous les 14, 9 ou 7 jours).
      levels: {
        create: [
          { level: 1, effect: 2, cost: 2 },
          { level: 2, effect: 3, cost: 2 },
          { level: 3, effect: 4, cost: 2 },
        ],
      },
    },
  })
  const pourboire = await tx.skillNode.create({
    data: {
      branchId: collection.id,
      ...SKILL_NODE_TEXT.pourboire,
      icon: 'HandCoins',
      maxLevel: 3,
      effectType: 'ORDER_GOLD_BONUS',
      posX: 576,
      posY: 312,
      // % d'or en plus sur les commandes, fixé à leur arrivée.
      levels: {
        create: [
          { level: 1, effect: 10, cost: 2 },
          { level: 2, effect: 20, cost: 2 },
          { level: 3, effect: 30, cost: 2 },
        ],
      },
    },
  })
  const prime = await tx.skillNode.create({
    data: {
      branchId: combat.id,
      ...SKILL_NODE_TEXT.prime,
      icon: 'Award',
      maxLevel: 3,
      effectType: 'WANDERER_LOOT_BONUS',
      posX: -288,
      posY: -624,
      // % en plus sur le lot d'or, de poussière ou de jetons du monstre errant.
      levels: {
        create: [
          { level: 1, effect: 15, cost: 2 },
          { level: 2, effect: 30, cost: 2 },
          { level: 3, effect: 45, cost: 2 },
        ],
      },
    },
  })
  const assidu = await tx.skillNode.create({
    data: {
      branchId: fortune.id,
      ...SKILL_NODE_TEXT.assidu,
      icon: 'CalendarCheck',
      maxLevel: 3,
      effectType: 'QUEST_REWARD_BONUS',
      posX: 792,
      posY: -192,
      // % d'or, de poussière et de jetons en plus sur les quêtes hebdo et leur bonus ; jamais l'XP.
      levels: {
        create: [
          { level: 1, effect: 10, cost: 2 },
          { level: 2, effect: 20, cost: 2 },
          { level: 3, effect: 30, cost: 2 },
        ],
      },
    },
  })
  await tx.skillEdge.createMany({
    data: [
      {
        fromNodeId: reveil.id,
        toNodeId: constance.id,
        minLevel: 1,
        sourceHandle: 's-top',
        targetHandle: 't-bottom',
      },
      {
        fromNodeId: comptoir.id,
        toNodeId: pourboire.id,
        minLevel: 1,
        sourceHandle: 's-right',
        targetHandle: 't-left',
      },
      {
        fromNodeId: pisteur.id,
        toNodeId: prime.id,
        minLevel: 1,
        sourceHandle: 's-top',
        targetHandle: 't-bottom',
      },
      {
        fromNodeId: destin.id,
        toNodeId: assidu.id,
        minLevel: 1,
        sourceHandle: 's-right',
        targetHandle: 't-left',
      },
    ],
  })

  // Compté, jamais recopié : le total annonçait encore 126 points alors que
  // l'arbre était passé à 109. Un niveau peut coûter plus d'un point.
  const noeuds = await tx.skillNode.findMany({
    select: { levels: { select: { cost: true } } },
  })
  const points = noeuds
    .flatMap((n) => n.levels)
    .reduce((somme, l) => somme + l.cost, 0)
  console.log(
    `  Skill tree seedé : 4 branches, ${noeuds.length} nœuds, ${points} points investissables`,
  )
}
