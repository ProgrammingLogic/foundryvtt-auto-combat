/** Which squares a creature threatens. The result only predicts attacks of opportunity; the GM resolves them. */
import { listMeleeAttacks } from "./attack-adapter.js";
import { canMakeOpportunityAttacks } from "./creature-reader.js";

/**
 * @returns {{ minimum: number, maximum: number }[]} One per different reach. Empty if it threatens nothing.
 */
export function readThreatRanges(actor) {
  if (!canMakeOpportunityAttacks(actor)) return [];
  const ranges = new Map();
  for (const { range } of listMeleeAttacks(actor)) {
    if (range.maximum > 0) ranges.set(`${range.minimum}-${range.maximum}`, range);
  }
  return [...ranges.values()];
}
