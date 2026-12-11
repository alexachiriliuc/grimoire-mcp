# Contributing

Read AGENTS.md and ARCHITECTURE.md. Use Node 24 and npm ci. Keep changes small and test with synthetic identities, signed fixtures and isolated key services. Run npm run check, npm run test:runtime, npm run scan:secrets and npm audit. Update docs/ADRs and explain security assumptions.

No production configuration/secrets or automatic deployment. Auth0 owns OAuth lifecycle; do not reintroduce the old provider or public enrollment. Preserve historical evidence without compiling/running the archived code. New write operations require explicit authorization and domain-level permission tests.
