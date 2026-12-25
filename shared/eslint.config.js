import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(js.configs.recommended, tseslint.configs.recommended, reactHooks.configs.flat.recommended, {
  files: ["src/**/*.ts"],
  ignores: ["src/**/*.test.ts"],
  rules: {
    // The types refuse what only a browser has (tsconfig.json), but not a library that needs one.
    "no-restricted-imports": ["error", { patterns: [{ regex: "^(?!\\.{1,2}/|react$|@tanstack/react-query$)", message: "The shared code runs in every app: a library that all of them have, or nothing." }] }],
  },
});
