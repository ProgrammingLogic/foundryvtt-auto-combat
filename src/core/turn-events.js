/**
 * Decides which changes of turn count as a creature's turn starting.
 *
 * @import { CreatureTag } from "./creature-tag.js"
 *
 * @typedef {{ round: number | null, turn: number | null, combatantId: string | null }} TurnState
 */

export const ENEMY_TURN_START = "enemyTurnStart";
export const SUMMONED_CREATURE_TURN_START = "summonedCreatureTurnStart";

/**
 * @param {CreatureTag} tag
 * @returns {string} The event to raise.
 */
export function turnEventFor(tag) {
  return tag.role === "summoned" ? SUMMONED_CREATURE_TURN_START : ENEMY_TURN_START;
}

/** Remembers which turns have started, so each is handled once and rewinding does nothing. */
export class TurnTracker {
  /** @type {Set<string>} */
  #startedTurns = new Set();

  /**
   * @param {string} combatId
   * @param {TurnState} prior
   * @param {TurnState} current
   * @returns {boolean} Whether this is a new turn.
   */
  recordTurn(combatId, prior, current) {
    if (!current.combatantId || !current.round) return false;
    const priorRound = prior.round ?? 0;
    const movedBackwards =
      current.round < priorRound || (current.round === priorRound && (current.turn ?? 0) < (prior.turn ?? 0));
    if (movedBackwards) return false;

    const key = `${combatId}|${current.round}|${current.combatantId}`;
    if (this.#startedTurns.has(key)) return false;
    this.#startedTurns.add(key);
    return true;
  }
}
