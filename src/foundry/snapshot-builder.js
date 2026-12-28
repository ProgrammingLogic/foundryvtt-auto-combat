/** Turns the current scene into the plain snapshot the core decides from. */
import { SQUARE_SIZE } from "../core/battlefield-snapshot.js";
import { chooseMeleeRoutine } from "../pathfinder1e/attack-adapter.js";
import { isCreature, isDown, readMovementAndActions } from "../pathfinder1e/creature-reader.js";
import { readThreatRanges } from "../pathfinder1e/threatened-squares.js";
import { TurnStoppedError, translate } from "./module-support.js";
import { explore, squareOfToken } from "./movement-planner.js";

function sideOf(tokenDocument) {
  const { FRIENDLY, NEUTRAL, HOSTILE } = CONST.TOKEN_DISPOSITIONS;
  switch (tokenDocument.disposition) {
    case FRIENDLY:
      return "friendly";
    case HOSTILE:
      return "hostile";
    case NEUTRAL:
      return "neutral";
    default:
      return "secret";
  }
}

function describeCreature(tokenDocument) {
  const { width, height, elevation } = tokenDocument._source;
  return {
    id: tokenDocument.id,
    name: tokenDocument.name,
    side: sideOf(tokenDocument),
    // One square is 5 feet whether the scene counts in feet or metres.
    position: {
      ...squareOfToken(tokenDocument),
      elevation: (elevation / canvas.grid.distance) * SQUARE_SIZE,
    },
    space: { columns: Math.max(1, Math.ceil(width)), rows: Math.max(1, Math.ceil(height)) },
  };
}

function requireSupportedScene(tokenDocument) {
  if (!canvas.ready || tokenDocument.parent !== canvas.scene || !tokenDocument.object) {
    throw new TurnStoppedError(translate("stopped.sceneNotViewed"));
  }
  const squareInFeet = pf1.utils.convertDistanceBack(canvas.grid.distance)[0];
  if (!canvas.grid.isSquare || Math.abs(squareInFeet - SQUARE_SIZE) > 0.01) {
    throw new TurnStoppedError(translate("stopped.unsupportedGrid"));
  }
}

/**
 * @param {Combat} combat
 * @param {TokenDocument} tokenDocument    The creature whose turn it is.
 * @param {import("../core/creature-tag.js").CreatureTag} tag
 * @returns {import("../core/battlefield-snapshot.js").BattlefieldSnapshot}
 */
export function buildSnapshot(combat, tokenDocument, tag) {
  requireSupportedScene(tokenDocument);

  const actingCreature = {
    ...describeCreature(tokenDocument),
    ...readMovementAndActions(tokenDocument.actor, tokenDocument.movementAction),
    attackRoutines: [chooseMeleeRoutine(tokenDocument.actor, tag.attack)],
  };

  const combatantByTokenId = new Map(combat.combatants.map((combatant) => [combatant.tokenId, combatant]));
  const others = canvas.scene.tokens.filter((other) => {
    if (other.id === tokenDocument.id || !isCreature(other.actor)) return false;
    // Tokens hidden by the GM are ignored completely, so the plan cannot give them away.
    return !other.hidden && !combatantByTokenId.get(other.id)?.isDefeated && !isDown(other.actor);
  });
  const otherCreatures = others.map((other) => {
    const isInCombat = combatantByTokenId.has(other.id);
    return {
      ...describeCreature(other),
      isTargetable: isInCombat,
      threatRanges: isInCombat ? readThreatRanges(other.actor) : [],
    };
  });
  const elevations = new Map(others.map((other) => [other.id, other._source.elevation]));

  return {
    actingCreature,
    otherCreatures,
    ...explore(
      tokenDocument.object,
      actingCreature,
      otherCreatures,
      tokenDocument._source.elevation,
      elevations,
    ),
    reachCornerRule: !game.settings.get("pf1", "alternativeReachCornerRule"),
  };
}
