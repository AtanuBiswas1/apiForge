import { defineConfig } from 'eslint/config';
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const INTERNAL_PACKAGES = [
  '@apiforge/shared',
  '@apiforge/domain',
  '@apiforge/variable-engine',
  '@apiforge/auth',
  '@apiforge/runtime',
  '@apiforge/storage',
  '@apiforge/test-engine',
  '@apiforge/script-engine',
  '@apiforge/openapi',
  '@apiforge/web',
  '@apiforge/desktop',
  '@apiforge/cli',
  '@apiforge/api',
  '@apiforge/mock-server',
  '@apiforge/monitoring',
];

function forbidPackages(allowed) {
  const blocked = INTERNAL_PACKAGES.filter((pkg) => !allowed.includes(pkg));
  return [
    'error',
    {
      paths: blocked.map((name) => ({
        name,
        message: `Dependency boundary violation: "${name}" is not allowed in this package.`,
      })),
    },
  ];
}

export default defineConfig(
  {
    ignores: ['**/dist/**', '**/node_modules/**', '**/coverage/**', '**/*.d.ts'],
  },
  {
    files: ['**/*.mjs'],
    ...js.configs.recommended,
    languageOptions: {
      globals: {
        console: 'readonly',
        process: 'readonly',
      },
    },
  },
  {
    files: [
      'packages/*/src/**/*.{ts,tsx}',
      'apps/*/src/**/*.{ts,tsx}',
      'services/*/src/**/*.{ts,tsx}',
      'tests/**/*.{ts,tsx}',
    ],
    extends: [js.configs.recommended, ...tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: ['packages/shared/src/**/*.ts'],
    rules: {
      'no-restricted-imports': forbidPackages([]),
    },
  },
  {
    files: ['packages/domain/src/**/*.ts'],
    rules: {
      'no-restricted-imports': forbidPackages(['@apiforge/shared']),
    },
  },
  {
    files: [
      'packages/variable-engine/src/**/*.ts',
      'packages/auth/src/**/*.ts',
      'packages/storage/src/**/*.ts',
      'packages/test-engine/src/**/*.ts',
      'packages/script-engine/src/**/*.ts',
      'packages/openapi/src/**/*.ts',
    ],
    rules: {
      'no-restricted-imports': forbidPackages(['@apiforge/shared', '@apiforge/domain']),
    },
  },
  {
    files: ['packages/runtime/src/**/*.ts'],
    rules: {
      'no-restricted-imports': forbidPackages([
        '@apiforge/shared',
        '@apiforge/domain',
        '@apiforge/variable-engine',
        '@apiforge/auth',
      ]),
    },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': [
        'error',
        {
          name: 'fetch',
          message:
            'UI and web app modules must not call fetch() directly; use RequestRuntime from @apiforge/runtime.',
        },
      ],
    },
  },
);
