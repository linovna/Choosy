const js = require("@eslint/js");
const reactHooks = require("eslint-plugin-react-hooks");
const tseslint = require("typescript-eslint");

module.exports = tseslint.config({ ignores: ["*.config.js", ".expo", "dist"] }, js.configs.recommended, tseslint.configs.recommended, reactHooks.configs.flat.recommended, {
  // An asset has no other way in.
  rules: { "@typescript-eslint/no-require-imports": "off" },
});
