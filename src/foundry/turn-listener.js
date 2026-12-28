/** Watches combat and raises one event when a tagged creature's turn starts. */
import { TurnTracker, turnEventFor } from "../core/turn-events.js";
import { canTakeTurn, isCreature } from "../pathfinder1e/creature-reader.js";
import { readTag } from "./creature-tags.js";
import { MODULE_ID, debugLog } from "./module-support.js";
import { getSetting } from "./settings.js";

/** The full hook name of a turn event. */
export const hookNameOf = (eventName) => `${MODULE_ID}.${eventName}`;

/**
 * @typedef {object} TurnContext
 * @property {Combat} combat
 * @property {TokenDocument} tokenDocument
 * @property {import("../core/creature-tag.js").CreatureTag} tag
 * @property {() => boolean} isSameTurn    Whether it is still this creature's turn and play may continue.
 */

export function registerTurnListener() {
  const tracker = new TurnTracker();

  Hooks.on("combatTurnChange", (combat, prior, current) => {
    // Every client keeps track, so another GM can take over without repeating turns.
    const isNewTurn = tracker.recordTurn(combat.id, prior, current);
    if (!game.users.activeGM?.isSelf || !isNewTurn || !getSetting("automationEnabled")) return;

    const { round, combatantId } = current;
    const combatant = combat.combatants.get(combatantId);
    const tokenDocument = combatant?.token;
    if (!tokenDocument || !isCreature(tokenDocument.actor)) return;
    const tag = readTag(tokenDocument);
    if (!tag) return;

    const isSameTurn = () =>
      !game.paused &&
      Boolean(game.users.activeGM?.isSelf) &&
      game.combats.get(combat.id) === combat &&
      combat.started &&
      combat.round === round &&
      combat.combatant?.id === combatantId &&
      Boolean(combat.combatant.token) &&
      !combat.combatant.isDefeated &&
      canTakeTurn(tokenDocument.actor);
    if (!isSameTurn()) {
      debugLog(`Skipping ${tokenDocument.name}: paused, defeated, unable to act, or no longer its turn.`);
      return;
    }

    const eventName = turnEventFor(tag);
    debugLog(`${eventName}: ${tokenDocument.name}, round ${round}`);
    Hooks.callAll(hookNameOf(eventName), { combat, tokenDocument, tag, isSameTurn });
  });
}
