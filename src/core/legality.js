/**
 * The rules an action must obey, whatever a strategy proposes and however it would score.
 */
import { squareKey } from "./battlefield-snapshot.js";
import {
  canAttackFrom,
  createMovementRules,
  isValidTarget,
  provokedEnemyIds,
  startingSquare,
} from "./battlefield-queries.js";
import { neighbouringSquares, routeCost } from "./grid-geometry.js";

/**
 * @import { BattlefieldSnapshot, Square } from "./battlefield-snapshot.js"
 * @import { Candidate } from "./decision-engine.js"
 */

/**
 * @param {BattlefieldSnapshot} snapshot
 * @returns {(candidate: Candidate) => string[]} Finds the reasons an action is illegal. Empty means legal.
 */
export function createLegalityCheck(snapshot) {
  const { capabilities, speed, attackRoutines } = snapshot.actingCreature;
  const { canStep, canStopOn } = createMovementRules(snapshot);
  const start = startingSquare(snapshot);

  /**
   * @param {Square} from
   * @param {Square} to
   */
  const areNeighbours = (from, to) =>
    neighbouringSquares(from).some((square) => squareKey(square) === squareKey(to));

  /** @param {Candidate} candidate */
  const findMovementProblems = ({ movement, route, provokedEnemyIds: claimedIds }) => {
    const problems = [];
    if (!route.length || squareKey(route[0]) !== squareKey(start)) {
      return ["The route does not start at the creature."];
    }
    if (movement === "none") return route.length > 1 ? ["The route moves without using any movement."] : [];
    if (route.length < 2) return ["The route goes nowhere."];

    for (let index = 1; index < route.length; index += 1) {
      if (!areNeighbours(route[index - 1], route[index]) || !canStep(route[index - 1], route[index])) {
        problems.push(`The way to square ${squareKey(route[index])} is blocked.`);
      }
    }
    const destination = route[route.length - 1];
    if (!canStopOn(destination)) problems.push(`Square ${squareKey(destination)} is occupied.`);

    const cost = routeCost(route);
    if (movement === "fiveFootStep") {
      if (!capabilities.canTakeFiveFootStep) problems.push("The creature cannot take a 5-foot step.");
      if (route.length !== 2) problems.push("A 5-foot step covers only one square.");
    } else {
      if (!capabilities.canMove) problems.push("The creature cannot move.");
      if (movement === "doubleMove" && !capabilities.canDoubleMove) {
        problems.push("The creature cannot move twice.");
      }
      if (cost > (movement === "doubleMove" ? speed * 2 : speed)) problems.push(`${cost} feet is too far.`);
      if (provokedEnemyIds(snapshot, route).join() !== [...claimedIds].sort().join()) {
        problems.push("The attacks of opportunity listed do not match the route.");
      }
    }
    return problems;
  };

  /** @param {Candidate} candidate */
  const findAttackProblems = ({ movement, route, attack }) => {
    if (!attack) return [];
    const problems = [];
    if (!capabilities.canAttack) problems.push("The creature cannot attack.");
    if (attack.type === "full") {
      if (!capabilities.canFullAttack) problems.push("The creature cannot make a full attack.");
      if (movement !== "none" && movement !== "fiveFootStep") {
        problems.push("A full attack allows only a 5-foot step.");
      }
    } else if (movement !== "none" && !(movement === "move" && capabilities.canMoveAndAttack)) {
      problems.push("The creature cannot attack after this movement.");
    }

    const target = snapshot.otherCreatures.find((creature) => creature.id === attack.targetId);
    if (!target || !isValidTarget(snapshot, target)) {
      problems.push("The target is not an enemy that can be attacked.");
    } else if (!attackRoutines.includes(attack.routine)) {
      problems.push("The creature does not have this attack.");
    } else if (!canAttackFrom(snapshot, route[route.length - 1] ?? start, target, attack.routine)) {
      problems.push("The target is out of reach.");
    }
    return problems;
  };

  return (candidate) => [...findMovementProblems(candidate), ...findAttackProblems(candidate)];
}
