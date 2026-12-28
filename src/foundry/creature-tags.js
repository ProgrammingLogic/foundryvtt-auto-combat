/** Stores tags as flags, and adds the GM's control for editing them to actor and token sheets. */
import { ALL_NATURAL_ATTACKS, AUTOMATIC_ATTACK, DEFAULT_STRATEGY, resolveTag } from "../core/creature-tag.js";
import { listStrategies } from "../core/strategy-registry.js";
import { listMeleeAttacks } from "../pathfinder1e/attack-adapter.js";
import { isCreature } from "../pathfinder1e/creature-reader.js";
import { MODULE_ID, translate } from "./module-support.js";

const TAG_FLAG = "tag";
const INHERIT = "inherit";

/** An unlinked token's actor is a copy, so its tag comes from the actor in the sidebar. */
const baseActorOf = (tokenDocument) => tokenDocument.baseActor ?? tokenDocument.actor;

/** @returns {import("../core/creature-tag.js").CreatureTag | null} */
export function readTag(tokenDocument) {
  return resolveTag(
    tokenDocument.getFlag(MODULE_ID, TAG_FLAG),
    baseActorOf(tokenDocument)?.getFlag(MODULE_ID, TAG_FLAG),
  );
}

function createSelect(name, choices, selected) {
  const select = document.createElement("select");
  select.name = name;
  for (const { value, label } of choices) select.add(new Option(label, value, false, value === selected));
  const group = document.createElement("div");
  group.className = "form-group";
  const label = document.createElement("label");
  label.textContent = translate(`tag.${name}`);
  const fields = document.createElement("div");
  fields.className = "form-fields";
  fields.append(select);
  group.append(label, fields);
  return group;
}

/**
 * @param {Actor | TokenDocument} document    Where the tag is stored.
 * @param {Actor} actor                       Whose attacks to offer.
 */
async function editTag(document, actor) {
  const isToken = document.documentName === "Token";
  const stored = document.getFlag(MODULE_ID, TAG_FLAG);
  const attacks = listMeleeAttacks(actor);
  const attackChoices = [
    { value: AUTOMATIC_ATTACK, label: translate("tag.automaticAttack") },
    ...(attacks.some(({ isNatural }) => isNatural)
      ? [{ value: ALL_NATURAL_ATTACKS, label: translate("tag.allNaturalAttacks") }]
      : []),
    ...attacks.map(({ choice, name }) => ({ value: choice, label: name })),
  ];
  if (stored?.attack && !attackChoices.some(({ value }) => value === stored.attack)) {
    attackChoices.push({ value: stored.attack, label: translate("tag.missingAttack") });
  }

  const content = globalThis.document.createElement("div");
  content.append(
    createSelect(
      "role",
      [
        ...(isToken ? [{ value: INHERIT, label: translate("tag.inherit") }] : []),
        { value: "none", label: translate("tag.none") },
        { value: "enemy", label: translate("tag.enemy") },
        { value: "summoned", label: translate("tag.summoned") },
      ],
      stored?.role ?? (isToken ? INHERIT : "none"),
    ),
    createSelect(
      "strategy",
      listStrategies().map(({ id, name }) => ({ value: id, label: name })),
      stored?.strategy ?? DEFAULT_STRATEGY,
    ),
    createSelect("attack", attackChoices, stored?.attack ?? AUTOMATIC_ATTACK),
  );

  const answer = await foundry.applications.api.DialogV2.input({
    window: { title: translate("tag.title", { creature: document.name }) },
    content,
    ok: { label: translate("tag.save") },
    rejectClose: false,
  });
  if (!answer) return;

  if (answer.role === INHERIT || (answer.role === "none" && !isToken)) {
    if (stored) await document.unsetFlag(MODULE_ID, TAG_FLAG);
  } else if (answer.role === "none") {
    // Remove first: setting a flag merges, which would keep the old strategy and attack.
    if (stored) await document.unsetFlag(MODULE_ID, TAG_FLAG);
    await document.setFlag(MODULE_ID, TAG_FLAG, { role: "none" });
  } else {
    await document.setFlag(MODULE_ID, TAG_FLAG, {
      role: answer.role,
      strategy: answer.strategy,
      attack: answer.attack,
    });
  }
}

function openEditor(document, actor) {
  editTag(document, actor).catch((error) => {
    console.error(error);
    ui.notifications.error(translate("tag.failed"));
  });
}

export function registerTagControls() {
  // pf1 11 actor sheets are the older kind of application.
  Hooks.on("getActorSheetHeaderButtons", (sheet, buttons) => {
    if (!game.user.isGM || !isCreature(sheet.actor) || sheet.actor.pack) return;
    buttons.unshift({
      label: translate("tag.button"),
      class: "auto-combat-tag",
      icon: "fa-solid fa-robot",
      // A sheet opened from an unlinked token belongs to that token alone.
      onclick: () => openEditor(sheet.actor.isToken ? sheet.actor.token : sheet.actor, sheet.actor),
    });
  });

  const addTokenControl = (getDocument) => (application, controls) => {
    const actor = application.actor;
    if (!game.user.isGM || !isCreature(actor)) return;
    controls.push({
      label: `${MODULE_ID}.tag.button`,
      icon: "fa-solid fa-robot",
      action: "autoCombatTag",
      onClick: () => openEditor(getDocument(application), actor),
    });
  };
  Hooks.on(
    "getHeaderControlsTokenConfig",
    addTokenControl((application) => application.document),
  );
  // Prototype token settings belong to the actor, so they edit the actor's tag.
  Hooks.on(
    "getHeaderControlsPrototypeTokenConfig",
    addTokenControl((application) => application.actor),
  );
}
