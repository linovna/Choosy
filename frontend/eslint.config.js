import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist"] },
  js.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  { languageOptions: { globals: globals.browser } },
  // French has narrow spaces that no line breaks, before ":" or "?".
  { files: ["src/pages/*-french.tsx"], rules: { "no-irregular-whitespace": ["error", { skipJSXText: true }] } },
);
