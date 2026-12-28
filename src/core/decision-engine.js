/**
 * Chooses an action: gathers candidates from a strategy, removes illegal ones, scores the rest and explains the
 * result. It knows nothing about any particular strategy.
 */
import { createLegalityCheck } from "./legality.js";
import { routeCost } from "./grid-geometry.js";

/**
 * @import { AttackRoutine, BattlefieldSnapshot, Square } from "./battlefield-snapshot.js"
 *
 * @typedef {object} Candidate    One complete way to spend the turn.
 * @property {string} kind                 Which of the strategy's base weights applies.
 * @property {"none" | "fiveFootStep" | "move" | "doubleMove"} movement
 * @property {Square[]} route              Starts at the creature's square. Just that square for no movement.
 * @property {string[]} provokedEnemyIds   Enemies whose attacks of opportunity the movement provokes.
 * @property {string | null} targetId      The enemy this is about, even if it is not attacked this turn.
 * @property {{ type: "full" | "single", targetId: string, routine: AttackRoutine } | null} attack
 * @property {number[]} [tieBreakers]      Lower is better, compared in order when scores are equal.
 *
 * @typedef {{ value: number, subjectId?: string }} ConsiderationEntry
 *   `value` is from 0 to 1. `subjectId` names the creature the entry is about.
 *
 * @typedef {object} Consideration
 * @property {string} id
 * @property {number} weight    Its size, and whether it is a bonus or a penalty.
 * @property {(candidate: Candidate, snapshot: BattlefieldSnapshot) => ConsiderationEntry[]} evaluate
 *
 * @typedef {object} Strategy
 * @property {string} id
 * @property {string} name
 * @property {Readonly<Record<string, number>>} baseWeights    By candidate kind.
 * @property {(snapshot: BattlefieldSnapshot) => Candidate[]} proposeCandidates
 * @property {Consideration[]} considerations
 *
 * @typedef {{ considerationId: string, weight: number, value: number, points: number, subjectId?: string }} ScorePart
 *
 * @typedef {object} ScoredCandidate
 * @property {Candidate} candidate
 * @property {number} score
 * @property {{ baseWeight: number, parts: ScorePart[] }} breakdown
 *
 * @typedef {object} Decision
 * @property {ScoredCandidate | null} chosen
 * @property {ScoredCandidate[]} ranked    Best first.
 * @property {{ candidate: Candidate, reasons: string[] }[]} rejected
 */

/**
 * @param {Candidate} candidate
 * @param {Strategy} strategy
 * @param {BattlefieldSnapshot} snapshot
 * @returns {ScoredCandidate}
 */
function scoreCandidate(candidate, strategy, snapshot) {
  const baseWeight = strategy.baseWeights[candidate.kind];
  if (typeof baseWeight !== "number") {
    throw new Error(`Strategy "${strategy.id}" has no base weight for "${candidate.kind}".`);
  }
  const parts = strategy.considerations.flatMap(({ id, weight, evaluate }) =>
    evaluate(candidate, snapshot).map(({ value, subjectId }) => {
      if (!(value >= 0 && value <= 1)) {
        throw new Error(`Consideration "${id}" returned ${value}, which is not between 0 and 1.`);
      }
      return { considerationId: id, weight, value, points: weight * value, subjectId };
    }),
  );
  const score = parts.reduce((total, part) => total + part.points, baseWeight);
  return { candidate, score, breakdown: { baseWeight, parts } };
}

/**
 * Best first. The order never depends on the order candidates were proposed in.
 *
 * @param {ScoredCandidate} first
 * @param {ScoredCandidate} second
 * @returns {number}
 */
function compareScoredCandidates(first, second) {
  if (first.score !== second.score) return second.score - first.score;

  /** @param {Candidate} candidate */
  const tieBreakersOf = (candidate) => {
    const destination = candidate.route[candidate.route.length - 1];
    return [
      ...(candidate.tieBreakers ?? []),
      routeCost(candidate.route),
      destination.row,
      destination.column,
    ];
  };
  const firstValues = tieBreakersOf(first.candidate);
  const secondValues = tieBreakersOf(second.candidate);
  for (let index = 0; index < Math.min(firstValues.length, secondValues.length); index += 1) {
    if (firstValues[index] !== secondValues[index]) return firstValues[index] - secondValues[index];
  }

  /** @param {Candidate} candidate */
  const textOf = (candidate) => JSON.stringify([candidate.kind, candidate.targetId, candidate.route]);
  const firstText = textOf(first.candidate);
  const secondText = textOf(second.candidate);
  if (firstText === secondText) return 0;
  return firstText < secondText ? -1 : 1;
}

/**
 * @param {BattlefieldSnapshot} snapshot
 * @param {Strategy} strategy
 * @returns {Decision}
 */
export function decide(snapshot, strategy) {
  const findProblems = createLegalityCheck(snapshot);
  /** @type {Candidate[]} */
  const legal = [];
  /** @type {Decision["rejected"]} */
  const rejected = [];
  for (const candidate of strategy.proposeCandidates(snapshot)) {
    const reasons = findProblems(candidate);
    if (reasons.length) rejected.push({ candidate, reasons });
    else legal.push(candidate);
  }

  const ranked = legal
    .map((candidate) => scoreCandidate(candidate, strategy, snapshot))
    .sort(compareScoredCandidates);
  return { chosen: ranked[0] ?? null, ranked, rejected };
}
