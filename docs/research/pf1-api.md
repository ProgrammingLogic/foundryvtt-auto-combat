# API findings: `pf1` 11.11 and Foundry 13.351

Read from the source of the exact releases. **Nothing here has been run in a live world yet**; every entry is
"confirmed by reading the source" unless marked otherwise. `pf1` paths are relative to `module/` in the `v11.11` tag.
Foundry paths are relative to `client/` in build 351.

## Attacking

| Question                   | Answer                                                                                                                             | Where                                                     |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Attack without the dialog? | Yes. `item.use({ actionId, token, skipDialog: true })`                                                                             | `documents/item/item-pf.mjs` `ItemPF.use`                 |
| Always pass `skipDialog`   | The default depends on a client setting and the held Shift key                                                                     | `documents/settings.mjs` `getSkipActionPrompt`            |
| Choose the target          | Targets are the _current user's_ targeted tokens, read when the attack is processed. Target the token first                        | `action-use/action-use.mjs` `ActionUse.getTargets`        |
| Full attack                | The default when the dialog is skipped                                                                                             | `ActionUse.alterRollData`: `formData.fullAttack ??= true` |
| Single attack              | No option exists. See below                                                                                                        | `ActionUse.process`                                       |
| Success or failure         | `use` resolves to the `ActionUse` on success, `{ err, code }` when requirements fail, and nothing when a hook or script cancels it | `ActionUse.process`                                       |
| Chat                       | `process` posts the card and awaits it, so damage buttons stay with the GM. `pf1PostActionUse` fires afterwards                    | `ActionUse.postMessage`                                   |

### Single attack without the dialog

`process` calls the `pf1CreateActionUse` hook with the `ActionUse` instance, then sets `shared.fullAttack = true`, then
calls `alterRollData({})`, which defaults to a full attack. Setting `shared.fullAttack` in the hook is therefore
overwritten. `attack-adapter.js` therefore recognises our own use in that hook (`shared.useOptions` is the same object we
passed as `options`) and wraps `alterRollData` **on that one instance** so it receives `fullAttack: false`. `process`
then keeps only the first attack. No prototype is patched. Needs a live test.

### Other traps

- `clearTargetsAfterAttack` (client setting) clears targets after each use, so set the target before every use.
- Defeated targets are dropped silently by `getTargets`.
- An attack with ammunition and none left returns `{ err, code }` and shows a notification.

### A creature's attacks are separate items

Shipped monsters show that "the attack" is ambiguous:

- The orc has _Falchion_ and _Javelin_ attack items, and the javelin holds a thrown and a melee action.
- The human skeleton has a _Claw_ (natural, secondary) and a _Scimitar_.
- Weapon items and attack items are duplicated: the same scimitar exists as both.

In the rules, a full attack with natural weapons uses _all_ of them, which here means several `use` calls.

## Reading the creature

| Need               | Source                                                                                                                                                                                          |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Range of an action | `action.getRange({ type: "single" \| "min" \| "max" })` in `components/action.mjs`. Resolves `melee`, `touch` and `reach` to the creature's reach. Returns the configured unit (feet or metres) |
| Natural reach      | `actor.system.traits.reach.total.melee` and `.reach` (`_prepareNaturalReach` in `documents/actor/actor-pf.mjs`)                                                                                 |
| Size and stature   | `actor.system.traits.size.value`, `actor.system.traits.stature`; `ActorPF.getReach` maps them                                                                                                   |
| Speed              | `actor.system.attributes.speed.land.total`, already reduced for armour and encumbrance. `fly`, `swim`, `climb`, `burrow` likewise                                                               |
| Conditions         | `actor.statuses.has(id)`. `hasCondition` is deprecated                                                                                                                                          |
| Melee or ranged    | `action.isRanged`, `action.hasAttack`, `action.isCombatManeuver`, `action.actionType` (`mwak`, `rwak`, `twak`)                                                                                  |
| Item usable        | `item.isActive`                                                                                                                                                                                 |
| Reach corner rule  | `canvas/attack-reach.mjs` lets a 10-foot reach hit the second diagonal, unless the `alternativeReachCornerRule` setting is on                                                                   |

The system has no single "can act" property. Conditions that rule out acting: `dead`, `dying`, `unconscious`, `sleep`,
`paralyzed`, `petrified`, `stunned`, `dazed`, `cowering`, `helpless`. Conditions that limit it: `staggered` and
`disabled` (one action), `nauseated` (move only), `pinned`, `grappled`, `entangled`, `prone`, `panicked`, `frightened`.

`pf1` sets the grid diagonal rule to `4` (alternating 5/10 feet) in `system.json`.

## Turn hook: `combatTurnChange`

From `documents/combat.mjs`, `_onUpdate` and `_manageTurnEvents`:

- Fires on **all** clients, for any change of round, turn or current combatant once combat has started.
- Covers the first turn of a combat and new rounds.
- **Also fires when moving backwards.** Only Foundry's own start/end-turn events check direction; the hook does not.
- Also fires when adding or removing a combatant changes whose turn it is.
- `prior` and `current` are the combat's live state objects. Copy what is needed before any `await`.
- On the active GM's client it fires after awaiting the turn events, so later than on other clients.
- `game.users.activeGM?.isSelf` picks one GM client.

## Movement

- **`Token#findMovementPath` does not find a path.** In `canvas/placeables/token.mjs` it adds terrain waypoints, then
  calls `constrainMovementPath`, which stops at the first wall. A walled-off enemy yields a partial straight line,
  not a route around. The module needs its own search.
- `Token#checkCollision(destination, { origin, type: "move", mode: "any" })` tests one step against walls, takes an
  origin and elevations, and allows for the token's size. This is the building block for that search.
- `Token#measureMovementPath` gives distance and cost with the scene's diagonal rule and terrain.
- Nothing in these methods treats other tokens as obstacles. The module must.
- `TokenDocument#move(waypoints, options)` resolves to `true` only if the token moved. Walls and costs still apply
  unless `constrainOptions` says otherwise.
- `movementAnimationPromise` is on the **Token** (`token.object.movementAnimationPromise`), not the document.
- `TokenDocument#getOccupiedGridSpaceOffsets` lists the squares of large creatures.
- Wall Height 4.1.2 filters walls inside that same collision test, using the token's elevation and height
  (`_testEdgeInclusion` in its `scripts/patches.js`), so it should apply without extra work. Levels was not checked: its
  current release requires Foundry 14.
- A move can be split into parts by scene regions. `TokenDocument#movement.state` is `pending` until the last part.

## Where the tag control can go

- `pf1` actor sheets are the older application type (`ActorSheetPF extends ActorSheet`): use
  `getActorSheetHeaderButtons`.
- Foundry's token and prototype token configuration are ApplicationV2: use the `getHeaderControls...` hooks.
