/**
 * The only place that reads and triggers pf1 attacks. Written against pf1 11.11.
 * See docs/research/pf1-api.md for where each fact comes from.
 */
import { ALL_NATURAL_ATTACKS, AUTOMATIC_ATTACK } from "../core/creature-tag.js";
import { TurnStoppedError, translate } from "../foundry/module-support.js";

const MELEE_RANGE_UNITS = new Set(["melee", "touch", "reach"]);

/**
 * An action's reach in feet, whatever units the world displays.
 *
 * @returns {{ minimum: number, maximum: number }}
 */
function readRange(action) {
  const toFeet = (distance) => pf1.utils.convertDistanceBack(distance ?? 0)[0];
  return {
    minimum: toFeet(action.getRange({ type: "min" })),
    maximum: toFeet(action.getRange({ type: "single" })),
  };
}

/**
 * Every usable melee attack: attack items first, then equipped weapons, each in sheet order. Each item counts
 * once, using its first melee action.
 *
 * @returns {{ choice: string, name: string, isNatural: boolean, isPrimary: boolean,
 *   range: { minimum: number, maximum: number }, use: { itemId: string, actionId: string, name: string } }[]}
 */
export function listMeleeAttacks(actor) {
  const inSheetOrder = (first, second) => first.sort - second.sort || (first.id < second.id ? -1 : 1);
  const items = [
    ...[...actor.items].filter((item) => item.type === "attack").sort(inSheetOrder),
    ...[...actor.items].filter((item) => item.type === "weapon").sort(inSheetOrder),
  ];
  return items.flatMap((item) => {
    if (!item.isActive) return [];
    const action = [...(item.actions ?? [])].find(
      ({ actionType, range }) => actionType === "mwak" && MELEE_RANGE_UNITS.has(range?.units),
    );
    if (!action) return [];
    return [
      {
        choice: `${item.id}.${action.id}`,
        name: item.name,
        isNatural: item.type === "attack" && item.subType === "natural",
        isPrimary: action.naturalAttack?.primary !== false,
        range: readRange(action),
        use: { itemId: item.id, actionId: action.id, name: item.name },
      },
    ];
  });
}

/**
 * Natural attacks together: a full attack uses them all, a single attack the first primary one. They share the
 * reach that all of them have.
 */
function combineNaturalAttacks(naturalAttacks) {
  const single = naturalAttacks.find(({ isPrimary }) => isPrimary) ?? naturalAttacks[0];
  return {
    kind: "melee",
    name: naturalAttacks.map(({ name }) => name).join(", "),
    range: {
      minimum: Math.max(...naturalAttacks.map(({ range }) => range.minimum)),
      maximum: Math.min(...naturalAttacks.map(({ range }) => range.maximum)),
    },
    fullAttack: naturalAttacks.map(({ use }) => use),
    singleAttack: [single.use],
  };
}

const routineOf = ({ name, range, use }) => ({
  kind: "melee",
  name,
  range,
  fullAttack: [use],
  singleAttack: [use],
});

/**
 * Picks the attack a creature uses: the GM's choice if there is one, else the first melee weapon attack, else all
 * natural attacks.
 *
 * @param {string} [choice]    From the creature's tag.
 * @returns {import("../core/battlefield-snapshot.js").AttackRoutine}
 */
export function chooseMeleeRoutine(actor, choice = AUTOMATIC_ATTACK) {
  const attacks = listMeleeAttacks(actor);
  const naturalAttacks = attacks.filter(({ isNatural }) => isNatural);

  let routine = null;
  if (choice === ALL_NATURAL_ATTACKS) {
    if (naturalAttacks.length) routine = combineNaturalAttacks(naturalAttacks);
  } else if (choice === AUTOMATIC_ATTACK) {
    const weaponAttack = attacks.find(({ isNatural }) => !isNatural);
    if (weaponAttack) routine = routineOf(weaponAttack);
    else if (naturalAttacks.length) routine = combineNaturalAttacks(naturalAttacks);
  } else {
    const chosen = attacks.find((attack) => attack.choice === choice);
    if (!chosen) throw new TurnStoppedError(translate("stopped.chosenAttackMissing"));
    routine = routineOf(chosen);
  }

  if (!routine) throw new TurnStoppedError(translate("stopped.noMeleeAttack"));
  if (routine.range.maximum <= 0) throw new TurnStoppedError(translate("stopped.noReach"));
  return routine;
}

/**
 * Makes one attack without the attack dialog. Results go to chat, where the GM applies damage.
 *
 * @param {TokenDocument} attacker
 * @param {Token} target
 * @param {{ itemId: string, actionId: string, name: string }} use
 * @param {"full" | "single"} type
 */
export async function makeAttack(attacker, target, use, type) {
  const item = attacker.actor?.items.get(use.itemId);
  if (!item) throw new TurnStoppedError(translate("stopped.attackFailed", { attack: use.name }));

  // pf1 reads the user's targets, and may clear them after every attack.
  target.setTarget(true, { releaseOthers: true });

  const options = {};
  let isPrepared = type === "full";
  // pf1 always makes a full attack when its dialog is skipped. This changes that for this one use only:
  // `useOptions` is the same object passed in below, so nobody else's attack is affected.
  const hookId = Hooks.on("pf1CreateActionUse", (actionUse) => {
    if (type !== "single" || actionUse.shared?.useOptions !== options) return;
    const alterRollData = actionUse.alterRollData;
    actionUse.alterRollData = function (formData = {}) {
      formData.fullAttack = false;
      return alterRollData.call(this, formData);
    };
    isPrepared = true;
  });

  let result;
  try {
    result = await item.use({ actionId: use.actionId, token: attacker, skipDialog: true, options });
  } finally {
    Hooks.off("pf1CreateActionUse", hookId);
  }
  if (!result || result.err) {
    throw new TurnStoppedError(translate("stopped.attackFailed", { attack: use.name }));
  }
  if (!isPrepared) throw new Error("pf1 did not announce the attack, so a full attack may have been made.");
}
