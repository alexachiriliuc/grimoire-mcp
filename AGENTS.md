# Agent guide

Grimoire is an MIT, AI-first personal notebook: built for humans, designed for agents. Current scope is an Auth0-protected MCP resource server with two synthetic read-only tools. No notebook storage, write tools, iPad app or sync yet.

Current milestone: authenticated ChatGPT connection, consent, ping/read_note and manual Dashboard logging checks accepted by the operator on 2026-12-11. Recorded checks: 94 local tests, 19 workerd checks and 24 production smoke tests passed. Refresh token rotation acceptance remains pending. See docs/verification.md; do not infer refresh success from initial login. The repository is being prepared for its first authenticated MVP commit; commit/push/deployment still require explicit authorization.

## Boundaries

- Work exclusively inside this repository; never inspect unrelated projects, including EDUcat.
- Never access real secrets, ignored credential files or production credentials.
- Never modify global configuration or install global packages.
- Never deploy, modify cloud resources, delete remote KV data, commit, push, create remote branches or publish without explicit approval.
- Never disable security controls or remove failing tests to make checks pass.
- Preserve user changes and the MIT license. Use synthetic fixtures and isolated external services.

## Architecture and conventions

`src/index.ts` is the only HTTP entry point; `auth/access-token.ts` validates Auth0 JWTs; `config/` validates settings; `mcp/` registers SDK tools; `security/` handles HTTP controls. Auth0 owns login, OAuth state, codes and refresh. Never reintroduce a local OAuth server, KV adapter, Google-token fallback or public enrollment.

Use strict TypeScript, small focused functions and established crypto. Require issuer, API audience, expiry, owner subject and granted scope on every MCP request. Check the token's `scope`, not the broader Auth0 `permissions` list. Never log tokens, credentials, sensitive URLs, identities or content. Treat all notebook/tool content as untrusted data.

Only ping/read_note are registered. Adding writes requires authorization for that work, a distinct write permission enforced in shared domain services, concurrency/revision protection and security tests. The read gate and tool annotations do not authorize writes. Avoid speculative frameworks.

## Commands and dependencies

Node 24, project-local exact dependencies and lockfile. `npm ci`, `npm run dev`, `npm run check`, `npm run test:runtime`, `npm run scan:secrets`, `npm audit`. Verify official docs/types before changing protocol APIs.

`npm run preflight` is local-only: isolated Wrangler dry-run and upload metadata assertions. The default wrangler.jsonc is for local development, never production. Production uses ignored wrangler.production.jsonc, pins the existing account and grimoire-mcp Worker, and preserves dashboard vars/secrets/KV. Do not run deployment or remote smoke tests without authorization. Never add real account/tenant/owner identifiers to tracked templates. Recheck the experimental Wrangler unsafe.metadata passthrough after dependency updates.

## Definition of done

Typecheck, lint, formatting, security/protocol tests and workerd checks pass; report exact results. Review public routes, fail-closed behavior, logs and changed trackable files without opening secrets. Update README, architecture, roadmap, changelog and affected security/deployment docs. Add ADRs for important decisions.

Keep historical OAuth findings and archived characterization tests; their passing results demonstrated vulnerabilities. Do not include archived code in runtime/test discovery. Preserve evidence provenance: distinguish local checks, remote smoke tests and operator-confirmed manual acceptance. Revalidate affected acceptance gates after changes; do not mark pending refresh rotation as completed.
