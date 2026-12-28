import { squareKey } from "../battlefield-snapshot.js";
import { canAttackFrom, listTargets, startingSquare, straightLineDistance } from "../battlefield-queries.js";
import { attackOfOpportunity } from "../considerations/attack-of-opportunity.js";
import { findRoutes, measureDistancesTo, measureWalkingDistances } from "../route-search.js";
import { ATTACK_CLOSEST_ENEMY_WEIGHTS } from "../weights.js";

/**
 * @import { AttackRoutine, BattlefieldSnapshot, OtherCreature, Square } from "../battlefield-snapshot.js"
 * @import { Candidate, Strategy } from "../decision-engine.js"
 */

/**
 * Finds the enemy that takes the least walking to attack. If none can be reached, uses straight-line distance.
 *
 * @param {BattlefieldSnapshot} snapshot
 * @param {AttackRoutine} routine
 * @returns {{ target: OtherCreature, attackSquares: Square[] } | null} `attackSquares` is empty if unreachable.
 */
export function findClosestEnemy(snapshot, routine) {
  const start = startingSquare(snapshot);
  const walkingDistances = measureWalkingDistances(snapshot);
  const options = listTargets(snapshot).map((target) => {
    const attackPositions = walkingDistances.filter(({ square }) =>
      canAttackFrom(snapshot, square, target, routine),
    );
    return {
      target,
      attackSquares: attackPositions.map(({ square }) => square),
      walkingDistance: attackPositions.reduce((least, { cost }) => Math.min(least, cost), Infinity),
      straightDistance: straightLineDistance(snapshot, start, target),
    };
  });
  options.sort((first, second) => {
    if (first.walkingDistance !== second.walkingDistance) {
      return first.walkingDistance < second.walkingDistance ? -1 : 1;
    }
    if (first.straightDistance !== second.straightDistance) {
      return first.straightDistance - second.straightDistance;
    }
    return first.target.id < second.target.id ? -1 : 1;
  });
  return options[0] ?? null;
}

/**
 * @param {BattlefieldSnapshot} snapshot
 * @returns {Candidate[]}
 */
function proposeCandidates(snapshot) {
  const start = startingSquare(snapshot);
  const { speed, capabilities, attackRoutines } = snapshot.actingCreature;
  const routine = attackRoutines.find(({ kind }) => kind === "melee");
  const closest = routine ? findClosestEnemy(snapshot, routine) : null;
  /** @type {Candidate[]} */
  const candidates = [
    {
      kind: "doNothing",
      movement: "none",
      route: [start],
      provokedEnemyIds: [],
      targetId: closest?.target.id ?? null,
      attack: null,
    },
  ];
  if (!routine || !closest) return candidates;

  const { target, attackSquares } = closest;
  const targetId = target.id;
  /** @param {"full" | "single"} type */
  const attackOf = (type) => ({ type, targetId, routine });
  const attackSquareKeys = new Set(attackSquares.map(squareKey));

  if (attackSquareKeys.has(squareKey(start))) {
    const inPlace = {
      movement: /** @type {const} */ ("none"),
      route: [start],
      provokedEnemyIds: [],
      targetId,
    };
    candidates.push(
      capabilities.canFullAttack
        ? { ...inPlace, kind: "fullAttackInPlace", attack: attackOf("full") }
        : { ...inPlace, kind: "singleAttackInPlace", attack: attackOf("single") },
    );
  }
  if (!capabilities.canMove) return candidates;

  // With nothing to attack this turn, both of the turn's actions go on movement.
  const longestMove = capabilities.canDoubleMove ? speed * 2 : speed;
  const distances = attackSquares.length ? measureDistancesTo(snapshot, attackSquares) : null;
  /** @param {Square} square */
  const remainingDistance = (square) =>
    distances
      ? (distances.get(squareKey(square)) ?? Infinity)
      : straightLineDistance(snapshot, square, target);
  const currentDistance = remainingDistance(start);

  for (const { square, routes } of findRoutes(snapshot, longestMove)) {
    const canAttackHere = attackSquareKeys.has(squareKey(square));
    const distanceLeft = remainingDistance(square);
    if (canAttackHere && routes[0].cost === 5 && capabilities.canTakeFiveFootStep) {
      candidates.push({
        kind: "fiveFootStepThenFullAttack",
        movement: "fiveFootStep",
        route: [start, square],
        provokedEnemyIds: [],
        targetId,
        attack: attackOf("full"),
      });
    }
    for (const route of routes) {
      const shared = { route: route.squares, provokedEnemyIds: route.provokedEnemyIds, targetId };
      if (canAttackHere && route.cost <= speed && capabilities.canMoveAndAttack) {
        candidates.push({
          ...shared,
          kind: "moveThenSingleAttack",
          movement: "move",
          attack: attackOf("single"),
        });
      }
      if (distanceLeft < currentDistance) {
        candidates.push({
          ...shared,
          kind: "moveCloser",
          movement: route.cost <= speed ? "move" : "doubleMove",
          attack: null,
          tieBreakers: [distanceLeft],
        });
      }
    }
  }
  return candidates;
}

/** @type {Strategy} */
export const attackClosestEnemy = {
  id: "attack-closest-enemy",
  name: "Attack closest enemy",
  baseWeights: ATTACK_CLOSEST_ENEMY_WEIGHTS,
  proposeCandidates,
  considerations: [attackOfOpportunity],
};
