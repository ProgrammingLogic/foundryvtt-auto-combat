import { describe, expect, it } from "vitest";
import { decide } from "../../src/core/decision-engine.js";
import { attackClosestEnemy } from "../../src/core/strategies/attack-closest-enemy.js";
import { buildSnapshot } from "./battlefield-builder.js";

const choose = (snapshot) => decide(snapshot, attackClosestEnemy).chosen;
const destinationOf = ({ candidate }) => candidate.route.at(-1);

describe("choosing a target", () => {
  it("picks the closest reachable enemy over one that is nearer but walled off", () => {
    const chosen = choose(
      buildSnapshot(["#####....", "#A#@....B", "#####...."], { creatures: { A: { threatRanges: [] } } }),
    );
    expect(chosen.candidate.targetId).toBe("B");
    expect(chosen.candidate.kind).toBe("moveThenSingleAttack");
  });

  it("walks around a wall to reach an enemy behind it", () => {
    const chosen = choose(buildSnapshot([".....", ".@#A.", "..#..", "....."]));
    expect(chosen.candidate.kind).toBe("moveThenSingleAttack");
    expect(chosen.candidate.route.length).toBeGreaterThan(2);
  });

  it("approaches in a straight line when no enemy can be reached", () => {
    const chosen = choose(buildSnapshot(["@.....#A#", "......###"]));
    expect(chosen.candidate.kind).toBe("moveCloser");
    expect(destinationOf(chosen)).toEqual({ column: 5, row: 0 });
  });

  it("does not attack an adjacent enemy through a wall", () => {
    const chosen = choose(buildSnapshot(["@A"], { linesBlockedFor: ["A"] }));
    expect(chosen.candidate.attack).toBeNull();
  });

  it.each([
    ["friendly", "hostile", "H"],
    ["hostile", "friendly", "F"],
  ])("a %s creature targets the %s side only", (side, _targetSide, expectedTarget) => {
    const snapshot = buildSnapshot(["F.N@S.H"], {
      actingCreature: { side },
      creatures: {
        F: { side: "friendly" },
        H: { side: "hostile" },
        N: { side: "neutral" },
        S: { side: "secret" },
      },
    });
    const { ranked } = decide(snapshot, attackClosestEnemy);
    expect(new Set(ranked.map(({ candidate }) => candidate.targetId))).toEqual(new Set([expectedTarget]));
  });
});

describe("choosing an action", () => {
  it("makes a full attack when already in reach", () => {
    const chosen = choose(buildSnapshot(["...", "@A.", "..."]));
    expect(chosen.candidate.kind).toBe("fullAttackInPlace");
    expect(chosen.score).toBe(100);
  });

  it("takes a 5-foot step into a full attack without provoking", () => {
    const chosen = choose(
      buildSnapshot(["@.A"], { creatures: { A: { threatRanges: [{ minimum: 0, maximum: 10 }] } } }),
    );
    expect(chosen.candidate.kind).toBe("fiveFootStepThenFullAttack");
    expect(chosen.candidate.provokedEnemyIds).toEqual([]);
    expect(chosen.score).toBe(95);
  });

  it.each([
    ["above", ["..B....", ".......", "@..#..A", ".......", "......."], (row) => row >= 2],
    ["below", [".......", ".......", "@..#..A", ".......", "..B...."], (row) => row <= 2],
  ])("prefers a safe route over an equal one that provokes, threat %s", (_side, map, isSafeRow) => {
    // Going around the wall either way is equally long. B threatens one way and is not a target itself.
    const creatures = { A: { threatRanges: [] }, B: { isTargetable: false } };
    const chosen = choose(buildSnapshot(map, { creatures }));
    expect(chosen.candidate).toMatchObject({ kind: "moveThenSingleAttack", provokedEnemyIds: [] });
    expect(chosen.candidate.route.every(({ row }) => isSafeRow(row))).toBe(true);
    expect(chosen.score).toBe(70);
  });

  it("still attacks when the only way provokes once", () => {
    // A corridor, with a reach enemy as the target.
    const snapshot = buildSnapshot(["@....A"], {
      creatures: { A: { threatRanges: [{ minimum: 0, maximum: 10 }] } },
    });
    const chosen = choose(snapshot);
    expect(chosen.candidate.kind).toBe("moveThenSingleAttack");
    expect(chosen.candidate.provokedEnemyIds).toEqual(["A"]);
    expect(chosen.score).toBe(45);
  });

  it("moves closer instead when attacking provokes twice", () => {
    const longReach = { threatRanges: [{ minimum: 0, maximum: 10 }] };
    const snapshot = buildSnapshot(["@....AB"], {
      creatures: { A: longReach, B: { threatRanges: [{ minimum: 0, maximum: 15 }] } },
    });
    const { chosen, ranked } = decide(snapshot, attackClosestEnemy);
    expect(chosen.candidate.kind).toBe("moveCloser");
    expect(chosen.candidate.provokedEnemyIds).toEqual([]);
    expect(chosen.score).toBe(30);
    expect(ranked.find(({ candidate }) => candidate.kind === "moveThenSingleAttack").score).toBe(20);
  });

  it("uses a double move when the enemy is out of reach this turn", () => {
    const chosen = choose(buildSnapshot(["@..................A"]));
    expect(chosen.candidate).toMatchObject({ kind: "moveCloser", movement: "doubleMove" });
    expect(destinationOf(chosen)).toEqual({ column: 12, row: 0 });
  });

  it("makes a single attack in place when limited to one action", () => {
    const chosen = choose(
      buildSnapshot(["@A"], {
        capabilities: { canFullAttack: false, canMoveAndAttack: false, canDoubleMove: false },
      }),
    );
    expect(chosen.candidate.kind).toBe("singleAttackInPlace");
  });

  it("does nothing when there is nobody to attack", () => {
    expect(choose(buildSnapshot(["@.."])).candidate.kind).toBe("doNothing");
  });

  it("explains the score, naming each enemy that provokes", () => {
    const chosen = choose(
      buildSnapshot(["@....A"], { creatures: { A: { threatRanges: [{ minimum: 0, maximum: 10 }] } } }),
    );
    expect(chosen.breakdown).toEqual({
      baseWeight: 70,
      parts: [
        { considerationId: "attack-of-opportunity", weight: -25, value: 1, points: -25, subjectId: "A" },
      ],
    });
  });

  it("gives the same result every time, whatever order creatures are listed in", () => {
    const build = () => buildSnapshot(["A...C", ".....", "..@..", ".....", "D...B"]);
    const first = decide(build(), attackClosestEnemy);
    expect(decide(build(), attackClosestEnemy)).toEqual(first);
    const reversed = build();
    reversed.otherCreatures.reverse();
    expect(decide(reversed, attackClosestEnemy).chosen).toEqual(first.chosen);
  });
});

describe("large creatures and reach", () => {
  const large = { actingCreature: { space: { columns: 2, rows: 2 } }, reach: { minimum: 0, maximum: 10 } };

  it("attacks from 10 feet away, including the second diagonal", () => {
    expect(choose(buildSnapshot(["@..A", "...."], large)).candidate.kind).toBe("fullAttackInPlace");
    expect(choose(buildSnapshot(["@...", "....", "....", "...A"], large)).candidate.kind).toBe(
      "fullAttackInPlace",
    );
  });

  it("does not fit through gaps or stop on squares that others occupy", () => {
    const snapshot = buildSnapshot(["@......", ".......", "......A", "...X..."], {
      ...large,
      reach: { minimum: 0, maximum: 5 },
      creatures: { X: { side: "hostile", threatRanges: [] } },
    });
    const { column, row } = destinationOf(choose(snapshot));
    const covered = [
      [column, row],
      [column + 1, row],
      [column, row + 1],
      [column + 1, row + 1],
    ].map(String);
    expect(covered).not.toContain("3,3");
    expect(covered).not.toContain("6,2");
  });

  it("cannot reach an enemy flying too high", () => {
    const flying = { creatures: { A: { position: { column: 1, row: 0, elevation: 20 }, threatRanges: [] } } };
    expect(choose(buildSnapshot(["@A."], flying)).candidate.attack).toBeNull();
  });
});
