import Boom from '@hapi/boom'

import { errorMessage } from '../../infra/i18n/error-messages'
import { getCurrentLocale } from '../../infra/i18n/locale-context'
import type { IocContainer } from '../../types/application/ioc'
import { CARD_ROSTER } from '../content/card-roster'
import { type BoardView, boardView } from '../content/monsters/encounter-boards'
import { CARD_SPELLS } from '../content/spells/catalog'
import {
  SET_BONUS_CONFIG_KEYS,
  setBonusesFromConfig,
} from '../equipment/set-bonuses'
import { DUMMY_TEAM_KEY } from './combat-team-keys'
import type { Element } from './element'
import { DEFAULT_BOARD } from './grid/board'
import { defaultFormation, seatUnits } from './grid/formation'
import { gridDamageTo } from './grid/grid-damage-log'
import { DEFAULT_GRID_RULES } from './grid/grid-rules'
import {
  type GridLogEntry,
  type GridUnit,
  simulateGridBattle,
} from './grid/grid-simulator'
import { toGridUnit } from './grid/grid-unit-builder'
import type { Cell } from './grid/hex'
import { buildPlayerGridUnits } from './grid/player-units'
import { type SpellDemo, simulateSpellDemo } from './spell-demo'

/** Un mannequin tel que le joueur le règle. */
export interface DummySpec {
  element: Element | null
  def: number
  /** 0 = il encaisse sans riposter. */
  atk: number
}

const DUMMY_CONFIG_KEYS = [
  'combat.baseCritRate',
  'combat.baseCritDmg',
  'combat.baseArmorPen',
  'combat.baseLifesteal',
  ...SET_BONUS_CONFIG_KEYS,
] as const

/** Les mannequins se tiennent sur la colonne de front du camp B. */
const DUMMY_CELLS: readonly Cell[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 1, r: 1 },
]

/**
 * Le mannequin réglé par le joueur : planté sur sa case, sans sort, aux PV
 * sans fond. Avec une ATQ il frappe à distance, sinon il encaisse.
 * ponytail: PV infinis, les effets « cible sous X % PV » ne se mesurent pas.
 */
export function dummyGridUnit(spec: DummySpec, index: number): GridUnit {
  const cell = DUMMY_CELLS[index]
  if (!cell) {
    throw new Error(`Pas de case pour le mannequin ${index}`)
  }
  return {
    id: `B${index}`,
    cell,
    hp: 1_000_000_000,
    atk: spec.atk,
    def: spec.def,
    spd: 100,
    critRate: 0,
    critDmg: 100,
    armorPen: 0,
    lifesteal: 0,
    range: 6,
    mobile: false,
    basicAttack: spec.atk > 0,
    element: spec.element,
  }
}

export type DummyFightResult = {
  teamA: GridUnit[]
  teamB: GridUnit[]
  log: GridLogEntry[]
  /** Dégâts reçus par chaque mannequin, dans l'ordre de la demande. */
  damageByDummy: number[]
  board: BoardView
  durationMs: number
}

/** Le combat d'entraînement : il dure jusqu'à la limite de temps du moteur. */
export function simulateDummyFight(
  team: GridUnit[],
  dummies: readonly DummySpec[],
  seed: string,
): DummyFightResult {
  // Le placement hérité peut venir d'un plateau plus large que la plaine.
  const teamA = seatUnits(team, DEFAULT_BOARD.deployA)
  const teamB = dummies.map(dummyGridUnit)
  const { log, durationMs } = simulateGridBattle({
    board: DEFAULT_BOARD,
    teamA,
    teamB,
    seed,
  })
  return {
    teamA,
    teamB,
    log,
    damageByDummy: teamB.map((unit) => gridDamageTo(log, unit.id)),
    board: boardView(DEFAULT_BOARD),
    durationMs,
  }
}

export class TrainingDummyDomain {
  readonly #postgresOrm: IocContainer['postgresOrm']
  readonly #configService: IocContainer['configService']
  readonly #storageClient: IocContainer['storageClient']
  readonly #combatTeamTx: IocContainer['combatTeamTx']

  constructor({
    postgresOrm,
    configService,
    storageClient,
    combatTeamTx,
  }: Pick<
    IocContainer,
    'postgresOrm' | 'configService' | 'storageClient' | 'combatTeamTx'
  >) {
    this.#postgresOrm = postgresOrm
    this.#configService = configService
    this.#storageClient = storageClient
    this.#combatTeamTx = combatTeamTx
  }

  /** Combat à blanc de l'équipe « mannequin » : ni énergie, ni butin, ni quête. */
  async fight(userId: string, dummies: DummySpec[]): Promise<DummyFightResult> {
    const c = await this.#configService.getMany(...DUMMY_CONFIG_KEYS)
    const prisma = this.#postgresOrm.prisma
    const { userCardIds, cells } = await this.#combatTeamTx.resolveIdsInTx(
      prisma,
      userId,
      DUMMY_TEAM_KEY,
    )
    if (userCardIds.length === 0) {
      throw Boom.badRequest(errorMessage('combat.noTeamComposed'))
    }
    const teamA = await buildPlayerGridUnits(prisma, {
      userId,
      userCardIds,
      cells,
      baseStats: {
        critRate: c['combat.baseCritRate'],
        critDmg: c['combat.baseCritDmg'],
        armorPen: c['combat.baseArmorPen'],
        lifesteal: c['combat.baseLifesteal'],
      },
      setDefs: setBonusesFromConfig(c),
      publicUrl: (key) => this.#storageClient.publicUrl(key),
    })
    if (teamA.length === 0) {
      throw Boom.badRequest(errorMessage('combat.cardsNotOwnedByPlayer'))
    }
    return simulateDummyFight(teamA, dummies, `${userId}:dummy:${Date.now()}`)
  }

  /**
   * Le sort d'une carte du catalogue montré seul, sans équipement, au niveau
   * et au palier demandés. `null` : la carte n'a pas de sort.
   */
  async spellDemo(
    code: string,
    palier: number,
    level: number,
  ): Promise<SpellDemo | null> {
    const roster = CARD_ROSTER[code]
    const sheet = CARD_SPELLS[code]
    if (!(roster && sheet)) {
      return null
    }
    const c = await this.#configService.getMany(...DUMMY_CONFIG_KEYS)
    const [cell] = defaultFormation([roster.archetype])
    const caster = toGridUnit(
      {
        id: 'A0',
        cell: cell as Cell,
        code,
        level,
        palier,
        finishes: [],
        pieces: [],
        setDefs: setBonusesFromConfig(c),
        baseStats: {
          critRate: c['combat.baseCritRate'],
          critDmg: c['combat.baseCritDmg'],
          armorPen: c['combat.baseArmorPen'],
          lifesteal: c['combat.baseLifesteal'],
        },
        spell: sheet.spell,
      },
      DEFAULT_GRID_RULES,
    )
    return simulateSpellDemo({
      ...caster,
      spellName: getCurrentLocale() === 'EN' ? sheet.nameEn : sheet.nameFr,
    })
  }
}
