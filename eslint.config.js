import tseslint from "typescript-eslint";

export default [
  { ignores: ["dist/**", "node_modules/**", "twiggy_genie_v1/**"] },
  {
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: { parser: tseslint.parser, parserOptions: { ecmaVersion: "latest", sourceType: "module", ecmaFeatures: { jsx: true } } },
    rules: {},
  },
];
