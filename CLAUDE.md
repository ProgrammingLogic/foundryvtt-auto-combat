# Auto Combat for Pathfinder 1e

A Foundry VTT module that plays tagged creatures' turns. Targets Foundry 13 (build 351) and `pf1` 11.11.
Plain JavaScript modules with JSDoc types, loaded by Foundry directly. There is no build step.

## Commands

| Command             | Does                                                                      |
| ------------------- | ------------------------------------------------------------------------- |
| `npm run check`     | Everything below except `format` and `link`. Run it before committing     |
| `npm test`          | Unit tests (Vitest)                                                       |
| `npm run lint`      | ESLint, including the architecture rules                                  |
| `npm run typecheck` | TypeScript's `checkJs` over `src/core`                                    |
| `npm run format`    | Rewrites files with Prettier                                              |
| `npm run link`      | Links the module into the Foundry user data folder in `FOUNDRY_USER_DATA` |

## Rules

- **`src/core` never touches Foundry**, the browser, Node, randomness or `pf1`. ESLint enforces this. It takes a plain
  snapshot and returns a decision.
- The same snapshot must always give the same decision.
- Illegal actions are removed in `legality.js`, never given a large penalty.
- Weights live only in `src/core/weights.js`.
- `src/pathfinder1e/attack-adapter.js` is the only file that calls `pf1` attack code.
- A new strategy is a new file plus its registration. The engine must not need changes.
- On any problem, stop and leave the turn to the GM. Throw `TurnStoppedError` with a reason they can read.
- Use full descriptive names, never single-letter ones. Text shown to users goes in `lang/en.json`.
- Tests cover the core with small text maps (`tests/core/battlefield-builder.js`). Do not test Foundry scenes end to
  end; add those checks to `docs/manual-test-checklist.md`.
- Foundry is licensed software. Never commit it, its files, its license key or a download link.
- Read the installed `pf1` and Foundry source before relying on a function. Names can mislead.

## How a turn flows

```
combatTurnChange -> turn-listener -> enemyTurnStart / summonedCreatureTurnStart -> turn-pipeline
  -> snapshot-builder -> decision-engine (strategy proposes, legality filters, considerations score)
  -> approval-dialog -> plan-executor -> attack-adapter
```

## File map

| Path                                                      | Purpose                                                   |
| --------------------------------------------------------- | --------------------------------------------------------- |
| `src/main.js`                                             | Registers settings and hooks                              |
| `src/core/battlefield-snapshot.js`                        | Snapshot types and square keys                            |
| `src/core/battlefield-queries.js`                         | Reach, threats, targets, where a creature may walk        |
| `src/core/grid-geometry.js`                               | Distances, diagonals, creature sizes                      |
| `src/core/route-search.js`                                | Pathfinding                                               |
| `src/core/decision-engine.js`                             | Filters, scores, chooses, explains                        |
| `src/core/legality.js`                                    | What makes an action illegal                              |
| `src/core/weights.js`                                     | Every tunable number                                      |
| `src/core/strategies/`, `considerations/`                 | One file each                                             |
| `src/core/creature-tag.js`, `turn-events.js`              | What tags mean, and which turns count                     |
| `src/foundry/movement-planner.js`                         | Asks Foundry which steps walls block                      |
| `src/foundry/creature-tags.js`                            | Tag flags and the tag window                              |
| `src/foundry/turn-pipeline.js`                            | Runs one turn and handles errors                          |
| `src/pathfinder1e/creature-reader.js`                     | Conditions, speed, available actions                      |
| `src/pathfinder1e/threatened-squares.js`                  | Which reaches a creature threatens with                   |
| `docs/research/`                                          | Findings about Foundry, `pf1`, newer versions and game AI |
| `docs/decisions.md`, `docs/lessons.md`, `docs/roadmap.md` | Why, what went wrong, what is next                        |
