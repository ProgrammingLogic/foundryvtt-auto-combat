# How other systems decide

**Conclusion: keep additive utility scoring.** Nothing found is a strong reason to change it. One supporting part does
change: Foundry has no route finder, so the module needs its own (see Pathfinding).

## Sources

| Source                                                                                                                                                                                        | What it does                                                                                                                                                                   | Borrow                                                                                                                                                                    | Leave                                                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| [Utility system, Wikipedia](https://en.wikipedia.org/wiki/Utility_system)                                                                                                                     | Scores every action and takes the highest, or uses scores as weights for a random pick                                                                                         | Highest score wins                                                                                                                                                        | Random picks: the same snapshot must give the same plan                              |
| [Project Borealis IAUS wiki](https://github.com/ProjectBorealis/IAUS/wiki) (MIT, Unreal)                                                                                                      | Multiplies normalised considerations per behaviour and target; a zero vetoes; an initial weight caps the score; an "inertia" bonus stops flip-flopping                         | 0 to 1 inputs, evaluating each action per target                                                                                                                          | Multiplication and inertia. A turn is planned once, so there is nothing to flip-flop |
| Mike Lewis, ["Choosing Effective Utility-Based Considerations"](https://www.gameaipro.com/GameAIPro3/GameAIPro3_Chapter13_Choosing_Effective_Utility-Based_Considerations.pdf), Game AI Pro 3 | _Guild Wars 2_ scoring: multiplied considerations through response curves. Groups them as mandatory, distinguishing, and "feel"                                                | Mandatory checks kept separate from preferences; cheap checks first; a translation layer from game data to inputs; a small set of preset curves if curves are ever needed | Hard rules as zero scores. We remove illegal actions beforehand                      |
| [Killzone's AI](https://www.cp.eng.chula.ac.th/~vishnu/gameResearch/AI/KillzoneAI_Worapoj.pdf)                                                                                                | Gathers nearby positions, **eliminates** unusable ones, adds up weighted inputs for the rest, picks the best. The same scores can feed path costs                              | The closest match to this design: filter, then a weighted sum. Also its debug views                                                                                       | Its rule of non-negative weights only (below)                                        |
| [Rise of the Elders](https://gamedeveloper.com/programming/indie-ai-programming-from-behaviour-trees-to-utility-ai)                                                                           | Moved from behaviour trees to utility AI as complexity grew. Scores an action from every reachable cell, for example `affected * 25 - movement cost * 10`, aiming for 0 to 100 | Scoring "action from this square" as one candidate; a rough 0 to 100 scale; mixed bonuses and penalties                                                                   | Random choice among good actions                                                     |
| [Hex Tactics AI devlog](https://ackleyrc.itch.io/hex-tactics/devlog/220323/hex-tactics-ai-extension)                                                                                          | **Not read**: the site refused automated access. Search results only show it is tagged "utility system"                                                                        | Nothing                                                                                                                                                                   | -                                                                                    |
| [mookAI source](https://github.com/Git-Talking/mookAI) (MIT, D&D 5e, Foundry 0.7)                                                                                                             | Finds a route to each visible target, picks the closest, asks for confirmation, moves, attacks, ends the turn. Uses its own path library                                       | Confirming the plan while showing the target; separate system-specific model                                                                                              | Global rather than per-creature behaviour; treating all NPCs alike                   |
| [Auto Combat AI](https://foundryvtt.com/packages/auto-combat-ai) (D&D 5e)                                                                                                                     | **Page returned 404.** Search results describe per-token AI settings opened from the token controls                                                                            | Tagging individual tokens, which was already planned                                                                                                                      | -                                                                                    |

### Adding or multiplying?

Lewis and IAUS multiply, mostly so that a zero can veto an action. We get the veto by filtering first. Adding is easier
to explain in the approval window ("70, minus 25 for the ogre"). Killzone and Rise of the Elders both add.

Killzone warns that mixing positive and negative values lets inputs cancel out. That is a real cost here: a penalty
large enough can push every action below "Do nothing". With the starting weights, moving closer while provoking twice
scores 30 - 50 = -20, so the creature stands still. This looks reasonable but should be watched while tuning.

## Approaches compared

| Approach               | Strength                                                                    | Weakness here                                     |
| ---------------------- | --------------------------------------------------------------------------- | ------------------------------------------------- |
| **Utility scoring**    | Weighs trade-offs; new options need no changes to old ones; explains itself | Weights need tuning                               |
| Behaviour tree         | Clear, ordered steps                                                        | Trade-offs become ever more branches              |
| State machine          | Simple for a few modes                                                      | Transitions multiply; a turn has no lasting modes |
| Goal-oriented planning | Finds multi-step plans                                                      | Heavy for "move, then attack"; harder to explain  |

This table is general background, not taken from one source, except the behaviour tree row (Rise of the Elders).

## Pathfinding

| Option                       | Fit                                                                                                                                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Foundry's `findMovementPath` | Cannot route around walls (see [pf1-api.md](pf1-api.md))                                                                                                                              |
| A*                           | Best for one start and one known goal. We compare many enemies and many destination squares, so it would run many times                                                               |
| **Dijkstra map**             | One search outward from the creature gives the cost and route to every reachable square. Answers "which enemy is closest by walking?" and "which squares can I attack from?" together |

Recommendation: a Dijkstra search in `src/core`, with the adapter supplying which steps walls allow. It stays free of
Foundry, so the "nearer but walled off" case can be unit tested.
