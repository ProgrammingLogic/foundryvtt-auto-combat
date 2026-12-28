# Lessons

- Read the installed source before trusting a method's name. `findMovementPath` does not find paths.
- Foundry's license page is only reachable from the machine running it. A cloud container cannot be licensed by
  someone elsewhere, so live tests need a machine the license holder can use directly.
- `pf1CreateActionUse` runs before `pf1` resets the attack to a full attack. Changing `shared.fullAttack` there has no
  effect, although it looks as if it should.
- `TokenDocument#move` can finish before the token arrives, because scene regions split a move into parts. Wait until
  `movement.state` is no longer `pending`.
- Use a token's `_source` for its position. The prepared position changes during animation.
- A fake Foundry around the real grid class was quick to write, and exercised the whole pipeline without a license.
  It proves the module's own logic, not that `pf1` and Foundry behave as their source suggests.
