# Auto Combat for Pathfinder 1e

A Foundry VTT module that plays tagged creatures' turns for the GM. When a tagged creature's turn starts, it picks
its closest enemy, moves, and attacks. It shows you the plan first, and you apply the damage as usual.

> **Early version.** The decision logic is tested, but the module has not yet been run in a live Foundry world. Try it
> in a test world first. See the [manual test checklist](docs/manual-test-checklist.md).

**Requires** Foundry 13 and the Pathfinder 1e system (`pf1`) 11.11. It does not support Foundry 14 or `pf1` 12.

## Install

In Foundry's setup screen, open **Add-on Modules**, choose **Install Module**, and paste this manifest URL:

```
https://raw.githubusercontent.com/ProgrammingLogic/foundryvtt-auto-combat/main/module.json
```

Or install by hand: download the repository, and put it in your Foundry user data folder as
`Data/modules/foundryvtt-auto-combat`. The folder must have exactly that name.

Then, in your world:

1. Enable the module under **Manage Modules**.
2. Turn on **Automation enabled** in the module's settings. It is off by default.

## Tag a creature

Nothing is automated until you tag it.

1. Open the creature's actor sheet as a GM and click **Auto combat** (the robot) in the window's header. On a token's
   configuration window it is in the header menu.
2. Choose a **role**: _Enemy_, or _Summoned_ for something a player or villain has summoned.
3. Choose a **strategy**. There is one so far: _Attack closest enemy_.
4. Optionally choose an **attack**. _Automatic_ uses the first melee weapon attack, or all natural attacks if there is
   none. Attack items come before equipped weapons, each in sheet order.

| Where you tag it                           | What it affects                                                            |
| ------------------------------------------ | -------------------------------------------------------------------------- |
| The actor, or its prototype token          | Every token made from that actor                                           |
| A token, or the sheet of an unlinked token | That token only. It overrides the actor, and can be set to _No automation_ |

Creatures attack by **token disposition**: friendly tokens attack hostile ones and hostile tokens attack friendly ones.
Neutral and secret tokens are never attacked. The role does not change this, so check that a summoned ally's token is
set to friendly.

## What happens on its turn

A window shows the plan, who may get an attack of opportunity, and why the plan won. Choose **Do it** or **Skip**. If
the battlefield changes while the window is open, you get a new plan.

The module leaves the turn to you if a creature has no melee attack, something interrupts it, or anything goes wrong.
It takes no action for creatures that cannot act or are not in control of themselves, while the game is paused, or when
you step back through turns.

| Setting                    | Default | Effect                                           |
| -------------------------- | ------- | ------------------------------------------------ |
| Automation enabled         | Off     | The main switch                                  |
| Require GM approval        | On      | Shows each plan before acting                    |
| End the turn automatically | Off     | Moves on after the creature has acted            |
| Debug logging              | Off     | Writes the ten best plans to the browser console |

**Limits:** square grids with 5-foot squares, melee only, and the active GM must be viewing the creature's scene. The
known simplifications of the rules are in [docs/decisions.md](docs/decisions.md).

## Add a strategy

1. Create `src/core/strategies/your-strategy.js`, exporting an object with:
   - `id` and `name`
   - `baseWeights`: a number for each kind of action it proposes
   - `proposeCandidates(snapshot)`: returns the possible actions
   - `considerations`: a list of bonuses and penalties, each valued from 0 to 1 and multiplied by its weight
2. Register it in `src/core/strategy-registry.js`.
3. If it proposes a new kind of action, add its text under `plan` in `lang/en.json`. New considerations go under
   `considerations`.

`attack-closest-enemy.js` is a complete example. The engine removes illegal actions, so a strategy cannot break the
movement and reach rules by accident.

## Develop

Needs Node 22.13 or newer.

```bash
npm install
```

```bash
npm run check
```

`FOUNDRY_USER_DATA=/path/to/user-data npm run link` links this folder into a Foundry installation.
[CLAUDE.md](CLAUDE.md) describes the code's layout and rules.
