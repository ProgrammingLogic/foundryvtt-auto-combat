/** Questions that strategies, rules and the route search ask about a snapshot. */
import { lineKey, squareKey, stepKey } from "./battlefield-snapshot.js";
import { coveredSquares, gapsToFeet, isWithinRange, measureGaps } from "./grid-geometry.js";

/**
 * @import { AttackRoutine, BattlefieldSnapshot, OtherCreature, Position, Side, Square } from "./battlefield-snapshot.js"
 */

/**
 * Friendly and hostile creatures oppose each other. Neutral and secret creatures oppose nobody.
 *
 * @param {Side} firstSide
 * @param {Side} secondSide
 * @returns {boolean}
 */
export function areOpposed(firstSide, secondSide) {
  return (
    (firstSide === "friendly" && secondSide === "hostile") ||
    (firstSide === "hostile" && secondSide === "friendly")
  );
}

/**
 * @param {BattlefieldSnapshot} snapshot
 * @param {OtherCreature} creature
 * @returns {boolean}
 */
export function isValidTarget(snapshot, creature) {
  return creature.isTargetable && areOpposed(snapshot.actingCreature.side, creature.side);
}

/**
 * @param {BattlefieldSnapshot} snapshot
 * @returns {OtherCreature[]}
 */
export function listTargets(snapshot) {
  return snapshot.otherCreatures.filter((creature) => isValidTarget(snapshot, creature));
}

/**
 * @param {BattlefieldSnapshot} snapshot
 * @returns {Square}
 */
export function startingSquare({ actingCreature }) {
  return { column: actingCreature.position.column, row: actingCreature.position.row };
}

/**
 * Where the acting creature would be if it stood on a square. It never changes elevation.
 *
 * @param {BattlefieldSnapshot} snapshot
 * @param {Square} square
 * @returns {Position}
 */
function positionAt({ actingCreature }, square) {
  return { column: square.column, row: square.row, elevation: actingCreature.position.elevation };
}

/**
 * @param {BattlefieldSnapshot} snapshot
 * @param {Square} square    Where the acting creature would stand.
 * @param {OtherCreature} other
 */
function gapsFrom(snapshot, square, other) {
  return measureGaps(
    positionAt(snapshot, square),
    snapshot.actingCreature.space,
    other.position,
    other.space,
  );
}

/**
 * @param {BattlefieldSnapshot} snapshot
 * @param {Square} square
 * @param {OtherCreature} other
 * @returns {number} Feet, ignoring walls and creatures.
 */
export function straightLineDistance(snapshot, square, other) {
  return gapsToFeet(gapsFrom(snapshot, square, other));
}

/**
 * @param {BattlefieldSnapshot} snapshot
 * @param {Square} square
 * @param {OtherCreature} target
 * @param {AttackRoutine} routine
 * @returns {boolean}
 */
export function canAttackFrom(snapshot, square, target, routine) {
  return (
    isWithinRange(gapsFrom(snapshot, square, target), routine.range, snapshot.reachCornerRule) &&
    !snapshot.blockedLines.has(lineKey(target.id, square))
  );
}

/**
 * Enemies that threaten the acting creature while it stands on a square. For a creature that covers several
 * squares, threatening any one of them counts.
 *
 * @param {BattlefieldSnapshot} snapshot
 * @param {Square} square
 * @returns {string[]} Creature ids, sorted.
 */
export function threateningEnemyIds(snapshot, square) {
  return snapshot.otherCreatures
    .filter(
      (other) =>
        areOpposed(snapshot.actingCreature.side, other.side) &&
        other.threatRanges.some((range) =>
          isWithinRange(gapsFrom(snapshot, square, other), range, snapshot.reachCornerRule),
        ) &&
        !snapshot.blockedLines.has(lineKey(other.id, square)),
    )
    .map((other) => other.id)
    .sort();
}

/**
 * Enemies whose threatened squares a route leaves. Each enemy counts once however many squares are left.
 *
 * @param {BattlefieldSnapshot} snapshot
 * @param {Square[]} route    Includes the starting square.
 * @returns {string[]} Creature ids, sorted.
 */
export function provokedEnemyIds(snapshot, route) {
  const squaresLeft = route.slice(0, -1);
  return [...new Set(squaresLeft.flatMap((square) => threateningEnemyIds(snapshot, square)))].sort();
}

/**
 * Prepares fast checks for where the acting creature may walk and stop. Allies can be walked through but not
 * stopped on. Everyone else blocks. Creatures far enough above or below do not matter.
 *
 * @param {BattlefieldSnapshot} snapshot
 * @returns {{
 *   canStep: (from: Square, to: Square) => boolean,
 *   canPassThrough: (square: Square) => boolean,
 *   canStopOn: (square: Square) => boolean,
 * }}
 */
export function createMovementRules(snapshot) {
  const { actingCreature } = snapshot;
  /** @type {Set<string>} */
  const occupiedByAnyone = new Set();
  /** @type {Set<string>} */
  const occupiedByNonAlly = new Set();

  for (const other of snapshot.otherCreatures) {
    const { levels } = measureGaps(
      actingCreature.position,
      actingCreature.space,
      other.position,
      other.space,
    );
    if (levels > 0) continue;
    const isAlly = other.side === actingCreature.side;
    for (const square of coveredSquares(other.position, other.space)) {
      occupiedByAnyone.add(squareKey(square));
      if (!isAlly) occupiedByNonAlly.add(squareKey(square));
    }
  }

  /**
   * @param {Square} square
   * @param {Set<string>} occupied
   */
  const isFree = (square, occupied) =>
    coveredSquares(square, actingCreature.space).every((covered) => !occupied.has(squareKey(covered)));

  /** @param {Square} square */
  const canPassThrough = (square) => isFree(square, occupiedByNonAlly);

  return {
    canStep: (from, to) =>
      snapshot.squares.has(squareKey(to)) &&
      !snapshot.blockedSteps.has(stepKey(from, to)) &&
      canPassThrough(to),
    canPassThrough,
    canStopOn: (square) => isFree(square, occupiedByAnyone),
  };
}
