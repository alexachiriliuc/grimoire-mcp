# Grimoire

**Built for humans. Designed for agents.**

An MIT, AI-first personal notebook using MCP for direct collaboration with ChatGPT. The v0.2 authentication MVP runs on a Cloudflare Worker and delegates OAuth to Auth0. It is a resource server, not an authorization server.

## Implemented

- Streamable HTTP at `/mcp`, official SDK lifecycle and discovery.
- Auth0 RS256 verification: non-empty string `kid`, signature, issuer, resource audience, expiration, issue time, exact owner subject and `mcp:read` scope.
- Public protected-resource metadata and minimal `GET /health`.
- `ping`: authenticated connection check; `read_note`: synthetic demonstration note. Both accept an empty object and are read-only.
- Strict TypeScript, boundary tests, isolated workerd smoke test and CI without deployment.

No notebook storage, editing, iPad app, embedded AI or direct OpenAI API integration is implemented.

## Local development

Use Node 24 and npm:

```sh
npm ci
npm run check
npm run test:runtime
npm run scan:secrets
```

Copy `.dev.vars.example` to ignored `.dev.vars` and configure it manually. `npm run dev` starts local HTTPS; placeholder configuration intentionally fails closed. Tests need no real Auth0 account, credentials or cloud resources. ChatGPT needs a reachable HTTPS server, not localhost.

Runtime dependencies: `@modelcontextprotocol/server` 2.5.0, `jose` 6.3.1, `zod` 4.6.7. Exact versions/integrity are pinned in the lockfile.

## Security and status

[Auth0 setup](docs/authentication.md) and [owner bootstrap](docs/owner-bootstrap.md) describe operator configuration. Settings: `PUBLIC_ORIGIN`, `AUTH0_ISSUER`, `OWNER_SUB`; audience is `PUBLIC_ORIGIN + /mcp`. No Worker client secret or OAuth storage is needed.

Authenticated MVP acceptance completed on 2026-12-11: the operator confirmed the ChatGPT connection through Auth0, consent, `ping` returning `{"ok":true}` and `read_note` returning the expected synthetic note. Production smoke tests passed 24/24; local tests passed 94/94; local workerd checks passed 19/19 (11 boundary assertions + 8 public smoke checks). The operator also confirmed in Cloudflare Dashboard that Logs, Traces and Issues are disabled, with no export destinations. See the [verification record](docs/verification.md) for evidence and limits.

Refresh token rotation acceptance remains pending. Access tokens must live at most 300 seconds; initial login/tool success does not prove renewal or rotation. Revoking a refresh grant does not immediately invalidate an issued JWT. No application-level distributed rate limiter exists.

The KV OAuth implementation was removed from runtime/dependencies because of demonstrated replay/revocation findings. [Evidence remains archived](docs/history/oauth-kv-v02/README.md); no legacy fallback exists.

See [architecture](ARCHITECTURE.md), [security](SECURITY.md), [deployment gates](docs/deployment.md) and [four-stage roadmap](docs/roadmap.md). This accepted milestone covers authenticated synthetic reads; it does not establish notebook storage, write safety or unattended session renewal.

Controlled deployment preparation: `npm run preflight` runs only a local Wrangler dry-run and verifies binding-preservation metadata. Copy wrangler.production.example.json to the ignored wrangler.production.jsonc if needed; the account placeholder must be replaced privately before deployment. See the deployment guide for the exact guarded command, rollback and anonymous smoke checks. Preflight does not verify the remote account or grant deployment permission.
