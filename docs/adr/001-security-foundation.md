# ADR 001: MCP-native modular monolith and authentication first

Status: historical. OAuth/Google/KV choices superseded by [ADR 003](003-auth0-resource-server.md); MCP-first and small modular Worker decisions retained. The text below records the original decision, not current setup instructions.

Use MCP as the first agent interface and meaningful domain tools, keeping provider/model independence. Use a modular monolith on Workers for one owner and simple deployment, without microservices. Human clients will share domain services. Cloudflare's Web API runtime supports official MCP SDK v2 and jose; OAuth Provider supplies established protocol mechanisms.

Google is the upstream identity provider because a Web OAuth client already exists. Google ID/access tokens are never accepted as Grimoire bearer tokens. Grimoire issues resource-bound credentials. Verified email plus mandatory stable subject is safer than automatic first-login binding. Enrollment is an operator procedure, not an unauthenticated endpoint.

Authentication precedes persistent storage to avoid exposing real notebook data through an experimental server. Synthetic tools allow protocol testing with minimal impact. No D1/R2/iPad implementation now.

Use a new KV prefix rather than assuming the existing namespace is compatible or deleting its contents. KV cannot offer strong single-use semantics. Strict replay prevention would require an explicitly approved transactional store/serialized coordinator, potentially deviating from the preferred KV-only stack. The limitation is documented as a deployment gate rather than hidden behind tests.

Use current stable split SDK package `@modelcontextprotocol/server` v2 instead of deprecated v1 architecture. DCR is the initial client-registration mechanism; CIMD is disabled to reduce remote metadata fetching and its SSRF/cache surface. Owner consent remains mandatory per client.
