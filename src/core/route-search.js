/**
 * Route finding. Foundry's `findMovementPath` only follows straight lines, so this does the real search.
 *
 * One Dijkstra search outward from the creature answers both "which squares can I reach?" and "how far is each
 * enemy?". Costs are always whole multiples of 5 feet, so a list of routes per cost replaces a priority queue.
 */
import { SQUARE_SIZE, squareKey, stepKey } from "./battlefield-snapshot.js";
import { createMovementRules, startingSquare, threateningEnemyIds } from "./battlefield-queries.js";
import { isDiagonalStep, neighbouringSquares } from "./grid-geometry.js";

/**
 * @import { BattlefieldSnapshot, Square } from "./battlefield-snapshot.js"
 *
 * @typedef {object} Route
 * @property {Square[]} squares            Includes the starting square.
 * @property {number} cost                 Feet.
 * @property {string[]} provokedEnemyIds   Sorted.
 *
 * @typedef {object} SearchNode
 * @property {Square} square
 * @property {number} cost
 * @property {boolean} nextDiagonalIsDouble
 * @property {string[]} provoked
 * @property {SearchNode | null} previous
 */

/** Keeps the search fast in crowds. Beyond this, a square only gains routes that provoke fewer enemies. */
const MAXIMUM_ROUTES_PER_SQUARE = 8;

/**
 * Whether one way of reaching a square makes another pointless.
 *
 * @param {SearchNode} better
 * @param {SearchNode} worse
 * @returns {boolean}
 */
function dominates(better, worse) {
  // Owing a 10-foot diagonal can cost at most 5 feet more later on.
  const possibleExtra = better.nextDiagonalIsDouble && !worse.nextDiagonalIsDouble ? SQUARE_SIZE : 0;
  return (
    better.cost + possibleExtra <= worse.cost &&
    better.provoked.every((enemyId) => worse.provoked.includes(enemyId))
  );
}

/**
 * @param {object} options
 * @param {Square[]} options.origins
 * @param {number} options.maximumCost
 * @param {(from: Square, to: Square) => boolean} options.canStep
 * @param {(square: Square) => string[]} options.threatsOn    Enemies provoked by leaving a square.
 * @returns {Map<string, SearchNode[]>}
 */
function search({ origins, maximumCost, canStep, threatsOn }) {
  /** @type {Map<string, SearchNode[]>} */
  const settled = new Map();
  /** @type {SearchNode[][]} */
  const nodesByCost = [
    origins.map((square) => ({ square, cost: 0, nextDiagonalIsDouble: false, provoked: [], previous: null })),
  ];

  for (let costIndex = 0; costIndex < nodesByCost.length; costIndex += 1) {
    for (const node of nodesByCost[costIndex] ?? []) {
      const key = squareKey(node.square);
      const existing = settled.get(key) ?? [];
      if (existing.some((other) => dominates(other, node))) continue;
      if (
        existing.length >= MAXIMUM_ROUTES_PER_SQUARE &&
        existing.some((other) => other.provoked.length <= node.provoked.length)
      ) {
        continue;
      }
      existing.push(node);
      settled.set(key, existing);

      const threats = threatsOn(node.square);
      const provoked = threats.length ? [...new Set([...node.provoked, ...threats])].sort() : node.provoked;
      for (const square of neighbouringSquares(node.square)) {
        const isDiagonal = isDiagonalStep(node.square, square);
        const cost = node.cost + (isDiagonal && node.nextDiagonalIsDouble ? SQUARE_SIZE * 2 : SQUARE_SIZE);
        if (cost > maximumCost || !canStep(node.square, square)) continue;
        (nodesByCost[cost / SQUARE_SIZE] ??= []).push({
          square,
          cost,
          nextDiagonalIsDouble: isDiagonal ? !node.nextDiagonalIsDouble : node.nextDiagonalIsDouble,
          provoked,
          previous: node,
        });
      }
    }
  }
  return settled;
}

/**
 * Walks back from a search result to its start.
 *
 * @param {SearchNode} node
 * @returns {Square[]}
 */
function traceSquares(node) {
  /** @type {Square[]} */
  const squares = [];
  /** @type {SearchNode | null} */
  let current = node;
  while (current) {
    squares.unshift(current.square);
    current = current.previous;
  }
  return squares;
}

/**
 * Every square the acting creature can walk to and stop on, with the worthwhile routes to each: the shortest,
 * and any longer ones that provoke fewer enemies.
 *
 * @param {BattlefieldSnapshot} snapshot
 * @param {number} maximumCost    Feet.
 * @returns {{ square: Square, routes: Route[] }[]}
 */
export function findRoutes(snapshot, maximumCost) {
  const { canStep, canStopOn } = createMovementRules(snapshot);
  /** @type {Map<string, string[]>} */
  const threatCache = new Map();
  /** @param {Square} square */
  const threatsOn = (square) => {
    const key = squareKey(square);
    const cached = threatCache.get(key) ?? threateningEnemyIds(snapshot, square);
    threatCache.set(key, cached);
    return cached;
  };

  const settled = search({ origins: [startingSquare(snapshot)], maximumCost, canStep, threatsOn });
  return [...settled.values()]
    .filter((nodes) => nodes[0].cost > 0 && canStopOn(nodes[0].square))
    .map((nodes) => ({
      square: nodes[0].square,
      routes: nodes.map((node) => ({
        squares: traceSquares(node),
        cost: node.cost,
        provokedEnemyIds: node.provoked,
      })),
    }));
}

/**
 * Walking distance from the acting creature to every square it can reach and stop on, however far. Its own square
 * is included at 0.
 *
 * @param {BattlefieldSnapshot} snapshot
 * @returns {{ square: Square, cost: number }[]}
 */
export function measureWalkingDistances(snapshot) {
  const { canStep, canStopOn } = createMovementRules(snapshot);
  const settled = search({
    origins: [startingSquare(snapshot)],
    maximumCost: Infinity,
    canStep,
    threatsOn: () => [],
  });
  return [...settled.values()]
    .map((nodes) => ({ square: nodes[0].square, cost: nodes[0].cost }))
    .filter(({ square, cost }) => cost === 0 || canStopOn(square));
}

/**
 * Walking distance from every square to the nearest of the given goals.
 *
 * @param {BattlefieldSnapshot} snapshot
 * @param {Square[]} goals
 * @returns {Map<string, number>} Feet by square key. Squares with no route are missing.
 */
export function measureDistancesTo(snapshot, goals) {
  const { canPassThrough } = createMovementRules(snapshot);
  const start = squareKey(startingSquare(snapshot));
  const settled = search({
    origins: goals,
    maximumCost: Infinity,
    // Searching backwards from the goals, so each step is checked in the direction it would be walked.
    canStep: (closer, farther) =>
      snapshot.squares.has(squareKey(farther)) &&
      !snapshot.blockedSteps.has(stepKey(farther, closer)) &&
      (squareKey(farther) === start || canPassThrough(farther)),
    threatsOn: () => [],
  });
  return new Map([...settled].map(([key, nodes]) => [key, nodes[0].cost]));
}
