# Authentication and manual Auth0 setup

## Implemented contract

Acceptance on 2026-12-11: the operator confirmed the ChatGPT OAuth connection through Auth0, successful consent, authenticated `ping` (`{"ok":true}`) and the expected synthetic `read_note`. Refresh token rotation acceptance remains pending; initial authentication does not demonstrate renewal, token reuse detection or revocation behavior.

ChatGPT uses Auth0 authorization code + PKCE S256. Grimoire validates RS256 JWTs using only the configured issuer's JWKS. Required claims: exact issuer, audience `PUBLIC_ORIGIN + /mcp`, exp, iat, maximum lifetime/age 300 seconds, exact owner subject and granted `mcp:read` scope. Optional nbf is validated.

Auth0 RBAC makes scope the intersection of requested and assigned permissions. The broader permissions array alone is insufficient. ID tokens have the client audience and are rejected; Google and old Grimoire tokens are rejected. Only an Authorization Bearer header is accepted.

The protected header must contain a non-empty string `kid` before key retrieval. Decoding this untrusted header does not replace signature or claim validation. Missing, empty or invalid-type `kid`, invalid signatures and unknown keys receive 401 with the metadata challenge; valid tokens lacking owner/scope receive 403. Configuration failures, JWKS timeout/unavailability and ambiguous keys with a duplicate matching `kid` remain 503. Cached keys may work during a short outage; successful authorization decisions are never cached.

## Manual setup: operator actions only

1. Choose a canonical public HTTPS Worker origin and an Auth0 tenant. Use the free plan/default tenant domain; the implementation needs no paid add-on.
2. **Applications → APIs → Create API**: name Grimoire, Identifier exactly `https://YOUR_WORKER_HOST/mcp` without trailing slash, RS256, Auth0 JWT profile (no encryption).
3. API settings: **Maximum Access Token Lifetime = 300 seconds**, implicit/hybrid lifetime 300 or less. Enable **RBAC**, leave **Add Permissions in the Access Token** off. Add permission `mcp:read`. Enable **Allow Offline Access**. Do not install Actions overriding scopes.
4. Tenant settings: enable **Resource Parameter Compatibility Profile**, which maps RFC 8707 resource to audience when audience is absent. Do not compensate for its absence by accepting opaque/wrong-audience tokens or a broad tenant default audience.
5. **Applications → Applications → Create Application**: one **Regular Web Application** for ChatGPT, using a predefined OAuth client. Enable authorization code and refresh grants; disable implicit, password and client credentials grants for this client. Choose Token Endpoint Authentication Method **POST** (`client_secret_post`). Enter client ID/secret only in ChatGPT's private OAuth settings; never in Grimoire code.
6. Copy the **exact callback URI shown in ChatGPT's MCP management screen** into Allowed Callback URLs. It may be callback-ID-specific or the stable connector callback. No wildcard and no Grimoire `/callback`. Allow only necessary login connections and retain consent for this API/client.
7. Enable refresh rotation, **0-second overlap**, 7-day idle expiry and 30-day maximum expiry. Zero overlap avoids intentional token reuse grace; parallel retries can require reconnecting. Verify actual ChatGPT renewal behavior. Grimoire implements no refresh retry logic.
8. Follow [owner bootstrap](owner-bootstrap.md). Assign only the intended owner's Auth0 user record the Grimoire `mcp:read` permission.
9. Inspect public tenant `/.well-known/openid-configuration`: exact HTTPS issuer including trailing slash, S256 in code_challenge_methods_supported, compatible token authentication method. Auth0 publishes discovery; Grimoire must not fabricate it.
10. Set private Worker configuration manually: `PUBLIC_ORIGIN=https://YOUR_WORKER_HOST`, `AUTH0_ISSUER=https://YOUR_TENANT_DOMAIN/`, `OWNER_SUB=EXACT_AUTH0_USER_ID`. Use ignored local settings / Workers Secrets. Audience is derived; no fourth setting.

No DCR/CIMD registration is needed for this predefined client. If tenant entitlements/settings or ChatGPT's UI cannot support this configuration, stop and investigate rather than enabling legacy access.

The authorization request must include mcp:read and, for refresh tokens, offline_access. Configure requested scopes in the client where available and verify this during connection acceptance without copying complete authorization URLs or codes into logs. Allow Offline Access alone does not request a refresh token. If the client does not request offline_access, initial access can work but renewal remains unverified and may require reconnecting every five minutes.

## Metadata and responsibility

GET `/.well-known/oauth-protected-resource/mcp` and its root alias publish the canonical resource, one Auth0 issuer, mcp:read and header-only bearer support. A 401 challenge points to the path-specific document. Former OAuth routes return 404.

Auth0 owns discovery, login, redirects, PKCE, state, code consumption, refresh and revocation. Their storage/concurrency implementation is not locally tested.

## Official references

- [OpenAI MCP authentication](https://developers.openai.com/plugins/build/auth)
- [Auth0 API settings](https://auth0.com/docs/get-started/apis/api-settings)
- [RBAC/scope semantics](https://auth0.com/docs/get-started/apis/enable-role-based-access-control-for-apis)
- [Resource parameter compatibility](https://auth0.com/blog/registering-mcp-clients-with-cimd-in-auth0/)
- [Refresh rotation and overlap](https://auth0.com/docs/secure/tokens/refresh-tokens/configure-refresh-token-rotation)
- [Requesting refresh tokens](https://auth0.com/docs/secure/tokens/refresh-tokens/get-refresh-tokens)

Initial tenant/client interoperability has passed the operator acceptance recorded above. The manual setup remains the reproducible configuration guide; it is not evidence that every setting or refresh lifecycle behavior has been independently audited.
