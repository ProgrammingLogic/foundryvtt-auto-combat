import { MODULE_ID } from "./module-support.js";

const SETTING_DEFAULTS = {
  automationEnabled: false,
  requireApproval: true,
  endTurnAutomatically: false,
  debugLogging: false,
};

export function registerSettings() {
  for (const [key, defaultValue] of Object.entries(SETTING_DEFAULTS)) {
    game.settings.register(MODULE_ID, key, {
      name: `${MODULE_ID}.settings.${key}.name`,
      hint: `${MODULE_ID}.settings.${key}.hint`,
      scope: "world",
      config: true,
      type: Boolean,
      default: defaultValue,
    });
  }
}

/** @param {keyof typeof SETTING_DEFAULTS} key */
export function getSetting(key) {
  return game.settings.get(MODULE_ID, key);
}
