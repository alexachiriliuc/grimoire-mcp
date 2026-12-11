# Security policy

The current v0.2 Auth0 resource-server implementation is the maintained authenticated MVP, deployed and accepted for its two synthetic read-only tools. No tagged release has been published and this is not a security certification. Refresh token rotation acceptance remains pending. The former KV OAuth implementation is unsupported and must not be deployed.

Report vulnerabilities privately through the repository's GitHub private vulnerability reporting channel if enabled. Otherwise contact a maintainer privately before disclosing details; do not open a public issue with credentials or exploit data. No security mailbox or enabled GitHub feature is assumed.

## Controls and assumptions

Auth0 is the trusted authorization server. The Worker independently checks signed access tokens, issuer, resource audience, expiry, exact owner and granted scope. It accepts no Google tokens, client ID tokens, anonymous MCP or legacy tokens. No OAuth code/state/refresh storage remains.

Use Workers Secrets and ignored local files; never commit private configuration, credentials or personal content. No application logging is enabled. On 2026-12-11 the operator confirmed in Cloudflare Dashboard that Logs, Traces and Issues are disabled, with no export destinations. API observability fields were absent/null, so the API alone did not establish this. Recheck platform-level logging after configuration changes, including query parameters and authorization headers; this confirmation does not cover Auth0 or ChatGPT log retention.

Offline JWT verification permits a stolen access token until expiry (maximum 300 seconds). Grant revocation does not instantly revoke issued JWTs. Auth0 admin-account compromise can undermine identity/permissions; protect that account. Public resource metadata is intentional.

No distributed rate limiter or durable audit log exists. Quota exhaustion remains an availability risk. ChatGPT connection, Auth0 consent and authenticated tool calls passed operator acceptance; managed OAuth internals are not independently certified, and refresh rotation/reuse behavior remains unverified.

Historical HIGH findings are retained in [ADR 002](docs/adr/002-oauth-consistency-blocker.md) and the [archive](docs/history/oauth-kv-v02/README.md). They are removed from the current runtime by replacing the authorization server, not fixed in the old library. Never roll back to that implementation.

Before personal data or future writes, complete [deployment acceptance](docs/deployment.md). Writes also need explicit domain permissions, concurrency/revision protection and human approval for destructive operations.
