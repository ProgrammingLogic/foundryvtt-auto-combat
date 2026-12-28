/** Plays one creature's turn: snapshot, decision, GM approval, execution. Both turn events use it. */
import { decide } from "../core/decision-engine.js";
import { getStrategy } from "../core/strategy-registry.js";
import { describePlan, requestApproval } from "./approval-dialog.js";
import { MODULE_ID, TurnStoppedError, debugLog, translate } from "./module-support.js";
import { executePlan } from "./plan-executor.js";
import { getSetting } from "./settings.js";
import { buildSnapshot } from "./snapshot-builder.js";

const HOOKS_THAT_CAN_END_A_TURN = ["combatTurnChange", "deleteCombat", "pauseGame", "updateCombatant"];

function planTurn({ combat, tokenDocument, tag }) {
  const strategy = getStrategy(tag.strategy);
  if (!strategy) {
    throw new TurnStoppedError(translate("stopped.unknownStrategy", { strategy: tag.strategy }));
  }
  const snapshot = buildSnapshot(combat, tokenDocument, tag);
  const decision = decide(snapshot, strategy);
  if (!decision.chosen) throw new Error(`Strategy "${strategy.id}" proposed nothing legal.`);
  return { snapshot, decision, chosen: decision.chosen };
}

/** Asks the GM, closing the window by itself if the turn ends first. */
async function askForApproval(turn, plan, battlefieldChanged) {
  let closeWindow = null;
  const closeIfTurnEnded = () => {
    if (!turn.isSameTurn()) closeWindow?.();
  };
  const hookIds = HOOKS_THAT_CAN_END_A_TURN.map((name) => [name, Hooks.on(name, closeIfTurnEnded)]);
  try {
    return await requestApproval(turn.tokenDocument.name, describePlan(plan.snapshot, plan.chosen), {
      battlefieldChanged,
      onOpen: (close) => {
        closeWindow = close;
        closeIfTurnEnded();
      },
    });
  } finally {
    for (const [name, hookId] of hookIds) Hooks.off(name, hookId);
  }
}

/**
 * Plans, and asks the GM if required. If anything moved while the GM was deciding, plans and asks again.
 *
 * @returns {Promise<object | null>} The approved plan, or null if skipped or the turn ended.
 */
async function choosePlan(turn) {
  let plan = planTurn(turn);
  logDecision(turn, plan);
  if (!getSetting("requireApproval")) return plan;

  let battlefieldChanged = false;
  for (;;) {
    const isApproved = await askForApproval(turn, plan, battlefieldChanged);
    if (!isApproved || !turn.isSameTurn()) return null;
    const latestPlan = planTurn(turn);
    if (JSON.stringify(latestPlan.chosen) === JSON.stringify(plan.chosen)) return latestPlan;
    plan = latestPlan;
    battlefieldChanged = true;
    logDecision(turn, plan);
  }
}

function logDecision({ tokenDocument }, { snapshot, decision }) {
  if (!getSetting("debugLogging")) return;
  const bestPlans = decision.ranked.slice(0, 10).map((scored) => describePlan(snapshot, scored));
  debugLog(`Best plans for ${tokenDocument.name}:`, bestPlans, "Rejected:", decision.rejected);
}

/** @param {import("./turn-listener.js").TurnContext} turn */
export async function playTurn(turn) {
  const { combat, tokenDocument, isSameTurn } = turn;
  const requireSameTurn = () => {
    if (!isSameTurn()) throw new TurnStoppedError(translate("stopped.turnEnded"));
  };
  try {
    const plan = await choosePlan(turn);
    if (!plan) return;
    if (plan.chosen.candidate.kind === "doNothing") {
      ui.notifications.info(translate("nothingToDo", { creature: tokenDocument.name }));
    }
    await executePlan(tokenDocument, plan.chosen.candidate, requireSameTurn);
    if (getSetting("endTurnAutomatically") && isSameTurn()) await combat.nextTurn();
  } catch (error) {
    // Whatever went wrong, the turn is left to the GM and combat carries on.
    const reason = error instanceof TurnStoppedError ? error.message : translate("stopped.unexpected");
    if (!(error instanceof TurnStoppedError)) console.error(`${MODULE_ID} |`, error);
    ui.notifications.warn(translate("stopped.message", { creature: tokenDocument.name, reason }));
  }
}
