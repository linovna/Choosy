const js = require("@eslint/js");
const reactHooks = require("eslint-plugin-react-hooks");
const tseslint = require("typescript-eslint");

module.exports = tseslint.config({ ignores: ["*.config.js", "modules", ".expo", "dist"] }, js.configs.recommended, tseslint.configs.recommended, reactHooks.configs.flat.recommended, {
  rules: {
    // An asset has no other way in.
    "@typescript-eslint/no-require-imports": "off",
    "no-restricted-properties": [
      "error",
      { property: "toSorted", message: "Hermes, the engine of the phones, does not have it: copy the list, then sort it." },
      ...["RelativeTimeFormat", "PluralRules", "ListFormat", "Segmenter"].map((property) => ({ object: "Intl", property, message: "Hermes, the engine of the phones, does not have it." })),
    ],
  },
});
