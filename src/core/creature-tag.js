/**
 * What a tag means, separate from where Foundry stores it.
 *
 * @typedef {"enemy" | "summoned"} Role
 *
 * @typedef {object} CreatureTag
 * @property {Role} role
 * @property {string} strategy    A strategy id.
 * @property {string} [attack]    Which attack to use (see the constants below). Automatic when missing.
 *
 * @typedef {{ role: "none" }} DisabledTag    On a token: no automation, even if its actor is tagged.
 */

export const AUTOMATIC_ATTACK = "automatic";
export const ALL_NATURAL_ATTACKS = "all-natural-attacks";
export const DEFAULT_STRATEGY = "attack-closest-enemy";

/**
 * The tag that applies to a token. A token's own tag overrides its actor's.
 *
 * @param {unknown} tokenTag    Raw stored value.
 * @param {unknown} actorTag    Raw stored value.
 * @returns {CreatureTag | null} Null means no automation.
 */
export function resolveTag(tokenTag, actorTag) {
  const tag = /** @type {Partial<CreatureTag> | null} */ (tokenTag ?? actorTag ?? null);
  if (!tag || (tag.role !== "enemy" && tag.role !== "summoned")) return null;
  return {
    role: tag.role,
    strategy: tag.strategy || DEFAULT_STRATEGY,
    attack: tag.attack || AUTOMATIC_ATTACK,
  };
}
