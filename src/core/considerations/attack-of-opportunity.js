import { ATTACK_OF_OPPORTUNITY_WEIGHT } from "../weights.js";

/**
 * A penalty for each enemy whose attack of opportunity an action provokes.
 *
 * @type {import("../decision-engine.js").Consideration}
 */
export const attackOfOpportunity = {
  id: "attack-of-opportunity",
  weight: ATTACK_OF_OPPORTUNITY_WEIGHT,
  evaluate: (candidate) => candidate.provokedEnemyIds.map((subjectId) => ({ value: 1, subjectId })),
};
