import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'

import aboutEn from './locales/en/about.json'
import achievementsEn from './locales/en/achievements.json'
import adminEn from './locales/en/admin.json'
import alchemyEn from './locales/en/alchemy.json'
import archetypesEn from './locales/en/archetypes.json'
import authEn from './locales/en/auth.json'
import cardBacksEn from './locales/en/cardBacks.json'
import changelogEn from './locales/en/changelog.json'
import collectionEn from './locales/en/collection.json'
import combatEn from './locales/en/combat.json'
import commonEn from './locales/en/common.json'
import discordEn from './locales/en/discord.json'
import equipmentEn from './locales/en/equipment.json'
import errorsEn from './locales/en/errors.json'
import gachaEn from './locales/en/gacha.json'
import guestEn from './locales/en/guest.json'
import guideEn from './locales/en/guide.json'
import homeEn from './locales/en/home.json'
import layoutEn from './locales/en/layout.json'
import leaderboardEn from './locales/en/leaderboard.json'
import levelEn from './locales/en/level.json'
import machineEn from './locales/en/machine.json'
import machinesEn from './locales/en/machines.json'
import notificationsEn from './locales/en/notifications.json'
import ordersEn from './locales/en/orders.json'
import prestigeEn from './locales/en/prestige.json'
import profileEn from './locales/en/profile.json'
import questsEn from './locales/en/quests.json'
import returnBonusEn from './locales/en/returnBonus.json'
import rewardsEn from './locales/en/rewards.json'
import settingsEn from './locales/en/settings.json'
import shopEn from './locales/en/shop.json'
import skillsEn from './locales/en/skills.json'
import statsEn from './locales/en/stats.json'
import streakEn from './locales/en/streak.json'
import teamEn from './locales/en/team.json'
import teamPerksEn from './locales/en/teamPerks.json'
import wagersEn from './locales/en/wagers.json'
import wandererEn from './locales/en/wanderer.json'
import weeklyChallengeEn from './locales/en/weeklyChallenge.json'
import wishlistEn from './locales/en/wishlist.json'
import aboutFr from './locales/fr/about.json'
import achievementsFr from './locales/fr/achievements.json'
import adminFr from './locales/fr/admin.json'
import alchemyFr from './locales/fr/alchemy.json'
import archetypesFr from './locales/fr/archetypes.json'
import authFr from './locales/fr/auth.json'
import cardBacksFr from './locales/fr/cardBacks.json'
import changelogFr from './locales/fr/changelog.json'
import collectionFr from './locales/fr/collection.json'
import combatFr from './locales/fr/combat.json'
import commonFr from './locales/fr/common.json'
import discordFr from './locales/fr/discord.json'
import equipmentFr from './locales/fr/equipment.json'
import errorsFr from './locales/fr/errors.json'
import gachaFr from './locales/fr/gacha.json'
import guestFr from './locales/fr/guest.json'
import guideFr from './locales/fr/guide.json'
import homeFr from './locales/fr/home.json'
import layoutFr from './locales/fr/layout.json'
import leaderboardFr from './locales/fr/leaderboard.json'
import levelFr from './locales/fr/level.json'
import machineFr from './locales/fr/machine.json'
import machinesFr from './locales/fr/machines.json'
import notificationsFr from './locales/fr/notifications.json'
import ordersFr from './locales/fr/orders.json'
import prestigeFr from './locales/fr/prestige.json'
import profileFr from './locales/fr/profile.json'
import questsFr from './locales/fr/quests.json'
import returnBonusFr from './locales/fr/returnBonus.json'
import rewardsFr from './locales/fr/rewards.json'
import settingsFr from './locales/fr/settings.json'
import shopFr from './locales/fr/shop.json'
import skillsFr from './locales/fr/skills.json'
import statsFr from './locales/fr/stats.json'
import streakFr from './locales/fr/streak.json'
import teamFr from './locales/fr/team.json'
import teamPerksFr from './locales/fr/teamPerks.json'
import wagersFr from './locales/fr/wagers.json'
import wandererFr from './locales/fr/wanderer.json'
import weeklyChallengeFr from './locales/fr/weeklyChallenge.json'
import wishlistFr from './locales/fr/wishlist.json'

/** Langues supportées, dans l'ordre d'affichage voulu pour un futur sélecteur. */
export const SUPPORTED_LOCALES = ['fr', 'en'] as const
export type Locale = (typeof SUPPORTED_LOCALES)[number]

/**
 * Langue servie par défaut. Choix produit assumé (spec §2, lot 2 §5.1) :
 * ce n'est pas une erreur, ne pas le "corriger".
 */
export const DEFAULT_LOCALE: Locale = 'en'

/** Clé localStorage pour la préférence de langue mémorisée (spec §5.4). */
export const LOCALE_STORAGE_KEY = 'gachapon:locale'

/**
 * Cookie qui DOUBLE `LOCALE_STORAGE_KEY`, à la seule fin d'être lisible par
 * nginx (`$cookie_gachapon_locale`).
 *
 * Pourquoi un second support pour la même préférence : depuis le lot 3, `/`
 * part en 302 côté serveur avant que React ne démarre, donc `localStorage` —
 * que seul le navigateur peut lire — n'est plus consulté sur cette URL. Sans
 * ce cookie, un visiteur ayant choisi le français dans un navigateur
 * anglophone retomberait sur `/en` à chaque fois qu'il tape le domaine nu, et
 * sa préférence ne serait JAMAIS réappliquée : une fois sur `/en`, `main.tsx`
 * prend la branche « préfixe reconnu » et monte l'application sans relire la
 * préférence.
 *
 * Le nom n'a ni `:` ni `-` : nginx expose les cookies en
 * `$cookie_<nom en minuscules, tirets remplacés par des soulignés>`, et un `:`
 * n'y a pas de traduction. `LOCALE_STORAGE_KEY` garde la sienne — la renommer
 * perdrait la préférence de tous les visiteurs existants.
 */
export const LOCALE_COOKIE_NAME = 'gachapon_locale'

/** Un an : la préférence de langue n'a aucune raison d'expirer plus tôt. */
const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

/**
 * Écrit le cookie de langue. Point unique de cette construction — les
 * attributs doivent rester identiques partout, sinon un second cookie de même
 * nom mais de `Path` différent s'ajoute au premier et nginx lit le mauvais.
 *
 * `SameSite=Lax` et non `Strict` : la redirection de `/` doit voir le cookie
 * même quand le visiteur arrive depuis un lien externe. `Secure` seulement en
 * HTTPS, pour que le cookie fonctionne aussi sur le serveur de développement
 * en clair.
 */
export function persistLocaleCookie(locale: Locale): void {
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  // biome-ignore lint/suspicious/noDocumentCookie: la Cookie Store API que la règle recommande n'est pas servie par Safari ; `cookieStore.set` y est `undefined` et la préférence de langue serait perdue en silence sur tout un navigateur. `document.cookie` est ici le choix portable, et l'écriture est centralisée dans cette seule fonction — ce que la règle cherche à obtenir.
  document.cookie = `${LOCALE_COOKIE_NAME}=${locale}; Path=/; Max-Age=${LOCALE_COOKIE_MAX_AGE}; SameSite=Lax${secure}`
}

export function isSupportedLocale(value: string | undefined): value is Locale {
  return (
    value !== undefined &&
    (SUPPORTED_LOCALES as readonly string[]).includes(value)
  )
}

/**
 * Normalise puis valide une préférence de langue SAISIE — le paramètre
 * `?lang=`, le cookie `gachapon_locale`, la valeur mémorisée dans
 * localStorage. Rend `undefined` si ce n'est pas une langue servie.
 *
 * POURQUOI LA MISE EN MINUSCULES. `deploy/conf/nginx.conf` compare ces mêmes
 * sources avec `~*`, donc sans égard à la casse : `?lang=FR` y vaut français.
 * Sans cette normalisation, `isSupportedLocale('FR')` est faux et le front
 * retombe sur la source suivante — les deux couches désignent alors des
 * langues différentes pour une même requête. Vérifié : `?lang=FR` + cookie
 * `en` donnait `/fr` côté nginx et « en » côté front.
 *
 * Le choix est d'aligner sur LE PLUS PERMISSIF : quelqu'un qui écrit
 * `?lang=FR` veut du français, et le lui refuser ne rend service à personne.
 *
 * Volontairement PAS de `trim()` : nginx n'en fait pas non plus
 * (`~*^fr$`), donc l'ajouter ici recréerait une divergence sur `?lang=%20fr`.
 *
 * NE PAS L'UTILISER POUR LE SEGMENT DE CHEMIN. `/FR/guide` doit continuer à
 * n'être PAS reconnu : les `location` de nginx sont sensibles à la casse, les
 * routes de TanStack aussi, et rendre le préfixe insensible ferait diverger le
 * routage lui-même — on réglerait un désaccord en en créant un plus gros.
 * `localeFromPath` et `main.tsx` (branche du préfixe) appellent
 * `isSupportedLocale` directement, et doivent continuer.
 */
export function localeFromUserPreference(
  value: string | null | undefined,
): Locale | undefined {
  const normalized = value?.toLowerCase()
  return isSupportedLocale(normalized) ? normalized : undefined
}

/**
 * L'ORDRE DE PRIORITÉ des sources de langue pour une URL sans préfixe :
 * `?lang=` d'abord (un lien partagé doit toujours gagner), puis la préférence
 * mémorisée, puis le cookie qui la double, puis la langue du navigateur,
 * l'anglais en dernier recours.
 *
 * LE COOKIE EST UN REPLI, PAS UNE SUBSTITUTION : `localStorage` est la source
 * que le site écrit en premier et qui survit le mieux ; le cookie n'a été posé
 * que pour être lisible par nginx. Les deux ne peuvent différer que si
 * l'égalité qui les lie se rompt — et la navigation privée la rompt : certains
 * navigateurs y font LEVER `localStorage` alors que le cookie reste lisible.
 * Sans ce repli, nginx honorerait la préférence sur `/` et le front ne la
 * verrait plus ailleurs : deux couches décidant la même chose à partir de
 * sources différentes, c'est-à-dire le défaut que ce chantier a corrigé trois
 * fois.
 *
 * Fonction PURE, et ici plutôt que dans `main.tsx` : c'est la règle que
 * `deploy/conf/nginx.conf` doit reproduire à l'identique (voir ses quatre
 * cartes), donc la seule qu'on ait besoin d'exécuter à part pour comparer les
 * deux couches cas par cas. `readPreferredLocale` ci-dessous lui apporte
 * l'environnement.
 *
 * `browserLanguage` est tronquée à deux lettres ici et nulle part ailleurs :
 * `navigator.language` vaut « en-US », pas « en ».
 */
export function resolvePreferredLocale(
  langParam: string | null | undefined,
  storedPreference: string | null | undefined,
  cookiePreference: string | null | undefined,
  browserLanguage: string | null | undefined,
): Locale {
  return (
    localeFromUserPreference(langParam) ??
    localeFromUserPreference(storedPreference) ??
    localeFromUserPreference(cookiePreference) ??
    localeFromUserPreference(browserLanguage?.slice(0, 2)) ??
    DEFAULT_LOCALE
  )
}

/**
 * Préférence mémorisée, ou `null`.
 *
 * `try` OBLIGATOIRE et pas décoratif : en navigation privée, plusieurs
 * navigateurs ne rendent pas une valeur vide, ils LÈVENT sur l'accès. Sans
 * cette protection, le repli sur le cookie juste en dessous ne serait jamais
 * atteint — dans le cas précis qui l'a fait écrire.
 */
export function readStoredLocale(): string | null {
  try {
    return window.localStorage.getItem(LOCALE_STORAGE_KEY)
  } catch {
    return null
  }
}

/**
 * Valeur brute du cookie de langue, ou `undefined`.
 *
 * Volontairement SANS `decodeURIComponent` : nginx lit
 * `$cookie_gachapon_locale` tel quel, et décoder ici ferait diverger les deux
 * lectures sur un cookie bricolé à la main. Les codes de langue n'ont de toute
 * façon rien à encoder. Premier cookie du nom retenu, comme nginx.
 *
 * `try` par précaution : l'accès à `document.cookie` lève dans une iframe
 * bacs-à-sable sans `allow-same-origin`.
 */
export function readLocaleCookie(): string | undefined {
  try {
    for (const part of document.cookie.split(';')) {
      const separator = part.indexOf('=')
      if (
        separator !== -1 &&
        part.slice(0, separator).trim() === LOCALE_COOKIE_NAME
      ) {
        return part.slice(separator + 1)
      }
    }
  } catch {
    // Cookies inaccessibles — on continue avec les repères suivants.
  }
  return undefined
}

/**
 * Langue de destination pour une URL sans préfixe (`/`, `/shop`…), lue depuis
 * l'environnement du navigateur.
 *
 * Ici et non dans `main.tsx` pour que la lecture soit exécutable à part, elle
 * aussi : le cas « `localStorage` lève, le cookie répond » ne se prouve qu'en
 * appelant cette fonction, jamais en appelant `resolvePreferredLocale` seule.
 */
export function readPreferredLocale(): Locale {
  return resolvePreferredLocale(
    new URLSearchParams(window.location.search).get('lang'),
    readStoredLocale(),
    readLocaleCookie(),
    window.navigator.language,
  )
}

/**
 * Premier segment d'un chemin (`/fr/shop` → `fr`, `/` → `''`). Point unique
 * de cette extraction : `localeFromPath` ci-dessous, `main.tsx` (pour décider
 * s'il faut rediriger) et `useLocale.ts` en dépendent tous — ne pas
 * réimplémenter `pathname.split('/')[1]` ailleurs.
 */
export function firstPathSegment(pathname: string): string {
  return pathname.split('/')[1] ?? ''
}

/**
 * La langue vit dans le premier segment de l'URL (voir main.tsx, qui en fait
 * le `basepath` du routeur) : i18next doit démarrer synchronisé dessus pour
 * que le tout premier rendu soit déjà dans la bonne langue.
 */
export function localeFromPath(pathname: string): Locale {
  const first = firstPathSegment(pathname)
  return isSupportedLocale(first) ? first : DEFAULT_LOCALE
}

/**
 * Locale actuelle, à lire à CHAQUE appel (jamais mémorisée dans une variable
 * de module ou fermée dans un formateur construit une seule fois au
 * chargement) : un `Intl.NumberFormat`/`Intl.DateTimeFormat` capturé au
 * niveau module figerait la langue du tout premier rendu pour tout le monde,
 * pour toujours — voir `dayjs.locale(locale)` dans `main.tsx` pour le même
 * piège côté dates. Volontairement une fonction simple et non un hook `use…`
 * React : elle ne lit rien de réactif (changer de langue déclenche une
 * navigation dure, voir `useLocale.switchTo`), donc les composants qui n'ont
 * besoin que de lire la langue pour formater — pas de la changer — peuvent
 * l'appeler directement à chaque rendu sans payer le coût de `useLocale()`
 * (store auth + mutation de préférence).
 */
export function currentLocale(): Locale {
  return localeFromPath(window.location.pathname)
}

/**
 * En-tête `Accept-Language` à poser sur CHAQUE appel réseau du front, sans
 * quoi le back résout la langue du contenu (cartes, quêtes, compétences,
 * messages d'erreur, mails déclenchés par la requête…) depuis l'en-tête du
 * NAVIGATEUR plutôt que celle du site — la langue de l'inscription en
 * particulier scelle `User.locale`, donc la langue des mails transactionnels
 * pour tout le compte (lot 1). Point unique de cette construction : avant
 * la tâche 5 round 2, `fetchWithAuth.ts`, `api/auth.api.ts`, `api/stats.api.ts`
 * et `lib/api.ts` la recopiaient chacun (ou, pour les trois derniers, ne la
 * posaient pas du tout).
 *
 * `currentLocale()` est lue ICI, à l'appel — jamais mémorisée — pour la même
 * raison que `currentLocale()` elle-même : un en-tête calculé une fois au
 * chargement d'un module servirait la langue du premier onglet ouvert à
 * toutes les requêtes suivantes de la session, y compris depuis un autre
 * onglet resté sous un préfixe différent.
 *
 * Ne remplace jamais un `Accept-Language` déjà présent dans `init` : un
 * appelant qui aurait une raison de forcer une langue reste prioritaire.
 */
export function withAcceptLanguage(init?: HeadersInit): Headers {
  const headers = new Headers(init)
  if (!headers.has('Accept-Language')) {
    headers.set('Accept-Language', currentLocale())
  }
  return headers
}

/**
 * Pluriels (tâches 6 à 11) : i18next résout `key_one`/`key_other` via
 * `Intl.PluralRules(locale).select(count)` — voir `t(key, { count })`.
 * Vérifié avec la version d'i18next de ce dépôt : la catégorie "one" du
 * français CLDR couvre 0 ET 1 (`i = 0,1`), donc `key_one` affiche déjà
 * "0 carte" au singulier ; l'anglais ne classe que 1 dans "one", donc
 * `key_other` affiche "0 cards" au pluriel. Aucun suffixe `_zero` n'est
 * nécessaire ni supporté par ce résolveur — fournir seulement `_one` et
 * `_other` sur toute clé comptée, et tester explicitement le cas 0 (c'est le
 * seul endroit où FR et EN divergent structurellement, pas seulement sur
 * l'orthographe du mot).
 */

// Chargement statique des ressources : pas de lazy-loading, le gain sur le
// bundle est marginal ici et un flash de clés brutes coûte plus cher.
void i18next.use(initReactI18next).init({
  resources: {
    fr: {
      about: aboutFr,
      discord: discordFr,
      common: commonFr,
      errors: errorsFr,
      notifications: notificationsFr,
      layout: layoutFr,
      archetypes: archetypesFr,
      achievements: achievementsFr,
      skills: skillsFr,
      teamPerks: teamPerksFr,
      shop: shopFr,
      admin: adminFr,
      auth: authFr,
      combat: combatFr,
      team: teamFr,
      wagers: wagersFr,
      collection: collectionFr,
      wishlist: wishlistFr,
      prestige: prestigeFr,
      profile: profileFr,
      returnBonus: returnBonusFr,
      rewards: rewardsFr,
      stats: statsFr,
      streak: streakFr,
      equipment: equipmentFr,
      gacha: gachaFr,
      guest: guestFr,
      quests: questsFr,
      leaderboard: leaderboardFr,
      home: homeFr,
      guide: guideFr,
      changelog: changelogFr,
      level: levelFr,
      machine: machineFr,
      machines: machinesFr,
      settings: settingsFr,
      orders: ordersFr,
      alchemy: alchemyFr,
      cardBacks: cardBacksFr,
      wanderer: wandererFr,
      weeklyChallenge: weeklyChallengeFr,
    },
    en: {
      about: aboutEn,
      discord: discordEn,
      common: commonEn,
      errors: errorsEn,
      notifications: notificationsEn,
      layout: layoutEn,
      archetypes: archetypesEn,
      achievements: achievementsEn,
      skills: skillsEn,
      teamPerks: teamPerksEn,
      shop: shopEn,
      admin: adminEn,
      auth: authEn,
      combat: combatEn,
      team: teamEn,
      wagers: wagersEn,
      collection: collectionEn,
      wishlist: wishlistEn,
      prestige: prestigeEn,
      profile: profileEn,
      returnBonus: returnBonusEn,
      rewards: rewardsEn,
      stats: statsEn,
      streak: streakEn,
      equipment: equipmentEn,
      gacha: gachaEn,
      guest: guestEn,
      quests: questsEn,
      leaderboard: leaderboardEn,
      home: homeEn,
      guide: guideEn,
      changelog: changelogEn,
      level: levelEn,
      machine: machineEn,
      machines: machinesEn,
      settings: settingsEn,
      orders: ordersEn,
      alchemy: alchemyEn,
      cardBacks: cardBacksEn,
      wanderer: wandererEn,
      weeklyChallenge: weeklyChallengeEn,
    },
  },
  lng: localeFromPath(window.location.pathname),
  defaultNS: 'common',
  ns: [
    'about',
    'discord',
    'common',
    'errors',
    'notifications',
    'layout',
    'archetypes',
    'achievements',
    'skills',
    'teamPerks',
    'shop',
    'admin',
    'auth',
    'combat',
    'team',
    'wagers',
    'collection',
    'wishlist',
    'prestige',
    'profile',
    'returnBonus',
    'rewards',
    'stats',
    'streak',
    'equipment',
    'gacha',
    'guest',
    'quests',
    'leaderboard',
    'home',
    'guide',
    'changelog',
    'level',
    'machine',
    'machines',
    'settings',
    'orders',
    'alchemy',
    'cardBacks',
    'wanderer',
    'weeklyChallenge',
  ],
  interpolation: {
    // React échappe déjà le rendu — un double échappement casserait les
    // apostrophes/accents dans les traductions.
    escapeValue: false,
  },
  // Aucun repli silencieux sur le français : une traduction manquante doit
  // se voir. Le contenu de jeu, lui, se replie — mais côté serveur (lot 1).
  fallbackLng: false,
  returnEmptyString: false,
  parseMissingKeyHandler: (key) => key,
})

export default i18next
