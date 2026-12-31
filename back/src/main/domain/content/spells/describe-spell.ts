import { DEFAULT_GRID_RULES } from '../../combat/grid/grid-rules'
import type {
  Condition,
  Effect,
  LoggedStatusId,
  Shape,
  Spell,
  StatusId,
} from '../../combat/grid/spell'

export type SpellLocale = 'fr' | 'en'
type Text = Record<SpellLocale, string>
const t = (fr: string, en: string): Text => ({ fr, en })

// --- Nombres ---------------------------------------------------------------

const num = (value: number, l: SpellLocale): string =>
  l === 'fr' ? String(value).replace('.', ',') : String(value)
/** Lisible d'un coup d'œil : entier dès 10 %, une décimale en dessous. */
const rounded = (value: number): number =>
  Math.abs(value) >= 10 ? Math.round(value) : Math.round(value * 10) / 10
const pct = (value: number, l: SpellLocale): string =>
  l === 'fr' ? `${num(rounded(value), l)} %` : `${num(rounded(value), l)}%`
const secs = (ms: number, l: SpellLocale): string =>
  l === 'fr' ? `${num(ms / 1000, l)} s` : `${num(ms / 1000, l)}s`
const cells = (n: number, l: SpellLocale): string =>
  l === 'fr' ? `${n} case${n > 1 ? 's' : ''}` : `${n} cell${n > 1 ? 's' : ''}`

const PARTS: [string, Text][] = [
  ['atkPct', t('de l’ATQ', 'of ATK')],
  ['defPct', t('de la DEF', 'of DEF')],
  ['casterHpPct', t('des PV max du lanceur', 'of the caster’s max HP')],
  ['maxHpPct', t('des PV max de la cible', 'of the target’s max HP')],
]

/** Soin ou bouclier : `maxHpPct` se lit sur celui qui le reçoit. */
const OWN_MAX_HP = t('de ses PV max', 'of their max HP')
const EACH_MAX_HP = t('des PV max de chacun', 'of their max HP')

/** « 120 % de l'ATQ + 5 % des PV max du lanceur ». */
function parts(effect: Effect, l: SpellLocale, team = false): string {
  const given: Partial<Record<string, unknown>> = effect
  const care = effect.type === 'HEAL' || effect.type === 'SHIELD'
  return PARTS.filter(([key]) => typeof given[key] === 'number')
    .map(([key, label]) => {
      const own = team ? EACH_MAX_HP : OWN_MAX_HP
      const text = care && key === 'maxHpPct' ? own : label
      return `${pct(given[key] as number, l)} ${text[l]}`
    })
    .join(' + ')
}

/** « 120 % de l'ATQ de dégâts », ou « des dégâts égaux à 5 % des PV max du lanceur ». */
function damage(effect: Effect, l: SpellLocale): string {
  const text = parts(effect, l)
  if ('casterHpPct' in effect && effect.casterHpPct) {
    return l === 'fr' ? `des dégâts égaux à ${text}` : `damage equal to ${text}`
  }
  return l === 'fr' ? `${text} de dégâts` : `${text} damage`
}

// --- Formes ----------------------------------------------------------------

const SHAPES: Record<Shape['type'], (shape: Shape, l: SpellLocale) => string> =
  {
    TARGET: (_s, l) =>
      t(
        'Touche un seul ennemi : celui que le lanceur attaque.',
        'Hits a single enemy: the one the caster is attacking.',
      )[l],
    TARGET_ADJACENT: (_s, l) =>
      t(
        'Touche la cible et les ennemis autour d’elle.',
        'Hits the target and the enemies around it.',
      )[l],
    LINE: (s, l) =>
      s.type === 'LINE'
        ? t(
            `Touche les ennemis sur une ligne de ${cells(s.length, l)}.`,
            `Hits enemies in a line of ${cells(s.length, l)}.`,
          )[l]
        : '',
    CONE: (s, l) =>
      s.type === 'CONE'
        ? t(
            `Touche les ennemis dans un cône de ${cells(s.length, l)}.`,
            `Hits enemies in a cone of ${cells(s.length, l)}.`,
          )[l]
        : '',
    RING: (s, l) =>
      s.type === 'RING'
        ? t(
            `Touche les ennemis à ${cells(s.radius, l)} ou moins du lanceur.`,
            `Hits enemies within ${cells(s.radius, l)} of the caster.`,
          )[l]
        : '',
    FARTHEST_ENEMY: (s, l) =>
      s.type === 'FARTHEST_ENEMY' && s.finishBelowPct
        ? t(
            `Vise sa cible actuelle si elle a moins de ${pct(s.finishBelowPct, l)} de PV, sinon l’ennemi le plus éloigné.`,
            `Targets its current target if it is below ${pct(s.finishBelowPct, l)} HP, otherwise the farthest enemy.`,
          )[l]
        : t('Vise l’ennemi le plus éloigné.', 'Targets the farthest enemy.')[l],
    WEAKEST_ENEMY: (_s, l) =>
      t('Vise l’ennemi le plus blessé.', 'Targets the most wounded enemy.')[l],
    ALL_ENEMIES: (_s, l) =>
      t('Touche tous les ennemis.', 'Hits all enemies.')[l],
    LOWEST_ALLY: (_s, l) =>
      t('Vise l’allié le plus blessé.', 'Targets the most wounded ally.')[l],
    ALL_ALLIES: (_s, l) =>
      t('S’applique à toute l’équipe.', 'Applies to the whole team.')[l],
    SELF: (_s, l) => t('S’applique au lanceur.', 'Applies to the caster.')[l],
    ALLY_BOSS: (_s, l) =>
      t('S’applique au boss allié.', 'Applies to the allied boss.')[l],
    DEAD_ALLY: (_s, l) =>
      t('Vise le dernier allié tombé.', 'Targets the last fallen ally.')[l],
  }

// --- Statuts ---------------------------------------------------------------

type StatusText = (p: string, d: string) => Text

const STATUSES: Record<StatusId, StatusText> = {
  ATK_UP: (p, d) =>
    t(`Augmente l’ATQ de ${p} pendant ${d}`, `Raises ATK by ${p} for ${d}`),
  DEF_UP: (p, d) =>
    t(`Augmente la DEF de ${p} pendant ${d}`, `Raises DEF by ${p} for ${d}`),
  SPD_UP: (p, d) =>
    t(
      `Augmente la vitesse de ${p} pendant ${d}`,
      `Raises speed by ${p} for ${d}`,
    ),
  ATK_DOWN: (p, d) =>
    t(`Réduit l’ATQ de ${p} pendant ${d}`, `Lowers ATK by ${p} for ${d}`),
  DEF_DOWN: (p, d) =>
    t(`Réduit la DEF de ${p} pendant ${d}`, `Lowers DEF by ${p} for ${d}`),
  SPD_DOWN: (p, d) =>
    t(
      `Réduit la vitesse de ${p} pendant ${d}`,
      `Lowers speed by ${p} for ${d}`,
    ),
  MARK: (p, d) =>
    t(
      `Marque la cible, qui subit ${p} de dégâts en plus pendant ${d}`,
      `Marks the target, which takes ${p} more damage for ${d}`,
    ),
  ANTI_HEAL: (p, d) =>
    t(
      `Réduit les soins reçus de ${p} pendant ${d}`,
      `Lowers healing received by ${p} for ${d}`,
    ),
  STUN: (_p, d) => t(`Étourdit pendant ${d}`, `Stuns for ${d}`),
  FREEZE: (_p, d) =>
    t(
      `Gèle pendant ${d} ou jusqu’au prochain coup direct`,
      `Freezes for ${d} or until the next direct hit`,
    ),
  SILENCE: (_p, d) => t(`Réduit au silence pendant ${d}`, `Silences for ${d}`),
  TAUNT: (_p, d) => t(`Provoque pendant ${d}`, `Taunts for ${d}`),
  IMMUNITY: (_p, d) =>
    t(
      `Immunise contre les malus pendant ${d}`,
      `Grants immunity to debuffs for ${d}`,
    ),
  INVINCIBLE: (_p, d) =>
    t(`Rend invincible pendant ${d}`, `Grants invincibility for ${d}`),
  ENDURE: (_p, d) =>
    t(
      `Empêche de tomber sous 1 PV pendant ${d}`,
      `Prevents dropping below 1 HP for ${d}`,
    ),
  REGEN: (p, d) =>
    t(
      `Rend ${p} des PV max par seconde pendant ${d}`,
      `Restores ${p} of max HP per second for ${d}`,
    ),
  COUNTER: (_p, d) =>
    t(`Fait riposter aux attaques pendant ${d}`, `Counters attacks for ${d}`),
  REFLECT: (p, d) =>
    t(
      `Renvoie ${p} des dégâts subis pendant ${d}`,
      `Reflects ${p} of damage taken for ${d}`,
    ),
}

/** « Si la cible porte … » */
const CARRIED: Record<LoggedStatusId, Text> = {
  ATK_UP: t('un bonus d’ATQ', 'an ATK buff'),
  DEF_UP: t('un bonus de DEF', 'a DEF buff'),
  SPD_UP: t('un bonus de vitesse', 'a speed buff'),
  ATK_DOWN: t('un malus d’ATQ', 'an ATK debuff'),
  DEF_DOWN: t('un malus de DEF', 'a DEF debuff'),
  SPD_DOWN: t('un malus de vitesse', 'a speed debuff'),
  MARK: t('une marque', 'a mark'),
  ANTI_HEAL: t('un malus de soin', 'a healing debuff'),
  STUN: t('un étourdissement', 'a stun'),
  FREEZE: t('un gel', 'a freeze'),
  SILENCE: t('un silence', 'a silence'),
  TAUNT: t('une provocation', 'a taunt'),
  IMMUNITY: t('une immunité', 'an immunity'),
  INVINCIBLE: t('une invincibilité', 'an invincibility'),
  ENDURE: t('un dernier souffle', 'a last breath'),
  REGEN: t('une régénération', 'a regeneration'),
  COUNTER: t('une riposte', 'a counter'),
  REFLECT: t('un renvoi', 'a reflect'),
  SHIELD: t('un bouclier', 'a shield'),
  DOT: t('des dégâts sur la durée', 'damage over time'),
  BOMB: t('une bombe', 'a bomb'),
}

const MAX_HP_CAP = DEFAULT_GRID_RULES.maxHpDamageCapAtkPct

// --- Effets ----------------------------------------------------------------

const EFFECTS: {
  [T in Effect['type']]: (
    effect: Extract<Effect, { type: T }>,
    l: SpellLocale,
    team: boolean,
  ) => Text
} = {
  DAMAGE: (e, l) => {
    const hits = e.hits ?? 1
    return t(
      `Inflige ${damage(e, l)}${hits > 1 ? `, ${hits} fois` : ''}`,
      `Deals ${damage(e, l)}${hits > 1 ? `, ${hits} times` : ''}`,
    )
  },
  DAMAGE_MAX_HP: (e, l) =>
    t(
      `Inflige ${pct(e.pct, l)} des PV max de la cible, sans dépasser ${pct(MAX_HP_CAP, l)} de l’ATQ du lanceur`,
      `Deals ${pct(e.pct, l)} of the target’s max HP, up to ${pct(MAX_HP_CAP, l)} of the caster’s ATK`,
    ),
  DOT: (e, l) =>
    t(
      `Inflige ${damage(e, l)} par seconde pendant ${secs(e.durationMs, l)}`,
      `Deals ${damage(e, l)} per second for ${secs(e.durationMs, l)}`,
    ),
  HEAL: (e, l, team) =>
    t(`Soigne de ${parts(e, l, team)}`, `Heals for ${parts(e, l, team)}`),
  SHIELD: (e, l, team) =>
    t(
      `Pose un bouclier de ${parts(e, l, team)} pendant ${secs(e.durationMs, l)}`,
      `Grants a shield of ${parts(e, l, team)} for ${secs(e.durationMs, l)}`,
    ),
  STATUS: (e, l) =>
    STATUSES[e.status](pct(e.pct ?? 0, l), secs(e.durationMs, l)),
  CLEANSE: () => t('Retire les malus', 'Removes debuffs'),
  DISPEL: () => t('Retire les bonus', 'Removes buffs'),
  PUSH: (e, l) =>
    t(`Repousse de ${cells(e.cells, l)}`, `Pushes back ${cells(e.cells, l)}`),
  PULL: (e, l) =>
    t(`Attire de ${cells(e.cells, l)}`, `Pulls ${cells(e.cells, l)}`),
  LEAP: () => t('Saute au contact de la cible', 'Leaps next to the target'),
  SWAP: () =>
    t('Échange sa place avec la cible', 'Swaps places with the target'),
  ENERGY_GIVE: (e, l) =>
    t(`Donne ${pct(e.pct, l)} d’énergie`, `Gives ${pct(e.pct, l)} energy`),
  ENERGY_DRAIN: (e, l) =>
    t(`Retire ${pct(e.pct, l)} d’énergie`, `Drains ${pct(e.pct, l)} energy`),
  EXECUTE: (e, l) =>
    t(
      `Achève la cible sous ${pct(e.belowPct, l)} de PV, sauf un boss`,
      `Executes the target below ${pct(e.belowPct, l)} HP, unless it is a boss`,
    ),
  STEAL_BUFFS: () =>
    t(
      'Vole les bonus de la cible, sauf son bouclier',
      'Steals the target’s buffs, except its shield',
    ),
  BOMB: (e, l) =>
    t(
      `Pose une bombe qui explose après ${secs(e.delayMs, l)} : ${parts(e, l)} de dégâts au porteur et à ses voisins`,
      `Plants a bomb that explodes after ${secs(e.delayMs, l)}: ${parts(e, l)} damage to the bearer and its neighbors`,
    ),
  SUMMON: (e, l) => {
    const s = e.summon
    const kind =
      s.basicAttack === false
        ? t('une tourelle', 'a turret')
        : t('un familier', 'a familiar')
    return t(
      `Invoque ${kind.fr} : ${pct(s.hpPct, l)} des PV et ${pct(s.atkPct, l)} de l’ATQ du lanceur, portée ${s.range}`,
      `Summons ${kind.en}: ${pct(s.hpPct, l)} of the caster’s HP and ${pct(s.atkPct, l)} of its ATK, range ${s.range}`,
    )
  },
  REVIVE: (e, l) =>
    t(
      `Relève l’allié avec ${pct(e.hpPct, l)} de ses PV`,
      `Revives the ally with ${pct(e.hpPct, l)} of its HP`,
    ),
}

// --- Conditions et destinataires -------------------------------------------

function condition(when: Condition, l: SpellLocale): string {
  switch (when.if) {
    case 'TARGET_HP_BELOW':
      return t(
        `Si la cible a moins de ${pct(when.pct, l)} de PV au lancement`,
        `If the target is below ${pct(when.pct, l)} HP on cast`,
      )[l]
    case 'TARGET_HP_ABOVE':
      return t(
        `Si la cible a plus de ${pct(when.pct, l)} de PV au lancement`,
        `If the target is above ${pct(when.pct, l)} HP on cast`,
      )[l]
    case 'CASTER_HP_BELOW':
      return t(
        `Si le lanceur a moins de ${pct(when.pct, l)} de PV`,
        `If the caster is below ${pct(when.pct, l)} HP`,
      )[l]
    case 'TARGET_HAS_DEBUFF':
      return t(
        'Si la cible porte déjà un malus',
        'If the target already has a debuff',
      )[l]
    case 'ALLY_DEAD':
      return t('Si un allié est tombé', 'If an ally has fallen')[l]
    default:
      return t(
        `Si la cible porte déjà ${CARRIED[when.status].fr}`,
        `If the target already has ${CARRIED[when.status].en}`,
      )[l]
  }
}

const RECIPIENTS: Record<NonNullable<Effect['to']>, Text> = {
  SELF: t(' (lanceur)', ' (caster)'),
  LOWEST_ALLY: t(' (allié le plus blessé)', ' (most wounded ally)'),
  ALL_ALLIES: t(' (toute l’équipe)', ' (whole team)'),
}

/** Un don d'énergie ne revient jamais à celui qui le fait. */
const OTHER_ALLIES = t(' (autres alliés)', ' (other allies)')

const lowerFirst = (text: string): string =>
  text.charAt(0).toLowerCase() + text.slice(1)

function line(effect: Effect, shape: Shape, l: SpellLocale): string {
  const describe = EFFECTS[effect.type] as (
    e: Effect,
    l: SpellLocale,
    team: boolean,
  ) => Text
  // Sans destinataire, l'effet touche ceux que vise la forme du sort.
  const team = (effect.to ?? shape.type) === 'ALL_ALLIES'
  const others = effect.type === 'ENERGY_GIVE' && team
  const recipient = others ? OTHER_ALLIES : effect.to && RECIPIENTS[effect.to]
  const body = `${describe(effect, l, team)[l]}${recipient ? recipient[l] : ''}.`
  if (!effect.when) {
    return body
  }
  const sep = l === 'fr' ? ' : ' : ': '
  return `${condition(effect.when, l)}${sep}${lowerFirst(body)}`
}

const READY = t(
  'Prêt dès le début du combat.',
  'Ready as soon as the fight starts.',
)

/** Un sort dont l'élan remplit la jauge part à la première occasion. */
const isReady = (spell: Spell): boolean =>
  spell.startEnergy !== undefined && spell.startEnergy >= spell.cost

/**
 * Ce que fait un sort, phrase par phrase, tiré de sa fiche : le texte ne peut
 * pas dire autre chose que le moteur. Passer la fiche déjà mise à l'échelle
 * du palier à afficher.
 */
export function describeSpell(spell: Spell, locale: SpellLocale): string[] {
  const shape = SHAPES[spell.shape.type](spell.shape, locale)
  return [
    ...(isReady(spell) ? [READY[locale]] : []),
    ...(shape ? [shape] : []),
    ...spell.effects.map((effect) => line(effect, spell.shape, locale)),
  ]
}

/**
 * La nature de chaque ligne de `describeSpell`, dans le même ordre : `READY`
 * pour un sort chargé d'avance, `SHAPE` pour la zone, puis le type de chaque
 * effet (`STATUS:<statut>` pour un statut). L'écran s'en sert pour choisir une
 * icône, pas pour le texte.
 */
export function describeSpellKinds(spell: Spell): string[] {
  const shape = SHAPES[spell.shape.type](spell.shape, 'fr')
  return [
    ...(isReady(spell) ? ['READY'] : []),
    ...(shape ? ['SHAPE'] : []),
    ...spell.effects.map((e) =>
      e.type === 'STATUS' ? `STATUS:${e.status}` : e.type,
    ),
  ]
}

/** Les unités d'un combat à préparer, avec ce que fait leur sort, pour l'écran. */
export function withSpellLines<T extends { spell?: Spell }>(
  units: T[],
  locale: SpellLocale,
): (T & { spellLines?: string[]; spellKinds?: string[] })[] {
  return units.map((unit) =>
    unit.spell
      ? {
          ...unit,
          spellLines: describeSpell(unit.spell, locale),
          spellKinds: describeSpellKinds(unit.spell),
        }
      : unit,
  )
}
