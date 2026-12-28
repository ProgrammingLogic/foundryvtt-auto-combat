/** Finds out which squares and steps the scene's walls allow, by asking Foundry about each step. */
import { lineKey, squareKey, stepKey } from "../core/battlefield-snapshot.js";
import { coveredSquares, isWithinRange, measureGaps, neighbouringSquares } from "../core/grid-geometry.js";

/** Bounds the time spent on huge scenes. Enemies farther than this are approached in a straight line. */
const MAXIMUM_SQUARES = 4000;

/** @returns {{ column: number, row: number }} The top-left square a token occupies, ignoring any animation. */
export function squareOfToken(tokenDocument) {
  // The source data is the real position. The prepared position changes while a token is animated.
  const { x, y, width, height } = tokenDocument._source;
  const [topLeft] = tokenDocument.getOccupiedGridSpaceOffsets({ x, y, width, height });
  return { column: topLeft.j, row: topLeft.i };
}

/** @returns {{ x: number, y: number }} Where a token's top-left corner goes for a square. */
export function pointOfSquare({ column, row }) {
  const { x, y } = canvas.grid.getTopLeftPoint({ i: row, j: column });
  return { x, y };
}

/**
 * Uses the token's own collision test, so doors, one-way walls and the Wall Height module are respected.
 *
 * @param {Token} token
 * @returns {(from: object, fromElevation: number, to: object, toElevation: number) => boolean}
 */
function createWallTest(token) {
  const results = new Map();
  return (from, fromElevation, to, toElevation) => {
    const key = `${stepKey(from, to)}|${fromElevation}|${toElevation}`;
    if (!results.has(key)) {
      const centerOf = ({ column, row }, elevation) => ({
        ...canvas.grid.getCenterPoint({ i: row, j: column }),
        elevation,
      });
      results.set(
        key,
        token.checkCollision(centerOf(to, toElevation), {
          origin: centerOf(from, fromElevation),
          type: "move",
          mode: "any",
        }),
      );
    }
    return results.get(key);
  };
}

/**
 * @param {Token} token
 * @param {import("../core/battlefield-snapshot.js").ActingCreature} actingCreature
 * @param {import("../core/battlefield-snapshot.js").OtherCreature[]} otherCreatures
 * @param {number} sceneElevation         The acting token's elevation in scene units.
 * @param {Map<string, number>} elevations    The other tokens' elevations in scene units, by creature id.
 */
export function explore(token, actingCreature, otherCreatures, sceneElevation, elevations) {
  const { space, position } = actingCreature;
  const isWallBetween = createWallTest(token);
  const squares = new Map();
  const blockedSteps = new Set();
  const blockedLines = new Set();
  const { rect } = canvas.dimensions;

  const isOnScene = (square) =>
    coveredSquares(square, space).every((covered) => {
      const { x, y } = canvas.grid.getCenterPoint({ i: covered.row, j: covered.column });
      return rect.contains(x, y);
    });
  /** Whether a wall would run through the middle of a creature that covers several squares. */
  const isSplitByWall = (square) =>
    coveredSquares(square, space).some((covered) =>
      [
        { column: covered.column + 1, row: covered.row },
        { column: covered.column, row: covered.row + 1 },
      ].some(
        (neighbour) =>
          neighbour.column < square.column + space.columns &&
          neighbour.row < square.row + space.rows &&
          isWallBetween(covered, sceneElevation, neighbour, sceneElevation),
      ),
    );
  const isStepBlocked = (from, to) => {
    const targets = coveredSquares(to, space);
    return (
      coveredSquares(from, space).some((covered, index) =>
        isWallBetween(covered, sceneElevation, targets[index], sceneElevation),
      ) || isSplitByWall(to)
    );
  };

  const start = { column: position.column, row: position.row };
  const queue = [start];
  squares.set(squareKey(start), start);
  for (let index = 0; index < queue.length; index += 1) {
    const from = queue[index];
    for (const to of neighbouringSquares(from)) {
      const isKnown = squares.has(squareKey(to));
      if (!isKnown && (squares.size >= MAXIMUM_SQUARES || !isOnScene(to))) continue;
      if (isStepBlocked(from, to)) {
        blockedSteps.add(stepKey(from, to));
      } else if (!isKnown) {
        squares.set(squareKey(to), to);
        queue.push(to);
      }
    }
  }

  const ownRanges = actingCreature.attackRoutines.map(({ range }) => range);
  for (const other of otherCreatures) {
    const ranges = [...ownRanges, ...other.threatRanges];
    const theirSquares = coveredSquares(other.position, other.space);
    for (const square of squares.values()) {
      const gaps = measureGaps(
        { ...square, elevation: position.elevation },
        space,
        other.position,
        other.space,
      );
      if (!ranges.some((range) => isWithinRange(gaps, { ...range, minimum: 0 }, true))) continue;
      const hasClearLine = coveredSquares(square, space).some((ownSquare) =>
        theirSquares.some(
          (theirSquare) =>
            !isWallBetween(
              ownSquare,
              sceneElevation,
              theirSquare,
              elevations.get(other.id) ?? sceneElevation,
            ),
        ),
      );
      if (!hasClearLine) blockedLines.add(lineKey(other.id, square));
    }
  }

  return { squares: new Set(squares.keys()), blockedSteps, blockedLines };
}
