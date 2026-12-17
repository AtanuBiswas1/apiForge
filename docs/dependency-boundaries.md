# Dependency Boundaries

APIForge enforces a strict Directed Acyclic Graph (DAG) across all workspace packages. Boundaries are verified statically via both ESLint (`eslint.config.mjs`) and the automated graph validator (`scripts/check-boundaries.mjs`).

## Allowed Dependency Matrix

| Package | Allowed Internal Dependencies | Forbidden |
| --- | --- | --- |
| `@apiforge/shared` | *(none)* | All `@apiforge/*` packages |
| `@apiforge/domain` | `@apiforge/shared` | Runtime, Storage, Engines, Apps, Services |
| `@apiforge/variable-engine` | `@apiforge/shared`, `@apiforge/domain` | Runtime, Storage, Auth, Apps, Services |
| `@apiforge/auth` | `@apiforge/shared`, `@apiforge/domain` | Runtime, Storage, Variable Engine, Apps, Services |
| `@apiforge/storage` | `@apiforge/shared`, `@apiforge/domain` | Runtime, Auth, Engines, Apps, Services |
| `@apiforge/test-engine` | `@apiforge/shared`, `@apiforge/domain` | Runtime, Storage, Auth, Apps, Services |
| `@apiforge/script-engine` | `@apiforge/shared`, `@apiforge/domain` | Runtime, Storage, Auth, Apps, Services |
| `@apiforge/openapi` | `@apiforge/shared`, `@apiforge/domain` | Runtime, Storage, Auth, Apps, Services |
| `@apiforge/runtime` | `@apiforge/shared`, `@apiforge/domain`, `@apiforge/variable-engine`, `@apiforge/auth` | Storage, Apps, Services |
| `@apiforge/web` | Core packages (`shared`, `domain`, `variable-engine`, `auth`, `runtime`, `storage`, `test-engine`) | Direct `fetch()`, Node/Electron APIs, other apps/services |
| `@apiforge/desktop` | Core packages (`shared`, `domain`, `variable-engine`, `auth`, `runtime`, `storage`, `test-engine`) | Other apps/services |
| `@apiforge/cli` | Core packages + `@apiforge/openapi` | Other apps/services |
| `@apiforge/api` | `@apiforge/shared`, `@apiforge/domain`, `@apiforge/storage` | Apps, other services |
| `@apiforge/mock-server` | `@apiforge/shared`, `@apiforge/domain`, `@apiforge/openapi` | Apps, other services |
| `@apiforge/monitoring` | `@apiforge/shared`, `@apiforge/domain`, `@apiforge/runtime` | Apps, other services |

## Enforcement Commands

- `yarn check:boundaries` — Validates `package.json` dependencies, checks source imports against the matrix, and rejects circular dependencies.
- `yarn lint` — Enforces `no-restricted-imports` per package and forbids `fetch` in `apps/web/src`.
- `yarn typecheck` — Verifies TypeScript project references (`tsc -b tsconfig.json`) in strict mode with `noExplicitAny`.
