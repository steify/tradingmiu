/* lint do compilador (npm run compiler:lint). A formatação é conferida à parte, com npm run compiler:format:check */
import ts from '@typescript-eslint/eslint-plugin';

export default [
  ...ts.configs['flat/recommended'].map((c) => ({ ...c, files: ['compiler/src/**/*.ts'] })),
  {
    files: ['compiler/src/**/*.ts'],
    languageOptions: { sourceType: 'module' },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-require-imports': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
];
