# Manual test checklist

**Nothing on this list has been run in Foundry yet.** Tick an item only after seeing it work in a live world.

Use a test world with Foundry 13.351 and `pf1` 11.11, never a live game. Turn on **Automation enabled** and **Debug
logging**, and keep the browser console open.

## Try first: the riskiest assumptions

- [ ] Installing from the manifest URL in the README works.
- [ ] The module loads without console errors, and its four settings appear with the right defaults.
- [ ] A creature that must move makes **one** attack, even if it has several (base attack bonus of +6 or more).
- [ ] A creature already in reach makes a **full** attack.
- [ ] No attack dialog opens, and the chat card lists the right target and has working damage buttons.
- [ ] After an automated single attack, a manual attack through the sheet still works normally.

## Turn events

- [ ] A creature tagged _Enemy_ acts, and the log shows `enemyTurnStart`.
- [ ] A friendly creature tagged _Summoned_ attacks hostile tokens, and the log shows `summonedCreatureTurnStart`.
- [ ] An untagged creature does nothing.
- [ ] It works on the first turn of a combat, and on the first turn of a new round.
- [ ] Rewinding a turn does nothing, and neither does moving forward again.
- [ ] Defeated and stunned creatures are skipped. So is everyone while the game is paused.
- [ ] With two GMs connected, each turn plays once, on one screen.

## Tags

- [ ] The robot button appears on actor sheets, token configuration and prototype token configuration, for GMs only.
- [ ] A token's tag overrides its actor's, including _No automation_.
- [ ] Choosing a specific attack is respected.
- [ ] With _Automatic_, a creature with no weapon uses every natural attack in a full attack.

## Approval

- [ ] **Do it** carries out the plan. **Skip** and closing the window leave the turn alone.
- [ ] The window closes by itself if the turn changes.
- [ ] Moving the target while the window is open brings up a new plan.
- [ ] Provoking a reach enemy names it in the window.
- [ ] With approval off, the creature acts at once.
- [ ] **End the turn automatically** moves on after acting, but not after **Skip**.

## Movement

- [ ] A creature walks around a wall, and goes through an open door but not a closed one.
- [ ] A Large creature with 10-foot reach attacks from two squares away, and does not enter a 5-foot corridor.
- [ ] The token ends exactly on the planned square, and attacks only after arriving.
- [ ] A creature out of reach uses a double move and stops as close as it can.
- [ ] Crossing a Region with behaviours still ends in the right place, or stops with a message.
- [ ] Planning takes under a second on a large scene with many walls.

## Levels and Wall Height

- [ ] A wall that ends below or above a creature does not block it.
- [ ] Creatures on another floor are not attacked and do not block.
- [ ] The rest of this list still works with both modules on.

## Failure

- [ ] With another scene in view, the module says so and leaves the turn alone.
- [ ] A creature with no melee attack gives a message and leaves the turn alone.
