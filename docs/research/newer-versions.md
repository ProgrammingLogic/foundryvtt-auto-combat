# Foundry 14 and `pf1` 12

Checked in December 2026 against Foundry 14.371's API documentation and changelog pages, and the `pf1` 12.1 source.
The module targets Foundry 13 and `pf1` 11.11. **`pf1` 12.1 requires Foundry 14.370 or newer, and 11.11 stops at
Foundry 13**, so the two must be upgraded together.

`src/core` needs no changes. The work is in the adapters.

| Area                                              | What changed                                                                                     | Effect here                                                                         |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Single attack                                     | `action.use({ fullAttack: false })` is supported                                                 | Easier: the hook workaround in `attack-adapter.js` goes away                        |
| Attack options                                    | Passed directly instead of inside `options`; `Action#use` is the main method                     | Change one call                                                                     |
| Attack hooks                                      | All renamed. `pf1CreateActionUse` is now `pf1.action.init`, and `alterRollData` is `applyConfig` | Only the workaround used them                                                       |
| Attack errors                                     | Failures return `error` (`err` before)                                                           | Change one check                                                                    |
| Speed                                             | `system.attributes.speed` is deprecated in favour of `system.movement`                           | Change `creature-reader.js`                                                         |
| Actor sheets                                      | Now ApplicationV2                                                                                | Replace `getActorSheetHeaderButtons` with a `getHeaderControls...` hook             |
| Items in containers                               | Now part of the actor's main item list                                                           | Skip them when listing attacks                                                      |
| Levels                                            | Foundry 14 has Scene Levels built in; tokens have a `level`                                      | Creatures on other levels need checking in the snapshot, and stairs become possible |
| `combatTurnChange`, `checkCollision`, `setTarget` | Same documented signatures                                                                       | None expected                                                                       |
| `findMovementPath`                                | Same description. Whether it now finds real routes was not checked                               | None: the module has its own search                                                 |

Not checked: how Foundry 14 tests walls on different levels, and whether Wall Height supports it. The Wall Height
version examined lists Foundry 13 only. The current Levels module requires Foundry 14, so a Foundry 13 world needs an
older Levels release.
