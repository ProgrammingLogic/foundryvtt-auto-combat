/** Entry point. Registers settings and hooks, and nothing else. */
import { ENEMY_TURN_START, SUMMONED_CREATURE_TURN_START } from "./core/turn-events.js";
import { registerTagControls } from "./foundry/creature-tags.js";
import { registerSettings } from "./foundry/settings.js";
import { hookNameOf, registerTurnListener } from "./foundry/turn-listener.js";
import { playTurn } from "./foundry/turn-pipeline.js";

Hooks.once("init", () => {
  registerSettings();
  registerTagControls();
  registerTurnListener();
  Hooks.on(hookNameOf(ENEMY_TURN_START), playTurn);
  Hooks.on(hookNameOf(SUMMONED_CREATURE_TURN_START), playTurn);
});
