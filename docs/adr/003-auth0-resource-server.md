# ADR 003: Auth0 authorization server, Grimoire resource server

Status: accepted, implemented and deployed; initial authenticated ChatGPT acceptance completed on 2026-12-11, refresh token rotation acceptance pending. Supersedes the OAuth/Google/KV implementation choices in ADR 001 and the remediation direction in ADR 002, while preserving their evidence.

## Decision

Use one Auth0 tenant and predefined ChatGPT OAuth client. Retain one Worker, the official MCP SDK and jose. Remove workers-oauth-provider, Google callback/consent modules, runtime OAuth KV usage and token issuance. Preserve existing remote legacy bindings without consuming them. No legacy authentication fallback exists.

The previous provider had demonstrated HIGH code/state concurrency and refresh/revocation defects. Replacing storage could not repair its multi-operation state machine or previous-refresh policy. Moving the complete authorization-server responsibility to Auth0 removes the vulnerable local paths; it does not fix the original library or prove Auth0 internals.

No DO, OAuth database, proxy server, custom Auth0 Action or extra framework is required. No notebook storage yet. The Worker validates public-key JWTs directly. A pinned Auth0 subject replaces email mapping and custom enrollment.

## Tradeoffs

- Exact resource audience; no Google/ID-token acceptance.
- Granted mcp:read scope, with Auth0 API RBAC enabled; the broader permissions array is not a grant to this client.
- Maximum token age/lifetime 300 seconds bounds offline revocation delay; no distributed revocation store added.
- Cache keys only, never authorization decisions. Unknown-key cooldown 30 seconds can briefly reject a rotated key; cached keys can remain up to ten minutes, still subject to token expiry.
- Predefined client with exact callback minimizes registration surface. S256 discovery and resource-to-audience mapping are mandatory remote acceptance gates.
- No rate-limit infrastructure added for two synthetic reads. Quota exhaustion remains an availability risk.
- Future writes require separate scope and domain-level authorization before registration. The read gate is not a write framework.

Old source/tests are preserved as non-executable evidence. Current tests execute real JWT verification, actual Worker routing, parallel requests, remote-JWKS fetch behavior and SDK transport. Managed code replay/refresh consistency is delegated, not locally certified.

See [configuration](../authentication.md), [historical evidence](../history/oauth-kv-v02/README.md) and [deployment gates](../deployment.md).
