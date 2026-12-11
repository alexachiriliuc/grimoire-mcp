# Hardening review status

The prior review and seven concurrency/replay characterization tests are preserved in [history/oauth-kv-v02](history/oauth-kv-v02/README.md). They demonstrate actual defects in the old provider integration and remain valid historical findings.

The approved remedy is replacement of the entire local authorization server with Auth0, documented in [ADR 003](adr/003-auth0-resource-server.md). No unsupported KV adapter or incomplete lock was introduced. The runtime no longer has code/state/refresh consumption paths, and old credentials have no fallback.

Current [security review](security-review.md), [verification](verification.md) and [deployment gates](deployment.md) supersede old operational instructions. Auth0 internals and remote interoperability are not locally certified.
