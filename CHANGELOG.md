# Changelog

## 0.2.0 — authenticated MVP accepted, first commit pending

On 2026-12-11 the operator confirmed the Auth0-backed ChatGPT connection, consent, authenticated ping and the synthetic read_note. The controlled JWT-fix deployment passed 24 production smoke tests, preserving all seven existing bindings. Local verification passed 94 automated tests and 19 workerd checks. Dashboard Logs, Traces and Issues were manually confirmed disabled, with no export destinations. Refresh token rotation acceptance remains pending. No release/tag is published by this record.

The following entries retain implementation history; their earlier local-only status is superseded by this acceptance record.

## JWT key selection fix — deployed

Require a non-empty string `kid` before JWT verification, returning 401 for malformed key identifiers without fetching JWKS. Preserve signature/claim/owner/scope validation and 503 for JWKS infrastructure failures or duplicate matching keys. Add multi-key JWKS, actual timeout and local workerd regression coverage. No dependencies or architecture changes.

## Controlled deployment preflight — implementation history

Added an identifier-free production config template, an ignored local copy, isolated Wrangler dry-run with upload metadata assertions, and anonymous post-deployment smoke checks exercised locally in workerd. Preserve dashboard variables, secrets and legacy KV bindings; disable invocation logging. Documented account/existing-Worker verification and rollback gates. No remote operations performed.

## Auth0 authentication MVP — implementation history

Replaced the local OAuth authorization server with an Auth0 JWT resource server. Removed workers-oauth-provider, Google callbacks and OAuth KV runtime bindings. Preserved the official MCP SDK, ping/read_note and HTTP safeguards. Added issuer/audience/signature/lifetime/owner/scope tests, isolated remote-JWKS and parallel-request checks, and authenticated workerd coverage. Added manual Auth0/ChatGPT setup and ADR 003.

Old OAuth source and tests are archived as non-executable text with their security evidence. No notebook storage, writes, iPad implementation or cloud changes.

## Historical security hardening review

69 tests passed: original 54 plus eight boundary regressions and seven vulnerability characterization cases. The latter reproduced HIGH OAuth races/reuse; they did not demonstrate a fix. See ADR 002 and history/oauth-kv-v02.

## Historical initial foundation

Strict TypeScript Worker, Google owner verification, OAuth provider, isolated KV and synthetic MCP tools. This architecture is superseded and must not be deployed.
