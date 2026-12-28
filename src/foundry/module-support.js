/** Small helpers shared by the Foundry side of the module. */
export const MODULE_ID = "foundryvtt-auto-combat";

/** Stops a turn for a reason the GM should read, rather than because of a bug. */
export class TurnStoppedError extends Error {}

/**
 * @param {string} key    Below the module's section of the language file.
 * @param {Record<string, unknown>} [values]
 * @returns {string}
 */
export function translate(key, values) {
  const fullKey = `${MODULE_ID}.${key}`;
  return values ? game.i18n.format(fullKey, values) : game.i18n.localize(fullKey);
}

export function debugLog(...details) {
  if (game.settings.get(MODULE_ID, "debugLogging")) console.log(`${MODULE_ID} |`, ...details);
}
