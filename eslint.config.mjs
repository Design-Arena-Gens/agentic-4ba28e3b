import js from "@eslint/js";
import nextPlugin from "@next/eslint-plugin-next";
import reactPlugin from "eslint-plugin-react";
import reactHooksPlugin from "eslint-plugin-react-hooks";
import jsxA11yPlugin from "eslint-plugin-jsx-a11y";
import globals from "globals";
import tseslint from "typescript-eslint";

const tsFiles = ["**/*.ts", "**/*.tsx", "**/*.mts", "**/*.cts"];

const tsConfigs = tseslint.configs.recommendedTypeChecked.map((config) => ({
  ...config,
  files: tsFiles,
  languageOptions: {
    ...config.languageOptions,
    parserOptions: {
      ...config.languageOptions?.parserOptions,
      project: ["./tsconfig.json"],
      tsconfigRootDir: import.meta.dirname
    }
  }
}));

export default [
  {
    ignores: ["node_modules", ".next", "dist"]
  },
  js.configs.recommended,
  ...tsConfigs,
  nextPlugin.configs["core-web-vitals"],
  reactPlugin.configs.flat.recommended,
  jsxA11yPlugin.flatConfigs.recommended,
  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node
      },
      sourceType: "module"
    },
    plugins: {
      "react-hooks": reactHooksPlugin
    },
    rules: {
      ...reactHooksPlugin.configs.recommended.rules,
      "react/function-component-definition": "off",
      "react/react-in-jsx-scope": "off",
      "react/jsx-uses-react": "off"
    }
  },
  {
    settings: {
      react: {
        version: "detect"
      }
    }
  }
];
