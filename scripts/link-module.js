/** Symlinks this checkout into the Foundry user data folder named by FOUNDRY_USER_DATA. */
import { lstatSync, mkdirSync, readlinkSync, symlinkSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const userDataFolder = process.env.FOUNDRY_USER_DATA;
if (!userDataFolder) {
  console.error("Set FOUNDRY_USER_DATA to the Foundry user data folder (the one that contains Data/).");
  process.exit(1);
}

const projectFolder = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const modulesFolder = join(userDataFolder, "Data", "modules");
const linkPath = join(modulesFolder, "foundryvtt-auto-combat");
const existing = lstatSync(linkPath, { throwIfNoEntry: false });

if (existing?.isSymbolicLink() && resolve(modulesFolder, readlinkSync(linkPath)) === projectFolder) {
  console.log(`Already linked: ${linkPath}`);
} else if (existing) {
  console.error(`${linkPath} already exists and is not a link to this checkout. Nothing was changed.`);
  process.exit(1);
} else {
  mkdirSync(modulesFolder, { recursive: true });
  symlinkSync(projectFolder, linkPath, process.platform === "win32" ? "junction" : "dir");
  console.log(`Linked ${linkPath} -> ${projectFolder}`);
}
