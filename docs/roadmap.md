# Roadmap

Not built, and how each would fit in.

| Idea                    | How it would plug in                                                                                                              |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Ranged tactics          | A strategy using attack routines of a new `ranged` kind, which `attack-adapter.js` would supply                                   |
| Targeting casters       | A strategy that picks a different target, with the snapshot noting who casts spells                                               |
| Spells                  | A new kind of action, with an adapter beside `attack-adapter.js` to cast it                                                       |
| Charging                | A new movement type in `legality.js`, proposed by strategies with its own base weight                                             |
| Flanking                | A consideration giving a bonus to squares opposite an ally                                                                        |
| Combat maneuvers        | More attack routines, proposed as their own kinds of action                                                                       |
| Special abilities       | Attack routines or actions read from feature items                                                                                |
| Group tactics           | A consideration that reads allies' positions, or a plan shared between turns                                                      |
| AI language models      | A strategy whose proposals come from a model. Legality checks still apply. It would need an asynchronous step before the decision |
| Difficult terrain       | A cost for each square in the snapshot, used by the route search                                                                  |
| Foundry 14 and `pf1` 12 | See [newer-versions.md](research/newer-versions.md)                                                                               |
