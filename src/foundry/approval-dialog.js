/** Shows the GM what a creature wants to do, and why, and waits for an answer. */
import { translate } from "./module-support.js";

/** Builds elements from text, never HTML, so creature names cannot inject anything. */
function createElement(tagName, text, children = []) {
  const element = document.createElement(tagName);
  if (text) element.textContent = text;
  element.append(...children);
  return element;
}

const formatPoints = (points) => (points > 0 ? `+${points}` : `${points}`);

/**
 * @param {import("../core/battlefield-snapshot.js").BattlefieldSnapshot} snapshot
 * @param {import("../core/decision-engine.js").ScoredCandidate} scored
 * @returns {{ summary: string, movement: string | null, provokes: string | null, scoreLines: string[] }}
 */
export function describePlan(snapshot, { candidate, score, breakdown }) {
  const nameOf = (creatureId) =>
    snapshot.otherCreatures.find(({ id }) => id === creatureId)?.name ?? translate("plan.nobody");
  return {
    summary: translate(`plan.${candidate.kind}`, {
      target: nameOf(candidate.targetId),
      attack: candidate.attack?.routine.name ?? "",
    }),
    movement:
      candidate.route.length > 1
        ? translate(`plan.movement.${candidate.movement}`, { squares: candidate.route.length - 1 })
        : null,
    provokes: candidate.provokedEnemyIds.length
      ? translate("plan.provokes", { enemies: candidate.provokedEnemyIds.map(nameOf).join(", ") })
      : null,
    scoreLines: [
      `${translate("plan.baseWeight")}: ${breakdown.baseWeight}`,
      ...breakdown.parts.map(
        ({ considerationId, points, subjectId }) =>
          `${translate(`considerations.${considerationId}`)}${subjectId ? ` (${nameOf(subjectId)})` : ""}: ${formatPoints(points)}`,
      ),
      `${translate("plan.total")}: ${score}`,
    ],
  };
}

/**
 * @param {string} creatureName
 * @param {ReturnType<typeof describePlan>} description
 * @param {{ battlefieldChanged: boolean, onOpen: (close: () => void) => void }} options
 *   `onOpen` receives a function that closes the window, for when the turn moves on.
 * @returns {Promise<boolean>} Whether the GM approved.
 */
export async function requestApproval(creatureName, description, { battlefieldChanged, onOpen }) {
  const content = createElement("div");
  if (battlefieldChanged) content.append(createElement("p", translate("approval.battlefieldChanged")));
  content.append(createElement("p", description.summary));
  if (description.movement) content.append(createElement("p", description.movement));
  if (description.provokes) {
    content.append(createElement("p", "", [createElement("strong", description.provokes)]));
  }
  content.append(
    createElement("details", "", [
      createElement("summary", translate("approval.score")),
      createElement(
        "ul",
        "",
        description.scoreLines.map((line) => createElement("li", line)),
      ),
    ]),
  );

  const answer = await foundry.applications.api.DialogV2.wait({
    window: { title: translate("approval.title", { creature: creatureName }) },
    content,
    buttons: [
      { action: "approve", label: translate("approval.doIt"), icon: "fa-solid fa-check", default: true },
      { action: "skip", label: translate("approval.skip"), icon: "fa-solid fa-forward" },
    ],
    render: (_event, dialog) => onOpen(() => dialog.close()),
    rejectClose: false,
  });
  return answer === "approve";
}
