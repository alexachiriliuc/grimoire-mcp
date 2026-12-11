# Historical OAuth implementation — DO NOT DEPLOY

This directory preserves evidence from the removed Google/KV authorization server. Source and tests use .txt suffixes so they cannot enter runtime or active test discovery. They are historical artifacts, not a supported alternate authentication mode.

Reviewed provider: @cloudflare/workers-oauth-provider 1.4.2. See [ADR 002](../../adr/002-oauth-consistency-blocker.md) for source digest, atomicity inventory and exact reproduced failures. The provider itself is no longer installed.

The former 69-test result included seven tests asserting observed insecure behavior. These passes confirmed the HIGH blockers. The snapshots retain those tests plus baseline consent/identity/HTTP suites, helper storage model and provider configuration. They are not executed by the current suite and must not be counted as new passing tests.

Historical review, verification and owner-bootstrap documents describe the old version only; do not follow their setup/deployment instructions. [ADR 003](../../adr/003-auth0-resource-server.md) and the current authentication guide supersede them. Old source was preserved from the existing working tree without reading secrets or production KV.

Current boundary tests preserve applicable MCP and fail-closed coverage under Auth0; Google/state/consent/code/refresh tests now concern managed-provider responsibilities and are retained here rather than weakening or pretending to execute them.
