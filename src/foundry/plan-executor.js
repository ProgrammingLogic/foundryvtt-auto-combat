/** Carries out a chosen plan, checking before every step that it is still the creature's turn. */
import { squareKey } from "../core/battlefield-snapshot.js";
import { makeAttack } from "../pathfinder1e/attack-adapter.js";
import { TurnStoppedError, translate } from "./module-support.js";
import { pointOfSquare, squareOfToken } from "./movement-planner.js";

const MOVEMENT_TIME_LIMIT = 30_000;
const MOVEMENT_CHECK_INTERVAL = 50;

/** Scene regions can split one move into several, so `move` may finish before the token has arrived. */
async function waitForArrival(tokenDocument) {
  const deadline = Date.now() + MOVEMENT_TIME_LIMIT;
  while (tokenDocument.movement?.state === "pending" && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, MOVEMENT_CHECK_INTERVAL));
  }
  await tokenDocument.object?.movementAnimationPromise;
}

async function walk(tokenDocument, route) {
  const waypoints = route.slice(1).map((square) => ({
    ...pointOfSquare(square),
    elevation: tokenDocument._source.elevation,
    snapped: true,
  }));
  // Walls still apply here, as a second check on the plan.
  await tokenDocument.move(waypoints);
  await waitForArrival(tokenDocument);

  const destination = route[route.length - 1];
  if (squareKey(squareOfToken(tokenDocument)) !== squareKey(destination)) {
    throw new TurnStoppedError(translate("stopped.movementInterrupted"));
  }
}

/**
 * @param {TokenDocument} tokenDocument
 * @param {import("../core/decision-engine.js").Candidate} plan
 * @param {() => void} requireSameTurn    Throws when the turn has moved on.
 */
export async function executePlan(tokenDocument, plan, requireSameTurn) {
  if (plan.route.length > 1) {
    requireSameTurn();
    await walk(tokenDocument, plan.route);
  }
  if (!plan.attack) return;

  const { type, targetId, routine } = plan.attack;
  for (const use of type === "full" ? routine.fullAttack : routine.singleAttack) {
    requireSameTurn();
    const target = canvas.tokens.get(targetId);
    if (!target) throw new TurnStoppedError(translate("stopped.targetGone"));
    await makeAttack(tokenDocument, target, use, type);
  }
}
