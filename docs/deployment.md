# Controlled deployment preflight

The authenticated MVP and minimal JWT fix are deployed to the existing Worker. Controlled checks confirmed 100% traffic on the new version, all seven bindings preserved and 24/24 public production smoke tests passing. On 2026-12-11 the operator confirmed ChatGPT/Auth0 consent, authenticated ping/read_note and Dashboard Logs, Traces and Issues disabled with no export destinations. Refresh token rotation acceptance remains pending. See [verification](verification.md) for evidence provenance; the procedures below govern future deployments and do not authorize one.

## Files and target

- wrangler.jsonc remains local-only (grimoire-local, workers.dev disabled). Never use it for production.
- wrangler.production.example.json is a trackable template with no personal or infrastructure identifiers.
- wrangler.production.jsonc is the ignored deployment file, created from that template. The deployed environment's account ID has been pinned and verified privately. New checkouts must replace the template placeholder with the existing account ID; no account ID is inferred from the workers.dev hostname.
- Keep the deployment file as strict JSON despite its .jsonc extension: preflight and the PowerShell guard deliberately parse JSON without comments/trailing commas.
- Both production files target **grimoire-mcp** explicitly, with workers.dev enabled, preview URLs disabled and no named environments, new resources, migrations or routes.

Before each approved deployment, confirm that the configured account already contains grimoire-mcp and its expected workers.dev endpoint; this was verified for the completed deployment. Wrangler deploy can create a Worker if it does not exist: a dry-run cannot prove existence. Do not select a different account or append --env production (which can select a different Worker). Inventory any additional routes/binding types before using this template; only the reported vars/secrets/KV are covered.

## Dashboard preservation

The files intentionally have **no vars, secrets.required, secrets-file or explicit binding values**. keep_vars=true / --keep-vars preserve dashboard text/JSON variables. Wrangler 4.173.1 sets keepSecrets=true on deployment. Omitted KV bindings are NOT covered by keep-vars.

To retain OAUTH_KV without reading its namespace ID, the pinned Wrangler version forwards this documented upload API field through unsafe.metadata:

```json
{
  "keep_bindings": [
    "plain_text",
    "json",
    "secret_text",
    "secret_key",
    "kv_namespace"
  ]
}
```

This list must include all five types: unsafe.metadata overrides the generated field, rather than merging it. No new binding values are uploaded. No KV contents are accessed or deleted. The old Google secrets/KV remain unused by application code.

The upload API supports keep_bindings, but Wrangler labels the **unsafe configuration passthrough experimental**. This is an explicit, version-pinned operational dependency, not a custom storage adapter. Preflight asserts the actual serialized upload metadata. Recheck on every Wrangler upgrade. If policy prohibits experimental Wrangler fields, block deployment until the operator supplies the existing OAUTH_KV namespace ID privately in a reviewed standard KV binding configuration; do not silently drop the binding.

## Preflight

```powershell
npm run check
npm run test:runtime
npm run scan:secrets
npm run preflight
```

The runner uses the local Wrangler binary, a child-process allowlist of OS environment variables, an empty explicit dotenv file, isolated profile/cache/log paths and disabled telemetry. It never loads operator Cloudflare credentials or production variables. It writes only under .wrangler/preflight plus the existing ignored config; generated upload metadata contains no secret values.

The dry-run compiles src/index.ts, requests no upload and verifies empty new bindings, all preservation types, compatibility date and disabled logging. A placeholder account is allowed for local build verification and produces a deployment-blocker notice. It does not verify remote settings, account access, quotas or Worker existence.

## Production settings and logging

| Dashboard setting | Required format                                                   |
| ----------------- | ----------------------------------------------------------------- |
| PUBLIC_ORIGIN     | Exact public HTTPS origin, no path or trailing slash              |
| AUTH0_ISSUER      | Exact HTTPS Auth0 tenant issuer with trailing slash               |
| OWNER_SUB         | Complete pinned Auth0 user_id; never email or bare Google subject |

API Identifier must equal PUBLIC_ORIGIN + /mcp. Token lifetime is at most 300 seconds; permission mcp:read must be granted to the owner and requested by the client. See authentication.md for resource mapping, PKCE and refresh settings.

Deployment config requests disabled observability, logs, invocation logs, traces, Logpush and source-map upload. Source contains no application logs. API checks showed Logpush false and no tail consumers, but absent/null observability could not establish effective logging settings. The operator subsequently confirmed Dashboard Logs, Traces and Issues disabled, with no export destinations. Recheck after changes; separately assess external proxies and Auth0/ChatGPT managed logging. Do not record headers, complete callback URLs, token bodies or owner identities. Auth0 codes never route through the Worker.

## Exact deployment command — ONLY after separate approval

Confirm the pinned private account ID, existing Worker/endpoint and logging settings, and record the current reviewed Auth0-only version as a rollback candidate. Keep runtime configuration only in the dashboard. From the repository root, after fresh deployment approval:

```powershell
npm run preflight
if ($LASTEXITCODE -ne 0) { throw 'Preflight failed' }
$grimoireDeployConfig = Get-Content -Raw .\wrangler.production.jsonc | ConvertFrom-Json
if ($grimoireDeployConfig.account_id -notmatch '^[a-f0-9]{32}$') { throw 'Pin the existing account ID privately first' }
if ($env:CLOUDFLARE_ENV) { throw 'Use the existing top-level Worker, not a named environment' }
if ($env:CLOUDFLARE_ACCOUNT_ID -and $env:CLOUDFLARE_ACCOUNT_ID -ne $grimoireDeployConfig.account_id) { throw 'Account override mismatch' }
node .\node_modules\wrangler\bin\wrangler.js deploy --config .\wrangler.production.jsonc --name grimoire-mcp --keep-vars --env-file .\.wrangler\preflight\empty.env
```

Use existing operator authentication only at the approved deployment step; do not add API credentials to this repository. Do not add --var, --secrets-file, --env, --dispatch-namespace, provisioning options or --yes. Review any unexpected prompt and stop.

## Post-deployment acceptance

Run anonymous checks with the real public origin and issuer supplied by the operator:

```powershell
node scripts/smoke-public.mjs "https://YOUR_WORKER_HOST" "https://YOUR_AUTH0_TENANT/"
```

The reusable script covers eight checks: minimal health; both resource metadata documents with exact resource/issuer/scope; anonymous initialize, tools/list and tools/call denied with 401 + discovery challenge + no-store; synthetic legacy credential denied; removed callback returns 404. Redirects fail the checks. No real tokens are accepted by this script. The same script passes against isolated local workerd. The completed production acceptance additionally covered missing/empty/invalid-type kid, invalid signatures, unknown kid, unsupported algorithms and ten legacy route/method combinations: 24 checks total, recorded in verification.md. Those deployment-specific receipts/scripts remain ignored; the reusable script alone does not claim all 24 checks.

For a new client setup, configure the exact callback URI shown in ChatGPT as an Auth0 allowed callback, connect the predefined OAuth client, consent as the pinned owner and invoke ping/read_note. These initial steps have passed operator acceptance for the current deployment. Refresh token rotation acceptance remains pending: confirm offline_access was requested and verify renewal after 300 seconds and rotation/reuse behavior without logging or sharing tokens. Do not infer these results from initial login. Wrong-user denial and revocation behavior in the real client remain additional operational checks beyond the local boundary tests.

## Rollback / fail-closed recovery

Do not blindly select the previous version: it may be the anonymous prototype or vulnerable KV OAuth implementation. If a reviewed Auth0-only version exists, record its version ID privately before deployment. After explicit rollback authorization, with the same account/environment guards above:

```powershell
node .\node_modules\wrangler\bin\wrangler.js rollback --version-id "REVIEWED_AUTH0_VERSION_ID" --config .\wrangler.production.jsonc --name grimoire-mcp --env-file .\.wrangler\preflight\empty.env --message "Controlled Auth0 rollback"
```

Do not use --yes. Review changed-secret warnings; restoring a version can involve prior settings/bindings. Confirm current issuer/owner settings and rerun anonymous/authenticated smoke afterward. Rollback does not restore KV contents or instantly revoke JWTs.

If no reviewed Auth0-only version is available, use fail-closed recovery: in the correct Worker dashboard disable its workers.dev endpoint, previews and any additional routes/custom domains, after authorization. This temporarily makes the service unavailable without restoring insecure code. Verify the endpoint is inaccessible. Restore service only using a reviewed Auth0 build. Never delete secrets/KV or restore OAuth snapshots as rollback.

## Evidence and limits

Local checks pass: 94 Vitest tests, 19 workerd checks (11 boundary assertions plus eight public-smoke scenarios), credential-pattern scan, formatting/typecheck/lint. JWT-fix dry-run bundle: 1316.18 KiB, gzip 231.26 KiB. Dependencies are unchanged by the fix and acceptance documentation.

Completed gates: account/existing-Worker verification, controlled deployment, 100% version traffic, all seven bindings preserved, public smoke checks, manual Dashboard logging confirmation and initial authenticated ChatGPT tools. Variable values and KV references were compared in memory; secret values were not read. Remaining: refresh token rotation acceptance. Future deploy/rollback/remote changes still require explicit approval; the public repository contains no private deployment identifiers.

Official sources: [Wrangler deploy/keep-vars](https://developers.cloudflare.com/workers/wrangler/commands/workers/), [upload version keep_bindings](https://developers.cloudflare.com/api/workers/legacy/scripts/versions/methods/create/), [configuration](https://developers.cloudflare.com/workers/wrangler/configuration/), [rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/). Installed Wrangler source/schema were also inspected; do not generalize these results to a different version.
