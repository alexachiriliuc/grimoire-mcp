# Auth0 resource-server security review

Scope: current resource-server code and synthetic tests, supplemented by the controlled deployment/public smoke checks and operator acceptance recorded in [verification](verification.md). Remote credentials and personal identifiers are excluded from this report. Historical review snapshots are in history/oauth-kv-v02.

| Severity                      | Finding and evidence                                                                                       | Disposition                                                                                                                                                                 |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Critical                      | None identified in this local review                                                                       | Not a certification of Auth0 or deployment                                                                                                                                  |
| High, historical verified     | KV OAuth code/state replay and refresh/revocation races reproduced against provider 1.4.2                  | Old provider, callbacks, token endpoints and storage removed from runtime/dependencies; archive retained. Production now uses Auth0; archived implementation remains unsafe |
| Medium, known design limit    | An issued bearer JWT can be reused until expiration; refresh revocation is not immediate access revocation | Maximum token age/lifetime 300 seconds, exact audience/owner/scope; remote acceptance required                                                                              |
| Medium, residual availability | Public requests can consume Worker/Auth0 quotas; no distributed limiter                                    | No new paid resource or misleading in-memory control; review actual traffic before personal-data rollout                                                                    |
| Low, configuration risk       | Cached signing keys/unknown-key cooldown may delay key changes                                             | Cache ten minutes, unknown-key fetch cooldown 30 seconds, per-request JWT checks; failure denies access                                                                     |
| Informational                 | Initial ChatGPT tools accepted; managed lifecycle internals not independently certified                    | Refresh rotation acceptance remains pending                                                                                                                                 |

## Boundary review

Only health and protected-resource metadata are public. Every MCP method, including initialization/discovery, passes the same JWT/owner/scope gate. Unknown paths cannot invoke MCP. Former OAuth paths return 404; old credentials fail parsing or verification. JWT key URLs come only from configuration. Malformed claims, key fetch errors and missing config never allow access.

No token/body/identity logging or raw exception responses exist. Origin, host, content negotiation, method validation, strict schemas, size limits and cache/security headers remain. No shell, HTTP-fetch or database tool exists. The SDK owns protocol internals.

The runtime has no security-critical mutable OAuth state to race. Parallel-request tests prove separate owner authorization decisions with shared JWKS; concurrent legacy token requests cannot issue credentials. These tests do not prove Auth0's replay/refresh implementation. That trust is explicitly delegated.

Future writes remain absent. Registration of a write tool requires a distinct scope and authorization in shared application services, plus direct service-boundary regression tests. Current mcp:read must never become a blanket write gate.

## Repository/dependency limits

OAuth-provider dependency removed; only SDK, jose and zod remain at runtime. Lockfile pins the installed graph. Credential-pattern scanning covers trackable files with a limited pattern set; it does not prove absence of every possible secret or audit remote Git history. Ignored private files were not read. See verification.md for executed checks.

No unresolved verified Critical/High flaw was found in the reviewed resource-server paths. Controlled deployment, 24 production smoke tests, initial authenticated ChatGPT tool acceptance and manual Dashboard logging confirmation are complete. Refresh token rotation acceptance remains pending; this milestone does not certify managed OAuth internals or authorize personal-data storage or future writes.
