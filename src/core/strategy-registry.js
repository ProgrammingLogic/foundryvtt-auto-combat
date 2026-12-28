import { attackClosestEnemy } from "./strategies/attack-closest-enemy.js";

/**
 * @import { Strategy } from "./decision-engine.js"
 */

/** @type {Map<string, Strategy>} */
const strategies = new Map();

/** @param {Strategy} strategy */
export function registerStrategy(strategy) {
  if (strategies.has(strategy.id)) throw new Error(`Strategy "${strategy.id}" is already registered.`);
  strategies.set(strategy.id, strategy);
}

/**
 * @param {string} strategyId
 * @returns {Strategy | null}
 */
export function getStrategy(strategyId) {
  return strategies.get(strategyId) ?? null;
}

/** @returns {Strategy[]} */
export function listStrategies() {
  return [...strategies.values()];
}

registerStrategy(attackClosestEnemy);
