// ESLint: ловим настоящие ошибки (необъявленные переменные, недостижимый код, дубли ключей),
// а не стиль — код плотный намеренно.
import js from '@eslint/js';
import globals from 'globals';

export default [
  {ignores: ['dist/**', 'node_modules/**', 'playwright-report/**', 'test-results/**', 'assets/vendor/**', 'coverage/**', 'native-ios/App/Resources/**', 'native-ios/Resources/**', 'native-ios/.build/**', 'native-ios/build/**', 'mobile/www/**', 'mobile/android/**', 'mobile/ios/**']},
  js.configs.recommended,
  {
    files: ['assets/js/**/*.js'],
    languageOptions: {ecmaVersion: 2023, sourceType: 'module', globals: {...globals.browser}},
  },
  {
    files: ['scripts/**/*.{js,mjs}', 'mobile/*.mjs', 'native-ios/**/*.{js,mjs}', 'tests/**/*.js', '*.config.js'],
    languageOptions: {ecmaVersion: 2023, sourceType: 'module', globals: {...globals.node, ...globals.browser}},
  },
  // Playwright требует пустую деструктуризацию ({}, info) в хуках
  {files: ['tests/e2e/**/*.js'], rules: {'no-empty-pattern': 'off'}},
  {files: ['**/*.cjs'], languageOptions: {sourceType: 'commonjs', globals: {...globals.node, ...globals.browser}}},
  {
    rules: {
      'no-unused-vars': ['error', {args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_', ignoreRestSiblings: true}],
      'no-empty': ['error', {allowEmptyCatch: true}],
      // правило из рекомендаций ESLint 10 — включено заранее, чтобы обновление ESLint проходило без правок
      'no-useless-assignment': 'error',
    },
  },
];
