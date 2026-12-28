import javascript from "@eslint/js";
import globals from "globals";

const foundryGlobals = {
  canvas: "readonly",
  CONST: "readonly",
  foundry: "readonly",
  game: "readonly",
  Hooks: "readonly",
  pf1: "readonly",
  ui: "readonly",
};

export default [
  { ignores: ["node_modules/", "coverage/"] },
  javascript.configs.recommended,
  {
    rules: {
      eqeqeq: "error",
      "no-var": "error",
      "prefer-const": "error",
      // Full names only. Foundry's own coordinate properties (x, y, i, j) are not affected.
      "id-length": ["error", { min: 2, properties: "never" }],
    },
  },
  {
    // The core rule: decision logic never touches Foundry, the browser or Node.
    // No globals are declared, so any use of one fails "no-undef".
    files: ["src/core/**/*.js"],
    languageOptions: { globals: {} },
    rules: {
      "no-restricted-imports": ["error", { patterns: ["**/foundry/**", "**/pathfinder1e/**", "node:*"] }],
      "no-restricted-globals": ["error", "globalThis"],
      "no-restricted-properties": ["error", { object: "Math", property: "random" }],
    },
  },
  {
    files: ["src/main.js", "src/foundry/**/*.js", "src/pathfinder1e/**/*.js"],
    languageOptions: { globals: { ...globals.browser, ...foundryGlobals } },
  },
  { files: ["scripts/**/*.js", "*.config.js"], languageOptions: { globals: globals.node } },
];
