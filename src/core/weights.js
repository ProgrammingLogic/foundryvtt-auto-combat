/** Every number that decides what a creature prefers. Expect to tune these. */

/** Base weights for the "attack closest enemy" strategy. */
export const ATTACK_CLOSEST_ENEMY_WEIGHTS = Object.freeze({
  fullAttackInPlace: 100,
  fiveFootStepThenFullAttack: 95,
  moveThenSingleAttack: 70,
  // For creatures limited to one action, such as staggered ones, that cannot make a full attack.
  singleAttackInPlace: 70,
  moveCloser: 30,
  doNothing: 0,
});

/** Added once for each enemy whose attack of opportunity an action provokes. */
export const ATTACK_OF_OPPORTUNITY_WEIGHT = -25;
