# Decisions

## From the project owner

- **Attack choice:** the first available melee weapon attack, else all natural attacks. The GM can choose another when
  tagging a creature.
- **Out of reach:** this strategy uses a double move. Other strategies may do something else, such as attack at range,
  so the double move belongs to the strategy and not the engine.
- **Other people will install this**, so the documentation assumes no knowledge of the project.
- **Live testing** happens later, on the owner's computer.

## Changes to the original design

| Change                                                                                                  | Why                                                      |
| ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| The core has its own route search                                                                       | Foundry's `findMovementPath` does not route around walls |
| `legality.js` is separate from the engine                                                               | Strategies cannot skip the rules, and tests can prove it |
| `turn-pipeline.js` was added                                                                            | One place runs both events and handles errors            |
| `creature-reader.js` was added                                                                          | Keeps `pf1` conditions and speeds away from attack code  |
| A `singleAttackInPlace` action, weighted 70                                                             | Staggered creatures cannot make a full attack            |
| Turn events are Foundry hooks, `foundryvtt-auto-combat.enemyTurnStart` and `.summonedCreatureTurnStart` | Other modules can listen too                             |
| A token can be tagged _No automation_                                                                   | Lets one token opt out when its actor is tagged          |

## Simplifications of the rules

**Attacks of opportunity** are predicted, and the GM resolves them.

- Every enemy in the combat that can act threatens with all of its usable melee attacks. Attacks already used this
  round, Combat Reflexes, cover, invisibility and Acrobatics are ignored.
- Flat-footed creatures do not threaten.
- Leaving any threatened square counts once per enemy. A large creature is threatened if any of its squares is.
- The withdraw action is not used.

**Movement**

- Creatures stay at their current elevation. They do not use stairs, climb, or fly up and down.
- Difficult terrain is ignored when planning.
- There is no squeezing: a creature needs a gap as wide as itself.
- Allies can be walked past. Everyone else blocks the way, including neutral creatures.
- Prone and grappled creatures attack from where they are, or do nothing.
- Entangled, blinded and exhausted creatures move at half speed. `pf1` does not reduce it itself.

**Attacks**

- Natural attacks used together share the shortest reach among them.
- A weapon is never combined with natural attacks in one full attack.
- Creatures with no reach (Tiny and smaller, without a reach weapon) are left to the GM.
- A wall between attacker and target blocks the attack if it would block movement.

**Targets**

- Only creatures in the combat are attacked. Bystanders only get in the way.
- Dead, dying, unconscious and defeated creatures are not attacked, and neither block nor threaten.
- Tokens hidden by the GM are ignored completely, so a plan cannot reveal them.
- Confused, frightened, panicked and pinned creatures are left to the GM.

## Behaviour to know about

- Turns are remembered until the GM reloads the page.
- A turn that starts while the game is paused is not played after unpausing.
- Moving closer while provoking from two or more enemies scores below doing nothing, so the creature stands still.
- The search covers 4,000 squares. Enemies beyond that are approached in a straight line.
