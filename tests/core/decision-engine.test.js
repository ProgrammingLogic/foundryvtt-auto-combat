import { describe, expect, it } from "vitest";
import { decide } from "../../src/core/decision-engine.js";
import { buildSnapshot } from "./battlefield-builder.js";

const strategyProposing = (snapshot, ...illegalActions) => {
  const start = { column: 0, row: 0 };
  const base = { movement: "none", route: [start], provokedEnemyIds: [], targetId: null, attack: null };
  return {
    id: "reckless",
    name: "Reckless",
    baseWeights: { illegal: 1_000_000, safe: 0 },
    proposeCandidates: () => [
      ...illegalActions.map((action) => ({ ...base, kind: "illegal", ...action })),
      { ...base, kind: "safe" },
    ],
    considerations: [],
  };
};

const routeTo = (lastColumn) =>
  Array.from({ length: lastColumn + 1 }, (_unused, column) => ({ column, row: 0 }));

describe("illegal actions are never chosen, whatever their weight", () => {
  const snapshot = buildSnapshot(["@......A.F"], {
    creatures: { A: { threatRanges: [] }, F: { side: "hostile" } },
  });
  const routine = snapshot.actingCreature.attackRoutines[0];

  it.each([
    ["attacking out of reach", { attack: { type: "full", targetId: "A", routine } }],
    ["attacking an ally", { attack: { type: "full", targetId: "F", routine } }],
    [
      "full attack after a move",
      {
        movement: "move",
        route: routeTo(6),
        attack: { type: "full", targetId: "A", routine },
      },
    ],
    [
      "attacking after a double move",
      {
        movement: "doubleMove",
        route: routeTo(6),
        attack: { type: "single", targetId: "A", routine },
      },
    ],
    ["stopping on another creature", { movement: "doubleMove", route: routeTo(7) }],
    ["walking through an enemy", { movement: "doubleMove", route: routeTo(8) }],
    [
      "teleporting",
      {
        movement: "move",
        route: [
          { column: 0, row: 0 },
          { column: 5, row: 0 },
        ],
      },
    ],
    [
      "leaving the map",
      {
        movement: "move",
        route: [
          { column: 0, row: 0 },
          { column: 0, row: 1 },
        ],
      },
    ],
  ])("%s", (_name, action) => {
    const decision = decide(snapshot, strategyProposing(snapshot, action));
    expect(decision.chosen.candidate.kind).toBe("safe");
    expect(decision.rejected).toHaveLength(1);
    expect(decision.rejected[0].reasons.length).toBeGreaterThan(0);
  });

  it("moving farther than the creature's speed", () => {
    const slow = buildSnapshot(["@......."], { actingCreature: { speed: 20 } });
    const decision = decide(slow, strategyProposing(slow, { movement: "move", route: routeTo(5) }));
    expect(decision.chosen.candidate.kind).toBe("safe");
  });

  it("hiding an attack of opportunity", () => {
    const threatened = buildSnapshot(["@...", "A..."]);
    const decision = decide(
      threatened,
      strategyProposing(threatened, { movement: "move", route: routeTo(2) }),
    );
    expect(decision.chosen.candidate.kind).toBe("safe");
  });
});

it("rejects consideration values outside 0 to 1", () => {
  const snapshot = buildSnapshot(["@"]);
  const strategy = strategyProposing(snapshot);
  strategy.considerations = [{ id: "broken", weight: 1, evaluate: () => [{ value: 2 }] }];
  expect(() => decide(snapshot, strategy)).toThrow("not between 0 and 1");
});
