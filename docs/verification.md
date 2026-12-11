# Verification record: Auth0 authentication MVP

## Accepted authenticated MVP — 2026-12-11

This is the current milestone record. Earlier sections below describe the state at the time of those checks, not current deployment blockers.

| Evidence                                     | Result                                                    | Source                                                    |
| -------------------------------------------- | --------------------------------------------------------- | --------------------------------------------------------- |
| ChatGPT connection through Auth0 and consent | Successful                                                | Operator-confirmed manual acceptance                      |
| Authenticated `ping`                         | `{"ok":true}`                                             | Operator-confirmed ChatGPT tool call                      |
| Authenticated `read_note`                    | Expected synthetic demonstration note                     | Operator-confirmed ChatGPT tool call                      |
| Cloudflare Dashboard                         | Logs, Traces and Issues disabled; no export destinations  | Operator-confirmed manual inspection                      |
| Production smoke tests                       | 24 passed, 0 failed                                       | Controlled deployment checks, reconfirmed by operator     |
| Local automated tests                        | 94 passed, 0 failed, 0 skipped                            | Executed local Vitest suite, reconfirmed by operator      |
| Local runtime checks                         | 19 passed: 11 boundary assertions + 8 public smoke checks | Executed isolated workerd checks, reconfirmed by operator |
| Refresh token rotation acceptance            | **Pending**                                               | Not established by successful initial login/tool calls    |

The JWT fix was deployed to the existing Worker using Wrangler 4.173.1. Read-only API verification confirmed the new version received 100% of traffic and all seven bindings remained present. Plaintext variable values and the KV reference were unchanged; secret values were not read. Account, tenant, owner, production host, deployment IDs and operational receipts remain outside public documentation.

The 18 baseline production checks covered health, both metadata documents, three anonymous MCP operations, malformed/missing-kid credentials and ten legacy OAuth route/method combinations. Six additional checks rejected empty/numeric/null kid, invalid signatures, unknown kid and HS256. All credential rejection checks required HTTP 401, the expected WWW-Authenticate challenge and no-store. Legacy routes returned 404 without redirects/cookies. Only synthetic credentials were sent in these checks.

API observability fields were absent/null and did not prove logging disabled. The subsequent Dashboard confirmation above resolves that manual acceptance gate for the inspected settings; it does not attest to Auth0/ChatGPT retention or future configuration changes. Logpush was false and no tail consumers were listed by the API.

The deployment wrapper initially failed to extract the version ID from successful CLI output. Read-only API checks confirmed deployment; no second deployment or rollback followed. No commit, push or release publication has occurred for this milestone. No remote checks are rerun as part of this documentation update.

Remaining acceptance: verify access renewal after the 300-second lifetime and refresh rotation/reuse behavior without exposing credentials. Managed OAuth internals are not independently certified. Notebook storage, writes, iPad and synchronization remain unimplemented.

## First authenticated MVP commit preparation

Reviewed the complete candidate tree, including untracked additions: 58 files total, comprising 2 modified tracked files, 55 new files and the unchanged MIT LICENSE. Source, tests, CI, configuration templates, scripts, documentation and historical evidence were reviewed; the old OAuth implementation remains non-executable archive text. The existing license attribution is preserved.

`npm run check` was rerun successfully: typecheck, lint, formatting and 94/94 tests, with no failures or skips. `npm run scan:secrets` passed. Additional identifier checks found only synthetic test email/URL fixtures, no production hosts, account IDs, owner IDs, credentials or local personal paths in candidate changes. Ignore checks passed for 15 sensitive/generated path cases and 3 trackable example cases. The manifest matches the lockfile; all 295 non-root dependency entries have integrity hashes and HTTPS npm registry sources. Relative documentation links and `git diff --check` passed. This is not a new registry vulnerability/provenance audit or a scan of ignored credentials or remote Git history.

The initial `npm run test:runtime` rerun failed before assertions with workerd `SQLITE_FULL`. Running `node scripts/runtime-smoke.mjs` with child-process TEMP and TMP set to the ignored `.wrangler/runtime-temp` directory passed all 19 checks. No files outside the repository were cleaned and no global environment setting changed. The storage failure was not a passing runtime test; the isolated retry supplies the current pass evidence.

Only acceptance documentation was edited during commit preparation. No source, dependency, architecture or production configuration changed; the Git index remains untouched. Commit/push/deploy and remote changes require separate authorization. Refresh token rotation acceptance remains pending.

## JWT key selection fix — preceding local verification

`npm run check`: typecheck, lint and formatting pass; 3 test files, 94 passed, 0 failed, 0 skipped (84 existing plus 10 regressions). New remote-JWKS cases cover missing/empty/invalid-type `kid`, valid owner and invalid signatures with multiple keys, duplicate matching `kid`, and the actual 5000 ms abort timeout. Existing unknown-key and malformed/unavailable-JWKS tests remain passing. Only network responses are isolated; real key selection, cryptographic verification and HTTP authorization execute.

`npm run test:runtime`: 11 boundary assertions and 8 public smoke checks pass in local workerd, including the original missing-`kid` synthetic JWT with a multi-key JWKS fixture. `npm run scan:secrets`: repository credential-pattern guard passes. `npm run preflight`: Wrangler 4.173.1 dry-run passes; bundle 1316.18 KiB, gzip 231.26 KiB; upload metadata assertions verify preservation requests and disabled logging configuration, not effective remote settings. The existing experimental `unsafe.metadata` warning remains. `git diff --check` passes; the private production configuration remains ignored.

Initial sandbox runs could not spawn local test/build/Git subprocesses (EPERM); reruns with approved local process execution completed. The first executed suite had two failures: decoder formatting errors needed a narrowly scoped 401 handler, and a new test needed to accept MCP SSE instead of parsing it as plain JSON. Both were corrected before the final passing run. No tests were removed or skipped, dependencies changed, remote calls made, or deployment/commit/push performed for this fix. Authenticated ChatGPT acceptance and production verification of this fix remain separate.

## Earlier verification records

All identities, signing keys and endpoints in tests are synthetic. No production secrets, real Auth0/Google login or remote Cloudflare resources were accessed. Environment: Windows, Node 24.13.0, npm 11.6.2.

## Executed checks

| Command                                                  | Result                                                                          |
| -------------------------------------------------------- | ------------------------------------------------------------------------------- |
| npm run check                                            | Typecheck, lint, formatting and Vitest pass                                     |
| npm test (also within check)                             | 3 files, 84 passed, 0 failed, 0 skipped                                         |
| npm run test:runtime                                     | Real local workerd: 9 boundary assertions pass; isolated JWKS URL also verified |
| npm run scan:secrets                                     | Trackable-file credential-pattern guard passes                                  |
| npm audit --audit-level=low --offline=false --cache .npm | 0 reported vulnerabilities                                                      |
| npm audit signatures --offline=false --cache .npm        | 215 package registry signatures and 79 attestations verified                    |
| git diff --check                                         | Pass; Git reports normal LF/CRLF conversion warning                             |

An additional local manifest/lock assertion verified dependency maps match, all 295 non-root lock entries have integrity hashes and HTTPS registry.npmjs.org resolved URLs, and workers-oauth-provider is absent. npm uninstall updated the lockfile; a fresh npm ci was not repeated in this change. The previous clean-install record is preserved in the archive; CI uses npm ci on the new lockfile. Integrity/provenance checks do not establish code correctness.

## Coverage and boundaries

Identity tests execute jose with real RSA signatures: issuer, audience, lifetime, not-before, signature/algorithm, subject, scope, token substitution, malformed credentials and key-service failure. Worker tests cover authenticated/anonymous lifecycle, discovery, tools, input/protocol/HTTP failures, metadata, size/origin/configuration controls and removed OAuth routes.

Remote-JWKS tests intercept only network responses: actual createRemoteJWKSet, JWT verification and Worker routing execute. Twenty parallel mixed-owner requests share keys but receive individual authorization decisions; eight concurrent requests to the removed token endpoint issue no credentials. Invalid key URLs/unknown keys and malformed/unavailable JWKS fail closed.

The workerd smoke bundles the actual Worker and intercepts all outbound traffic with an isolated JWKS response. It checks health, anonymous 401/challenge, metadata, removed callback, successful signed ping/result, wrong-owner denial and legacy-token denial. No local KV binding or fake OAuth storage exists.

Historical 54/69-test results and the seven vulnerability characterization tests are preserved in history/oauth-kv-v02. They are not part of the current 84-test total. Applicable MCP/denial coverage was retained under Auth0; former Google/state/code/refresh behavior is now delegated and its original tests are archived as text.

## Limitations

No remote Auth0 grant, code replay, refresh rotation, tenant policy, logging configuration or authenticated ChatGPT connection was tested. No production readiness claim follows from these local passes. Key rotation policy and distributed quota protection still require operational review. The secret scanner uses a limited pattern set and does not audit remote history or ignored credential files.

The Windows sandbox requires approved local child-process execution for Vitest/workerd and the Git-based scanner. Initial lint issues were corrected without suppressions. An inline Node lock check initially failed due to PowerShell quoting, then passed via stdin; no check was silently skipped. npm emits an inherited min-release-age configuration warning; no global setting was changed.

No commit, push, deployment or remote configuration change occurred. See deployment.md for remaining acceptance gates.

## Controlled deployment preflight follow-up

Added npm run preflight using pinned Wrangler 4.173.1 in a credential-free child environment. Local deploy --dry-run succeeds; the actual multipart metadata preserves plain_text/json/secret_text/secret_key/kv_namespace and supplies no new binding values. Bundle 1315.24 KiB, gzip 231.03 KiB. Wrangler warns that unsafe.metadata is experimental; the underlying upload field is documented and its emitted representation is asserted. The account placeholder remains an explicit deployment blocker, not a verified account.

The prepared scripts/smoke-public.mjs adds eight public denial/metadata checks, executed only against isolated local workerd. Existing 84 Vitest tests and nine runtime assertions remain applicable. No remote smoke, credentials or cloud API were used. New production files contain placeholders only; the deployment copy and generated artifacts are ignored. See deployment.md for the guarded deployment command and safe-version-or-disable recovery procedure.

Final preflight command: npm run preflight, successful after changing the template to strict .json (Prettier had added JSONC trailing commas incompatible with the deliberate JSON parser). The deployment copy also stays strict JSON. Final npm run check: 84 passed, 0 failed, 0 skipped; runtime: nine original assertions plus eight public smoke checks. No dependency installation/update or new vulnerability audit was needed for these script/config/documentation-only changes.
