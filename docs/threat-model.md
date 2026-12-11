# Threat model

Assets: owner notebook authority (currently synthetic data only), bearer tokens, tenant/Worker configuration, future content and availability.

Actors: owner, ChatGPT/MCP client, external attacker, malicious future document/agent, compromised dependencies or administrator. Trust boundaries: client ↔ Worker, Worker ↔ configured Auth0 JWKS, administrator ↔ configuration; future shared domain services ↔ storage.

| STRIDE                 | Threat                                                                           | Control / residual risk                                                                                                            |
| ---------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Spoofing               | Foreign user, wrong issuer/audience, forged/expired token, ID-token substitution | RS256 + pinned issuer/resource/owner + expiry + scope on every request; trusted Auth0 admin remains critical                       |
| Tampering              | Tool arguments, hostile key URL, altered request origin                          | Strict schemas, fixed configured JWKS, origin/canonical-host checks, SDK validation                                                |
| Repudiation            | Agent denies an action                                                           | Only synthetic reads now; compact actor/revision audit required before writes                                                      |
| Information disclosure | Token/content in logs, cached response, overly broad tool                        | No application logs, sanitized errors, no-store, limited tools; review platform logs and managed-provider retention                |
| Denial of service      | Oversized bodies, JWKS miss floods, quota exhaustion                             | 64 KiB body limit after authorization, bounded JWT length, JWKS timeout/cache/cooldown; no global rate-limit guarantee             |
| Elevation of privilege | Read scope becomes write authority, malicious notebook instructions              | No writes now; future shared services must enforce owner and per-operation permissions; model behavior/tool hints are not controls |

The old KV race findings are in ADR 002. Removing those endpoints removes their local attack surface; managed Auth0 consistency is a provider trust assumption, not a local proof.

Access JWTs remain bearer credentials; repeated use during their maximum 300-second lifetime is expected, including parallel requests. Do not confuse this with single-use authorization-code or rotating-refresh replay, now owned by Auth0. Grant revocation has a bounded delay for already issued tokens.

Future notebook text, images and imports are untrusted data, never privileged instructions. Do not expose generic shell/HTTP/SQL tools. Writes require explicit authorization, idempotency, revision checks and destructive confirmation before they are implemented.
