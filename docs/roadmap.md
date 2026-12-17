# APIForge Implementation Roadmap

Each phase keeps the repository runnable, strictly typed, linted, and tested before advancing.

## Phase 0 — Architecture (Current)
- Monorepo workspace structure (`apps/*`, `packages/*`, `services/*`, `docs/`, `tests/`)
- Strict TypeScript configuration, ESLint boundaries, Prettier, Vitest
- Core domain models (`@apiforge/domain`) and shared primitives (`@apiforge/shared`)
- Core contracts: `RequestRuntime`, `Response`, `StorageAdapter`, `VariableResolver`, `AuthStrategy`/`AuthManager`, `TestEngine`, `ScriptEngine`, `OpenAPIParser`
- Architecture, dependency boundary, and roadmap documentation

## Phase 1 — MVP Request Client
- Implement `BrowserFetchRuntime` in `@apiforge/runtime`
- Implement URL builder, request validation, and response normalization
- Scaffold React + Vite + Tailwind + Zustand normalized tab state in `apps/web`
- Request builder (tabs, method, URL, query params, headers, JSON body, Send/Cancel)
- Response viewer (status, timing, size, Pretty/Raw JSON, headers, actionable error states)

## Phase 2 — Persistence
- Implement `IndexedDBStorageAdapter` in `@apiforge/storage`
- Request save/update/duplicate, collections, nested folders
- Bounded execution history with retention policy and replay/restore
- Tab state restoration across restarts

## Phase 3 — Environments & Variables
- Implement `VariableResolver` in `@apiforge/variable-engine` (`local > environment > collection > global`)
- Circular reference, unresolved variable, and malformed token detection
- Environment switcher UI and visual variable inspection (resolved vs. unresolved)
- `SecretStore` integration with redaction guarantees

## Phase 4 — Authentication
- Implement `AuthManager` and strategies (`NoAuth`, `BearerAuth`, `BasicAuth`, `ApiKeyAuth`, `OAuth2` foundation)
- Inheritance resolution (`inherit` from folder/collection)
- Authentication editor UI

## Phase 5 — Testing & Collection Runner
- Implement assertion evaluator and sandboxed test runner in `@apiforge/test-engine`
- Implement sequential Collection Runner with iteration & summary reporting
- Test results viewer and exportable run reports

## Phase 6 — Import / Export
- Dedicated cURL parser + extensive unit tests
- APIForge JSON format import/export
- Postman v2.1 collection importer
- OpenAPI 3.x parser to collections/requests

## Phase 7 — Desktop (Electron)
- Implement `NodeHttpRuntime` / `ElectronRuntime` with full timing phase telemetry (`DNS`, `TCP`, `TLS`, `TTFB`, `Download`)
- Secure IPC bridge (contextIsolation, no Node APIs in renderer)
- SQLite storage adapter + OS-backed secret storage

## Phase 8 — Advanced APIs & Contracts
- WebSocket client & GraphQL editor
- Local mock server (`services/mock-server`)
- Deterministic OpenAPI response contract validator

## Phase 9 — Workflows & Dependency Graph
- Multi-step request chaining (`Login -> Get User -> Create Order`)
- Response value extraction and automatic dependency graph visualization
- Execution diff debugger (compare previous pass vs. current fail)

## Phase 10 — Optional AI Layer
- Failure root-cause analysis (with explicit schema/request evidence; never silent edits)
- Schema-driven test case suggestions (user-approved)
- Verified vs. AI-generated documentation separation

## Phase 11 — Cloud & Team Collaboration
- Node.js/Fastify + PostgreSQL backend (`services/api`)
- Workspaces, RBAC (`Owner`, `Admin`, `Editor`, `Viewer`), audit logs, sync

## Phase 12 — CLI & CI/CD
- `apiforge run` and `apiforge test` reusing `@apiforge/runtime` and `@apiforge/test-engine`
- Git-native `.apiforge/` storage adapter & CI/CD report outputs

## Phase 13 — Monitoring
- Scheduled health checks, latency tracking, and real uptime reporting (`services/monitoring`)
