# Hardening review: public boundaries, abuse and future writes

## Routes and fail-closed behavior

Only GET /health bypasses configuration, intentionally as liveness. All other routes validate canonical HTTPS origin/configuration; present foreign Origin is rejected. Provider gates /mcp before tools or initialization. Handler checks owner subject, audience and mcp:read. Unknown routes return 404. Missing configuration returns 503. Callback failure does not issue credentials. Google tokens cannot be resolved externally: resolveExternalToken is absent.

The known replay/revocation findings in ADR 002 are authorization-lifecycle failures despite these checks; do not describe the entire system as proven fail-closed. Storage exceptions currently return generic 400 (safe denial, imperfect outage classification); quota/availability failures must never trigger fallback anonymous access. Health does not prove readiness.

## Rate limiting

The official Workers rate-limit binding is compatible with the pinned Wrangler (requires >=4.36). It is approximate and per-location, not a global counter, replay guard or strict credential quota. The documentation's “free users” example describes an application's customers, not proof of the operator's Cloudflare plan entitlement. No account was inspected and no binding/namespace ID was invented.

For a strict global Google-exchange or registration budget, Cloudflare explicitly recommends a Durable Object with the decision and counter update persisted together. SQLite DOs are available on Workers Free within documented quotas. A future implementation should bound registration, authorize and token endpoints separately; cap aggregate unauthenticated work, then per verified client/subject where appropriate. Do not trust caller-supplied forwarding headers as identity; avoid retaining raw IP/email/token values. Reject with 429/Retry-After and fail closed if the limiter fails. Limiter exhaustion itself can deny the owner, so test shared-IP and recovery behavior.

No limiter is implemented in this review: the main OAuth replacement is stopped by ADR 002, and selecting an account namespace or routing architecture now would not resolve the High finding. Public exposure remains blocked. A DO-backed limiter is a supported, separately scoped implementation option; it is not a proposed KV adapter.

## Logging

Tracked observability remains disabled. Platform invocation events may contain callback URL/code/state before application code executes; rewriting a Request or suppressing console output cannot sanitize an already captured ingress event. Do not assume automatic query-name redaction covers code/state. Before future deployment, the operator must verify Workers logs/invocation logs, tracing, tails, Logpush, OpenTelemetry destinations, zone/request logs and browser diagnostics. No remote setting was read or changed.

Application source has no console calls. onError suppresses the provider's usual diagnostic callback, but provider 1.4.2 also has direct console.warn paths (e.g. DCR renewal failure around JS line 4889). Therefore it is incorrect to claim this hook suppresses every dependency log. CIMD/EMA callbacks are disabled, reducing other paths. Keep platform persistence/export off and treat dependency-error logging as a review gate before enabling observability; never install a global console monkey-patch. Test captured application errors with synthetic canaries only.

## Future writes

Currently there are exactly two synthetic read tools and no domain mutation service. readOnlyHint is advisory, not enforcement. The transport accepts mcp:read and does not yet pass a typed authorization principal into a domain service: adding a write tool to the current factory would NOT automatically provide domain permissions.

Future write support is blocked until every entry point calls a shared application/domain authorization boundary with verified owner/client identity, granted scopes, object ownership, operation permission, version and idempotency checks. A read token must fail there even when a transport handler is called directly. Destructive approval must bind actor, object, action, proposed revision/diff and expiry and be consumed atomically. Recheck revocation/authorization at commit; never infer consent from notebook text or MCP annotations. Test the domain service directly, all transports and cross-object attempts. No notebook/write implementation was added.

References: [rate limits](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/), [DO free tier](https://developers.cloudflare.com/durable-objects/platform/pricing/), [Workers logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/).
