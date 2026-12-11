# Verification record

Local verification uses synthetic identities and isolated storage. No Google/Cloudflare production API, credentials, deployments or real notebook data were used.

## Commands

- `npm ci --offline=false --cache .npm`: reproducible lockfile installation (project-local cache).
- `npm run typecheck`: strict TypeScript, including tests.
- `npm run lint`: ESLint.
- `npm run format:check`: Prettier.
- `npm test`: identity, OAuth consent/state, Worker/MCP and security regression suites.
- `npm run test:runtime`: esbuild bundle and real local Miniflare/workerd smoke test (health, anonymous 401/challenge, resource metadata, rejected callback; five assertions).
- `npm audit --offline=false --cache .npm`: registry vulnerability advisory check.
- `npm run scan:secrets`: trackable-file credential-pattern guard; never prints matched values.
- `git diff --check`: whitespace review.

Vitest uses the actual OAuth provider and SDK. Only the Cloudflare WorkerEntrypoint base class is replaced for Node execution, and KV is an isolated synthetic Map with expiration. RSA signatures are real; jose checks are not mocked. Token tests obtain genuine provider-issued tokens through code redemption. The workerd smoke test uses real local KV bindings and the built Worker; it is separate from Vitest's test count. Miniflare 5 uses its exported config conversion helper for the smoke harness.

Limitations: tests do not simulate global KV eventual consistency, do not prove atomic concurrent replay prevention, and do not exercise a real Google browser flow or ChatGPT. Callback components are tested separately; no full Google-to-ChatGPT end-to-end claim is made. There is no persistent audit trail or rate-limit deployment in v0.2. The credential-pattern guard is limited and complements manual review/GitHub scanning, not a comprehensive secret detector. Ignored secrets and unrelated IDE files are deliberately not opened.

The managed Windows sandbox blocks child-process spawning (EPERM); Vitest, workerd and the Git-based scanner require the approved local process execution path. Initial failures during implementation were corrected rather than suppressed. npm also emits an inherited `min-release-age` configuration warning; no global configuration was changed.

## Baseline v0.2 local outcome (before hardening review)

Clean lockfile installation succeeded: 217 packages installed, 218 audited, zero reported vulnerabilities. Typecheck, lint, formatting and whitespace checks passed. Vitest: 3 files passed, 54 tests passed, 0 failed, 0 skipped. Workerd smoke: five assertions passed. Credential-pattern guard passed.

After clean `npm ci`, npm 11.6.2 still labels `@emnapi/runtime`, `@img/sharp-wasm32` and `tslib` as extraneous optional/transitive artifacts. The clean install and checks succeed; these were not manually removed. Recheck this packaging behavior when updating Wrangler/Miniflare/npm. CI itself has been prepared but has not run on GitHub.

## Hardening review outcome

`npm test`: 4 files, 69 passed, 0 failed, 0 skipped. This retains the original 54 and adds 8 denial/surface regressions plus 7 blocker characterization cases. **The seven characterization passes confirm unsafe behavior; they are not fixed-security acceptance.** No tests were removed or weakened. See ADR 002 for scheduling assumptions and limits.

`npm run typecheck`, `npm run lint`, `npm run format:check`, and `git diff --check` passed. `npm run test:runtime` passed all five workerd smoke assertions; `npm run scan:secrets` passed. Public remote repository history and ignored secret files were not audited. No dependency versions or lockfile changed in this review; the baseline clean npm ci remains the installation reproduction, not a newly claimed run.

`npm audit signatures --offline=false --cache .npm`: 216 audited packages have verified registry signatures; 80 have verified attestations. This authenticates registry/provenance metadata, not code correctness. `npm audit --offline=false --cache .npm`: zero reported vulnerabilities. Manifest-to-lock comparison passed; all 296 lock entries have integrity fields and registry.npmjs.org HTTPS resolved URLs (includes platform-specific optional dependencies).

Lockfile SHA-256: `69b07c17e352dd3c575edb827ad6bce8126669aea939dd4fb067e44836953e8e`. The prior cache/install warnings remain as documented; no global npm settings changed. Production credentials and ignored files were not read. Registry audit's zero findings does not override the locally reproduced High OAuth findings.
