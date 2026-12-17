# APIForge Architecture (Phase 0)

## 1. Architectural Philosophy

APIForge is structured as a layered, TypeScript-first monorepo where **UI shells**, **application orchestration**, **domain models**, **transport runtimes**, and **storage adapters** are strictly decoupled.

Core invariants:

1. **Transport-Agnostic Execution**: UI and application logic never call `fetch()` or Axios directly for user API requests. All requests flow through `RequestRuntime.execute()` (`@apiforge/runtime`), allowing `BrowserFetchRuntime`, `NodeHttpRuntime`, `ElectronRuntime`, or `MockRuntime` to be swapped without touching UI components.
2. **HTTP Status vs. Transport Error Separation**: HTTP `4xx` and `5xx` responses are normalized into valid `Response` objects (`@apiforge/domain`) so the response viewer and test engine can inspect them. Network, DNS, TLS, timeout, validation, and cancellation failures are returned via typed `ApiForgeError` values inside `Result<Response, ApiForgeError>`.
3. **Never Fabricate Metrics**: `ResponseTiming` exposes optional phase timings (`dnsMs`, `tcpMs`, `tlsMs`, `requestMs`, `ttfbMs`, `downloadMs`) and a required `totalMs`. Runtimes only populate phases actually observable by the transport.
4. **Secret Hygiene**: `SecretStore` (`@apiforge/storage`) separates secret material from plain workspace JSON, and `@apiforge/shared` provides `redactRecord` / `isSensitiveKey` to prevent leaking credentials into logs or snapshots.
5. **Sandboxed Extensibility**: Scripts (`@apiforge/script-engine`) and tests (`@apiforge/test-engine`) execute behind explicit interfaces designed for isolated sandboxes, never inside privileged desktop main processes.

## 2. High-Level Layer Diagram

```text
+-------------------------------------------------------------------+
| Presentation & Entrypoints: apps/web, apps/desktop, apps/cli      |
+-------------------------------------------------------------------+
                 |                      |                      |
                 v                      v                      v
+------------------------+  +---------------------+  +--------------+
| @apiforge/runtime      |  | @apiforge/storage   |  | @apiforge/   |
| - RequestRuntime       |  | - StorageAdapter    |  | test-engine  |
| - ExecutionPipeline    |  | - Repositories      |  | script-engine|
+------------------------+  | - SecretStore       |  | openapi      |
        |            |      +---------------------+  +--------------+
        v            v                 |                     |
+----------------+ +--------------+    |                     |
| @apiforge/     | | @apiforge/   |    |                     |
| variable-engine| | auth         |    |                     |
+----------------+ +--------------+    |                     |
        \                |             |                    /
         \               v             v                   /
          +-----------------------------------------------+
          | @apiforge/domain                              |
          | Request, Response, Collection, Environment,   |
          | Execution, HistoryEntry, Test, Script, ...    |
          +-----------------------------------------------+
                                 |
                                 v
          +-----------------------------------------------+
          | @apiforge/shared                              |
          | Branded IDs, Result<T, E>, JsonValue,         |
          | IsoTimestamp, Secret Redaction                |
          +-----------------------------------------------+
```

## 3. Request Execution Lifecycle

Every request execution follows a deterministic 10-stage `ExecutionPipeline` (`@apiforge/runtime`):

1. `validate-request` — Verify method, URL syntax, and settings.
2. `resolve-variables` — Resolve `{{variable}}` tokens across `local > environment > collection > global` scopes and emit diagnostics for unresolved or circular references.
3. `resolve-authentication` — Transform headers/query/cookies via `AuthStrategy` (`@apiforge/auth`).
4. `run-pre-request-script` — Execute optional pre-request script inside `ScriptEngine` sandbox.
5. `build-final-request` — Produce an immutable `NormalizedHttpRequest`.
6. `execute-transport` — Dispatch through `RequestRuntime.execute()`.
7. `parse-response` — Normalize headers, cookies, body (`empty | text | binary`), and byte sizes.
8. `collect-timing` — Record measured `ResponseTiming` without fabrication.
9. `run-post-response-tests` — Evaluate declarative assertions and test scripts via `TestEngine`.
10. `save-history` — Persist a bounded `HistoryEntry` (respecting `HistoryRetentionPolicy`) via `HistoryRepository`.

## 4. State Separation Strategy (Web & Desktop)

When UI layers are introduced in Phase 1+, state will remain split into four independent categories:

- **UI State**: active tab, sidebar collapse, modal state, panel sizes, theme.
- **Domain State**: normalized collections, folders, requests, environments, workspaces.
- **Execution State**: active request status, cancellation controllers, response, timing, test results.
- **Server State**: (Phase 11) remote workspaces, team membership, sync state via TanStack Query.
