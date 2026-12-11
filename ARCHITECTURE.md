# Architecture

One Worker serves MCP; Auth0 is the managed authorization server.

```mermaid
flowchart LR
  Owner --> ChatGPT
  ChatGPT -->|Authorization code + PKCE| Auth0
  ChatGPT -->|Access JWT| Worker["Worker /mcp"]
  Worker -->|Cached public JWKS| Auth0
  Worker --> SDK["Official MCP SDK"]
  SDK --> Tools["ping / read_note"]
```

The Worker never handles login callbacks, authorization codes, refresh or Google tokens. It verifies JWTs before all MCP operations, including initialization/discovery. Owner identity is an exact configured Auth0 subject, not email. A non-empty string `kid` is required before JWKS resolution; malformed key identifiers receive 401, while JWKS infrastructure failures and duplicate matching key identifiers remain 503.

## Boundaries

- `src/index.ts`: routing, metadata, auth-before-MCP, sanitized failures.
- `src/auth/access-token.ts`: JWT verification and owner/scope checks.
- `src/config/env.ts`: fail-closed configuration.
- `src/mcp/server.ts`: SDK lifecycle and synthetic tools with strict schemas.
- `src/security/http.ts`: body/header protections.

Public routes are GET health and protected-resource metadata only. Former OAuth endpoints return 404. Key caching never caches user authorization. Runtime code uses no KV/DO/D1/R2 or persistent token/session storage. Legacy Google secrets, ALLOWED_EMAIL and OAUTH_KV remain in production for preservation only; the current code does not consume them.

Authenticated ChatGPT access and both synthetic tools have passed operator acceptance; public production checks passed 24/24. Refresh token rotation remains a separate pending acceptance test owned by the Auth0/client integration. See [verification](docs/verification.md).

## Later increments, not implemented

Add one D1 database and small shared application services for notebooks/pages. MCP and the future iPad API must call the same services. Every write needs owner and distinct write-scope checks in the service; read scope and tool hints cannot authorize writes. Test direct service calls as well as transport routes.

Use stable IDs, structured content, explicit operations, optimistic version checks, idempotency and minimal revisions. Destructive changes require approval. Keep handwriting as an independent non-destructive layer; do not expose generic SQL/shell/HTTP tools.

A future SwiftUI/PencilKit client needs local persistence, offline editing, incremental synchronization and conflict recovery. Start with simple version-based synchronization; do not choose CRDTs prematurely. Add R2 only for actual binary assets.

[ADR 003](docs/adr/003-auth0-resource-server.md) supersedes the OAuth implementation. [ADR 002](docs/adr/002-oauth-consistency-blocker.md) retains historical security evidence.
