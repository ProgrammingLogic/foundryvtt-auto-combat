import { expect, it } from "vitest";
import { TurnTracker } from "../../src/core/turn-events.js";

const state = (round, turn, combatantId) => ({ round, turn, combatantId });

it("handles the first turn, later turns and new rounds once each", () => {
  const tracker = new TurnTracker();
  expect(tracker.recordTurn("combat", state(0, null, null), state(1, 0, "ogre"))).toBe(true);
  expect(tracker.recordTurn("combat", state(1, 0, "ogre"), state(1, 1, "wolf"))).toBe(true);
  expect(tracker.recordTurn("combat", state(1, 0, "ogre"), state(1, 1, "wolf"))).toBe(false);
  expect(tracker.recordTurn("combat", state(1, 1, "wolf"), state(2, 0, "ogre"))).toBe(true);
});

it("ignores rewinding, and moving forward again to turns already handled", () => {
  const tracker = new TurnTracker();
  tracker.recordTurn("combat", state(0, null, null), state(1, 0, "ogre"));
  tracker.recordTurn("combat", state(1, 0, "ogre"), state(1, 1, "wolf"));
  expect(tracker.recordTurn("combat", state(1, 1, "wolf"), state(1, 0, "ogre"))).toBe(false);
  expect(tracker.recordTurn("combat", state(1, 0, "ogre"), state(1, 1, "wolf"))).toBe(false);
  expect(tracker.recordTurn("combat", state(1, 1, "wolf"), state(1, 2, "troll"))).toBe(true);
});

it("handles whoever moves up when the current combatant is removed", () => {
  const tracker = new TurnTracker();
  tracker.recordTurn("combat", state(0, null, null), state(1, 0, "ogre"));
  expect(tracker.recordTurn("combat", state(1, 0, "ogre"), state(1, 0, "wolf"))).toBe(true);
});
