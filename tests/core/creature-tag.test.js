import { describe, expect, it } from "vitest";
import { resolveTag } from "../../src/core/creature-tag.js";
import { turnEventFor } from "../../src/core/turn-events.js";

describe("resolveTag", () => {
  const actorTag = { role: "enemy", strategy: "attack-closest-enemy" };

  it("lets a token's tag override its actor's tag", () => {
    expect(resolveTag({ role: "summoned" }, actorTag).role).toBe("summoned");
    expect(resolveTag({ role: "none" }, actorTag)).toBeNull();
  });

  it("falls back to the actor's tag", () => {
    expect(resolveTag(undefined, actorTag)).toMatchObject(actorTag);
  });

  it("means no automation without a valid tag", () => {
    expect(resolveTag(undefined, undefined)).toBeNull();
    expect(resolveTag({ role: "bystander" }, undefined)).toBeNull();
  });
});

it("raises a different event for each role", () => {
  expect(turnEventFor({ role: "enemy", strategy: "" })).toBe("enemyTurnStart");
  expect(turnEventFor({ role: "summoned", strategy: "" })).toBe("summonedCreatureTurnStart");
});
