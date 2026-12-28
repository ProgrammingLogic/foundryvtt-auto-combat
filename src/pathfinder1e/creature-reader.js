/** Reads what a Pathfinder 1e creature can do from its conditions and speeds. */
const CANNOT_ACT = [
  "dead",
  "dying",
  "unconscious",
  "sleep",
  "paralyzed",
  "petrified",
  "stunned",
  "dazed",
  "cowering",
  "helpless",
];
/** The rules decide these creatures' turns, or they need choices this module does not make. */
const NOT_IN_CONTROL = ["confused", "frightened", "panicked", "pinned"];
const DOWN = ["dead", "dying", "unconscious"];
const ONE_ACTION_ONLY = ["staggered", "disabled"];
const HALF_SPEED = ["blind", "entangled", "exhausted"];
const CANNOT_WALK = ["prone", "grappled"];

const SPEED_BY_MOVEMENT_ACTION = {
  walk: "land",
  fly: "fly",
  swim: "swim",
  climb: "climb",
  burrow: "burrow",
};

const hasAny = (actor, conditions) => conditions.some((condition) => actor.statuses.has(condition));

/** Whether the module understands this kind of actor. Loot, traps, haunts and vehicles are not creatures. */
export function isCreature(actor) {
  return actor?.type === "character" || actor?.type === "npc";
}

/** Whether a creature is out of the fight. Such creatures are not attacked. */
export function isDown(actor) {
  return hasAny(actor, DOWN) || (actor.system.attributes?.hp?.value ?? 0) < 0;
}

/** Whether the module should play this creature's turn. */
export function canTakeTurn(actor) {
  return !isDown(actor) && !hasAny(actor, CANNOT_ACT) && !hasAny(actor, NOT_IN_CONTROL);
}

/**
 * Approximate: ignores attacks of opportunity already used this round, and feats such as Combat Reflexes.
 */
export function canMakeOpportunityAttacks(actor) {
  return !isDown(actor) && !hasAny(actor, [...CANNOT_ACT, "flatFooted", "nauseated", "panicked"]);
}

/**
 * @param {string | null} movementAction    The token's Foundry movement action, such as "walk" or "fly".
 * @returns {{ speed: number, capabilities: import("../core/battlefield-snapshot.js").Capabilities }}
 */
export function readMovementAndActions(actor, movementAction) {
  const speeds = actor.system.attributes?.speed ?? {};
  const fullSpeed = speeds[SPEED_BY_MOVEMENT_ACTION[movementAction]]?.total || speeds.land?.total || 0;
  const speed = hasAny(actor, HALF_SPEED) ? Math.floor(fullSpeed / 10) * 5 : fullSpeed;

  const canMove = speed >= 5 && !hasAny(actor, CANNOT_WALK);
  const canAttack = !actor.statuses.has("nauseated");
  const hasFullTurn = canAttack && !hasAny(actor, ONE_ACTION_ONLY);
  return {
    speed,
    capabilities: {
      canAttack,
      canFullAttack: hasFullTurn,
      canMove,
      canMoveAndAttack: canMove && hasFullTurn,
      canDoubleMove: canMove && hasFullTurn,
      // Creatures with a speed of 5 feet or less cannot take a 5-foot step.
      canTakeFiveFootStep: canMove && hasFullTurn && speed > 5,
    },
  };
}
