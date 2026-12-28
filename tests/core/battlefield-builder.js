import { lineKey, squareKey, stepKey } from "../../src/core/battlefield-snapshot.js";
import { neighbouringSquares } from "../../src/core/grid-geometry.js";

const MELEE_REACH = { minimum: 0, maximum: 5 };

/**
 * Builds a snapshot from a text map.
 *
 *   .  open square      #  solid wall square      @  the acting creature
 *   Any other character is another creature, described under that character in `creatures`.
 *
 * @param {string[]} map
 * @param {object} [options]
 * @param {object} [options.actingCreature]             Overrides for the acting creature.
 * @param {object} [options.capabilities]               Overrides for what it can do.
 * @param {{ minimum: number, maximum: number }} [options.reach]
 * @param {Record<string, object>} [options.creatures]  Overrides by map character.
 * @param {string[]} [options.linesBlockedFor]          Map characters that a wall always separates.
 */
export function buildSnapshot(
  map,
  { actingCreature = {}, capabilities = {}, reach = MELEE_REACH, creatures = {}, linesBlockedFor = [] } = {},
) {
  const squares = new Set();
  const blockedSteps = new Set();
  const blockedLines = new Set();
  const wallSquares = new Set();
  const otherCreatures = [];
  let position = { column: 0, row: 0, elevation: 0 };

  map.forEach((line, row) =>
    [...line].forEach((character, column) => {
      const square = { column, row };
      if (character === "#") {
        wallSquares.add(squareKey(square));
        return;
      }
      squares.add(squareKey(square));
      if (character === "@") position = { ...square, elevation: 0 };
      else if (character !== ".") {
        otherCreatures.push({
          id: character,
          name: `Creature ${character}`,
          side: "friendly",
          position: { ...square, elevation: 0 },
          space: { columns: 1, rows: 1 },
          isTargetable: true,
          threatRanges: [MELEE_REACH],
          ...creatures[character],
        });
      }
    }),
  );

  // Walls also stop diagonal steps past their corners.
  for (const key of squares) {
    const [column, row] = key.split(",").map(Number);
    for (const neighbour of neighbouringSquares({ column, row })) {
      const corners = [
        { column, row: neighbour.row },
        { column: neighbour.column, row },
      ];
      if (corners.some((corner) => wallSquares.has(squareKey(corner)))) {
        blockedSteps.add(stepKey({ column, row }, neighbour));
      }
    }
    for (const creatureId of linesBlockedFor) blockedLines.add(lineKey(creatureId, { column, row }));
  }

  return {
    actingCreature: {
      id: "acting",
      name: "Acting creature",
      side: "hostile",
      position,
      space: { columns: 1, rows: 1 },
      speed: 30,
      capabilities: {
        canAttack: true,
        canFullAttack: true,
        canMove: true,
        canMoveAndAttack: true,
        canDoubleMove: true,
        canTakeFiveFootStep: true,
        ...capabilities,
      },
      attackRoutines: [
        {
          kind: "melee",
          name: "Claw",
          range: reach,
          fullAttack: [{ itemId: "claw", actionId: "attack", name: "Claw" }],
          singleAttack: [{ itemId: "claw", actionId: "attack", name: "Claw" }],
        },
      ],
      ...actingCreature,
    },
    otherCreatures,
    squares,
    blockedSteps,
    blockedLines,
    reachCornerRule: true,
  };
}
