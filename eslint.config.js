import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["dist/**", "build/**", "docs/assets/**", "node_modules/**"] },
  js.configs.recommended,
  { languageOptions: { ecmaVersion: 2023, sourceType: "module", globals: { ...globals.browser } } },
  { files: ["tests/**/*.js", "vite.config.js", "vitest.e2e.config.js", "vitest.visual.config.js", "eslint.config.js"], languageOptions: { globals: { ...globals.browser, ...globals.node } } },
  { rules: { "no-unused-vars": ["error", { argsIgnorePattern: "^_" }] } },
];
