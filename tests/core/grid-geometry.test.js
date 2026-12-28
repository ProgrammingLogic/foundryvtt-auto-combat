import { expect, it } from "vitest";
import { gapsToFeet, isWithinRange, routeCost } from "../../src/core/grid-geometry.js";

it("alternates 5 and 10-foot diagonals", () => {
  const diagonalRoute = (steps) =>
    Array.from({ length: steps + 1 }, (_unused, at) => ({ column: at, row: at }));
  expect([1, 2, 3, 4].map((steps) => routeCost(diagonalRoute(steps)))).toEqual([5, 15, 20, 30]);
  expect(gapsToFeet({ columns: 4, rows: 4, levels: 0 })).toBe(30);
});

it("applies the corner rule to 10-foot reach only when it is enabled", () => {
  const secondDiagonal = { columns: 2, rows: 2, levels: 0 };
  expect(isWithinRange(secondDiagonal, { minimum: 0, maximum: 10 }, true)).toBe(true);
  expect(isWithinRange(secondDiagonal, { minimum: 0, maximum: 10 }, false)).toBe(false);
});

it("keeps reach weapons from hitting adjacent squares", () => {
  const reachWeapon = { minimum: 5, maximum: 10 };
  expect(isWithinRange({ columns: 1, rows: 1, levels: 0 }, reachWeapon, true)).toBe(false);
  expect(isWithinRange({ columns: 2, rows: 0, levels: 0 }, reachWeapon, true)).toBe(true);
});
