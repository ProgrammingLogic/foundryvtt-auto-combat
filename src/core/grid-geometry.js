import { SQUARE_SIZE } from "./battlefield-snapshot.js";

/**
 * @import { AttackRange, Position, Space, Square } from "./battlefield-snapshot.js"
 */

/**
 * How many squares separate two creatures along each axis. Touching neighbours are 1 apart and overlapping
 * creatures are 0 apart. A creature is assumed to be as tall as its longest side.
 *
 * @param {Position} firstPosition
 * @param {Space} firstSpace
 * @param {Position} secondPosition
 * @param {Space} secondSpace
 * @returns {{ columns: number, rows: number, levels: number }}
 */
export function measureGaps(firstPosition, firstSpace, secondPosition, secondSpace) {
  /**
   * @param {number} firstStart
   * @param {number} firstLength
   * @param {number} secondStart
   * @param {number} secondLength
   */
  const gapAlongAxis = (firstStart, firstLength, secondStart, secondLength) =>
    Math.max(0, secondStart - (firstStart + firstLength - 1), firstStart - (secondStart + secondLength - 1));

  return {
    columns: gapAlongAxis(
      firstPosition.column,
      firstSpace.columns,
      secondPosition.column,
      secondSpace.columns,
    ),
    rows: gapAlongAxis(firstPosition.row, firstSpace.rows, secondPosition.row, secondSpace.rows),
    levels: Math.ceil(
      gapAlongAxis(
        firstPosition.elevation / SQUARE_SIZE,
        Math.max(firstSpace.columns, firstSpace.rows),
        secondPosition.elevation / SQUARE_SIZE,
        Math.max(secondSpace.columns, secondSpace.rows),
      ),
    ),
  };
}

/**
 * Distance with Pathfinder's alternating 5 and 10-foot diagonals. Height counts as one more diagonal.
 *
 * @param {{ columns: number, rows: number, levels: number }} gaps
 * @returns {number} Feet.
 */
export function gapsToFeet({ columns, rows, levels }) {
  /**
   * @param {number} first
   * @param {number} second
   */
  const combine = (first, second) => Math.max(first, second) + Math.floor(Math.min(first, second) / 2);
  return combine(combine(columns, rows), levels) * SQUARE_SIZE;
}

/**
 * @param {{ columns: number, rows: number, levels: number }} gaps
 * @param {AttackRange} range
 * @param {boolean} reachCornerRule
 * @returns {boolean}
 */
export function isWithinRange(gaps, range, reachCornerRule) {
  const distance = gapsToFeet(gaps);
  if (range.minimum > 0 && distance <= range.minimum) return false;
  if (distance <= range.maximum) return true;
  // A 10-foot reach also covers the second diagonal, although it measures 15 feet.
  return (
    reachCornerRule &&
    range.maximum === 10 &&
    Math.max(gaps.columns, gaps.rows, gaps.levels) * SQUARE_SIZE <= 10
  );
}

/**
 * @param {Square} square    Top-left square.
 * @param {Space} space
 * @returns {Square[]} Every square covered, row by row.
 */
export function coveredSquares(square, space) {
  const squares = [];
  for (let row = square.row; row < square.row + space.rows; row += 1) {
    for (let column = square.column; column < square.column + space.columns; column += 1) {
      squares.push({ column, row });
    }
  }
  return squares;
}

/**
 * The eight squares around a square, straight neighbours first.
 *
 * @param {Square} square
 * @returns {Square[]}
 */
export function neighbouringSquares({ column, row }) {
  return [
    { column, row: row - 1 },
    { column: column + 1, row },
    { column, row: row + 1 },
    { column: column - 1, row },
    { column: column + 1, row: row - 1 },
    { column: column + 1, row: row + 1 },
    { column: column - 1, row: row + 1 },
    { column: column - 1, row: row - 1 },
  ];
}

/**
 * @param {Square} from
 * @param {Square} to
 * @returns {boolean}
 */
export function isDiagonalStep(from, to) {
  return from.column !== to.column && from.row !== to.row;
}

/**
 * Feet walked along a route, counting every second diagonal double.
 *
 * @param {Square[]} route    Includes the starting square.
 * @returns {number}
 */
export function routeCost(route) {
  let cost = 0;
  let diagonalSteps = 0;
  for (let index = 1; index < route.length; index += 1) {
    const isDiagonal = isDiagonalStep(route[index - 1], route[index]);
    if (isDiagonal) diagonalSteps += 1;
    cost += isDiagonal && diagonalSteps % 2 === 0 ? SQUARE_SIZE * 2 : SQUARE_SIZE;
  }
  return cost;
}
