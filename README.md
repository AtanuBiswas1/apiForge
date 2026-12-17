# APIForge

**APIForge** is a TypeScript-first, extensible API development platform engineered for API debugging, testing, contract validation, and developer productivity.

## Implemented Phases (Phases 0 – 6 Verified)

- **Phase 0 — Architecture**: Yarn workspace monorepo (`apps/*`, `packages/*`, `services/*`), strict TypeScript project references, automated DAG dependency boundaries (`scripts/check-boundaries.mjs`), and typed domain models (`@apiforge/domain`, `@apiforge/shared`).
- **Phase 1 — MVP Request Client**: Transport-agnostic `BrowserFetchRuntime` (`@apiforge/runtime`), URL builder, JSON body validator, normalized multi-tab Zustand stores, keyboard shortcuts, Command Palette (`Ctrl/Cmd+K`), and Response Inspector (Pretty JSON tree, Raw, Preview, Headers, Cookies, measured Timing).
- **Phase 2 — Persistence**: `IndexedDBStorageAdapter` & `MemoryStorageAdapter` (`@apiforge/storage`), `CollectionManager` (workspaces, collections, nested folders, request save/duplicate/move), secret-redacted bounded `HistoryRepository`, and automatic tab session restoration.
- **Phase 3 — Environments & Variables**: `DefaultVariableResolver` (`@apiforge/variable-engine`) with `local > environment > collection > global` precedence, nested interpolation, circular/unresolved/malformed token diagnostics, `SecretStore` isolation, and live URL resolution preview.
- **Phase 4 — Authentication**: Strategy-pattern `DefaultAuthManager` (`@apiforge/auth`) supporting `none`, `inherit`, `bearer`, `basic`, `api-key` (header/query), and `oauth2`, with variable interpolation and secret redaction in snapshots.
- **Phase 5 — Testing & Collection Runner**: `DefaultTestEngine` (`@apiforge/test-engine`) with declarative assertions, JSONPath resolution, safe `expect()` assertion DSL, and sequential `runCollection` runner with exportable JSON reports.
- **Phase 6 — Import / Export & Contract Validation**: `parseCurlCommand` / `exportRequestToCurl`, APIForge JSON bundle export/import, Postman v2.1 collection importer, OpenAPI 3.x JSON parser, and deterministic `DefaultContractValidator` (`@apiforge/openapi`).

Phases 7–13 (Electron desktop runtime, WebSocket/GraphQL/Mock server, Workflows & Dependency Graph, optional AI assistant, Cloud sync, CLI, and Monitoring) are structured in [docs/roadmap.md](docs/roadmap.md) for subsequent milestones.

## Running Locally

```bash
# Start the web client dev server (from D:\Atanu\apiforge)
yarn dev

# Or preview the built production app
yarn build
yarn preview

# Run full verification suite (boundaries, typecheck, lint, tests, build)
yarn verify
```

## Documentation

- [Architecture](docs/architecture.md)
- [Dependency Boundaries](docs/dependency-boundaries.md)
- [Roadmap](docs/roadmap.md)
