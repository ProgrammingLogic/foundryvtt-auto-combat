/**
 * Type definitions for the plain description of a battlefield that decisions are made from.
 *
 * Everything here is plain data: no functions and no Foundry objects. All distances are in feet.
 *
 * @typedef {{ column: number, row: number }} Square
 *   A grid square. For creatures larger than one square it is their top-left square.
 *
 * @typedef {{ column: number, row: number, elevation: number }} Position
 *
 * @typedef {{ columns: number, rows: number }} Space
 *   How many squares a creature takes up.
 *
 * @typedef {{ minimum: number, maximum: number }} AttackRange
 *   Reach in feet. A target must be farther than `minimum` (0 for none) and no farther than `maximum`.
 *
 * @typedef {"friendly" | "neutral" | "hostile" | "secret"} Side
 *
 * @typedef {{ itemId: string, actionId: string, name: string }} AttackUse
 *   One attack to trigger. The core only passes it through.
 *
 * @typedef {object} AttackRoutine
 * @property {"melee"} kind
 * @property {string} name
 * @property {AttackRange} range
 * @property {AttackUse[]} fullAttack      Everything to use for a full attack.
 * @property {AttackUse[]} singleAttack    What to use for a single attack.
 *
 * @typedef {object} Capabilities
 * @property {boolean} canAttack             May use a standard action to attack.
 * @property {boolean} canFullAttack         May use a full-round action to attack.
 * @property {boolean} canMove
 * @property {boolean} canMoveAndAttack      May move and attack in the same turn.
 * @property {boolean} canDoubleMove
 * @property {boolean} canTakeFiveFootStep
 *
 * @typedef {object} CreatureBase
 * @property {string} id
 * @property {string} name
 * @property {Side} side
 * @property {Position} position
 * @property {Space} space
 *
 * @typedef {CreatureBase & {
 *   speed: number,
 *   capabilities: Capabilities,
 *   attackRoutines: AttackRoutine[],
 * }} ActingCreature
 *
 * @typedef {CreatureBase & {
 *   isTargetable: boolean,
 *   threatRanges: AttackRange[],
 * }} OtherCreature
 *   `threatRanges` is empty for a creature that cannot make attacks of opportunity.
 *
 * @typedef {object} BattlefieldSnapshot
 * @property {ActingCreature} actingCreature
 * @property {OtherCreature[]} otherCreatures
 * @property {Set<string>} squares         Keys of the squares the acting creature might stand on (`squareKey`).
 * @property {Set<string>} blockedSteps    Steps between neighbouring squares that walls block (`stepKey`).
 * @property {Set<string>} blockedLines    Creature and square pairs with a wall between them (`lineKey`).
 * @property {boolean} reachCornerRule     Whether a 10-foot reach covers the second diagonal.
 */

/** The size of a square in feet. */
export const SQUARE_SIZE = 5;

/**
 * @param {Square} square
 * @returns {string}
 */
export function squareKey(square) {
  return `${square.column},${square.row}`;
}

/**
 * @param {Square} from
 * @param {Square} to
 * @returns {string}
 */
export function stepKey(from, to) {
  return `${squareKey(from)}>${squareKey(to)}`;
}

/**
 * @param {string} otherCreatureId
 * @param {Square} square    Where the acting creature would stand.
 * @returns {string}
 */
export function lineKey(otherCreatureId, square) {
  return `${otherCreatureId}@${squareKey(square)}`;
}
