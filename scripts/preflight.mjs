// Local-only Wrangler dry-run. This script cannot deploy or load operator credentials.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const configPath = resolve(root, "wrangler.production.jsonc");
const config = JSON.parse(readFileSync(configPath, "utf8"));
// The private file contains deployment identifiers only, never vars or credentials.
const template = JSON.parse(
  readFileSync(resolve(root, "wrangler.production.example.json"), "utf8"),
);
assert.deepEqual(
  { ...config, account_id: template.account_id },
  template,
  "Unexpected production configuration drift; review before dry-run",
);
assert.equal(config.name, "grimoire-mcp");
assert.ok(
  config.account_id === template.account_id ||
    /^[a-f0-9]{32}$/.test(config.account_id),
  "Invalid account identifier",
);
const local = resolve(root, ".wrangler/preflight");
mkdirSync(local, { recursive: true });
writeFileSync(resolve(local, "empty.env"), "");
for (const directory of ["profile", "config", "tmp"])
  mkdirSync(resolve(local, directory), { recursive: true });
// Allowlist only OS execution variables; no inherited tokens, NODE_OPTIONS or dotenv.
// Child-only profile locations keep Wrangler logs/preferences inside this repository.
const childEnv = {};
for (const key of [
  "SystemRoot",
  "WINDIR",
  "ComSpec",
  "PATH",
  "Path",
  "PATHEXT",
]) {
  if (process.env[key]) childEnv[key] = process.env[key];
}
Object.assign(childEnv, {
  USERPROFILE: resolve(local, "profile"),
  APPDATA: resolve(local, "config"),
  LOCALAPPDATA: resolve(local, "config"),
  XDG_CONFIG_HOME: resolve(local, "config"),
  TEMP: resolve(local, "tmp"),
  TMP: resolve(local, "tmp"),
  WRANGLER_SEND_METRICS: "false",
  WRANGLER_LOG_PATH: resolve(local, "wrangler.log"),
  CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV: "false",
  CI: "true",
});
const uploadPath = resolve(local, "upload.multipart");
const result = spawnSync(
  process.execPath,
  [
    resolve(root, "node_modules/wrangler/bin/wrangler.js"),
    "deploy",
    "--config",
    configPath,
    "--name",
    "grimoire-mcp",
    "--keep-vars",
    "--dry-run",
    "--env-file",
    resolve(local, "empty.env"),
    "--outfile",
    uploadPath,
  ],
  { cwd: local, env: childEnv, stdio: "inherit" },
);
if (result.error) throw result.error;
assert.equal(result.status, 0, "Wrangler dry-run failed");
const multipart = readFileSync(uploadPath, "utf8");
const boundary = multipart.slice(2, multipart.indexOf("\r\n"));
const form = await new globalThis.Response(multipart, {
  headers: { "Content-Type": "multipart/form-data; boundary=" + boundary },
}).formData();
const metadata = JSON.parse(form.get("metadata"));
assert.deepEqual(
  metadata.keep_bindings,
  template.unsafe.metadata.keep_bindings,
);
assert.deepEqual(metadata.bindings, []);
assert.equal(metadata.observability.enabled, false);
assert.equal(metadata.observability.logs.invocation_logs, false);
assert.equal(metadata.logpush, false);
assert.equal(metadata.compatibility_date, template.compatibility_date);
process.stdout.write(
  "Dry-run upload verified: no new binding values; vars, secrets and KV preservation requested; logs disabled.\n",
);
process.stdout.write(
  config.account_id === template.account_id
    ? "DEPLOYMENT BLOCKER: operator must pin the existing account ID in the ignored config and confirm the Worker exists there.\n"
    : "Account ID format checked only; remote account/Worker identity still requires operator verification.\n",
);
