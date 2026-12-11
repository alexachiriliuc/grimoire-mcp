import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import assert from "node:assert/strict";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import process from "node:process";
import { runPublicSmoke } from "./smoke-public.mjs";
const pair = await generateKeyPair("RS256");
const jwk = { ...(await exportJWK(pair.publicKey)), kid: "runtime-test" };
const now = Math.floor(Date.now() / 1000);
const sign = (sub = "auth0|synthetic-owner") =>
  new SignJWT({
    iss: "https://tenant.example/",
    aud: "https://grimoire.example/mcp",
    sub,
    scope: "mcp:read",
    iat: now,
    exp: now + 300,
  })
    .setProtectedHeader({ alg: "RS256", kid: "runtime-test" })
    .sign(pair.privateKey);
const bundle = await build({
  entryPoints: ["src/index.ts"],
  bundle: true,
  write: false,
  format: "esm",
  platform: "neutral",
  mainFields: ["module", "main"],
  conditions: ["workerd"],
  external: ["cloudflare:workers"],
  target: "es2023",
});
const runtime = new Miniflare(
  convertV4MiniflareOptions({
    name: "grimoire-test",
    modules: true,
    script: bundle.outputFiles[0].text,
    compatibilityDate: "2026-12-01",
    compatibilityFlags: ["nodejs_compat", "global_fetch_strictly_public"],
    outboundService: async (request) => {
      assert.equal(request.url, "https://tenant.example/.well-known/jwks.json");
      return globalThis.Response.json({
        keys: [jwk, { ...jwk, kid: "rotation-test" }],
      });
    },
    bindings: {
      PUBLIC_ORIGIN: "https://grimoire.example",
      AUTH0_ISSUER: "https://tenant.example/",
      OWNER_SUB: "auth0|synthetic-owner",
    },
  }),
);
try {
  assert.equal(
    (await runtime.dispatchFetch("https://grimoire.example/health")).status,
    200,
  );
  const denied = await runtime.dispatchFetch("https://grimoire.example/mcp");
  assert.equal(denied.status, 401);
  assert.match(denied.headers.get("WWW-Authenticate"), /resource_metadata/);
  assert.equal(
    (
      await runtime.dispatchFetch(
        "https://grimoire.example/.well-known/oauth-protected-resource/mcp",
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await runtime.dispatchFetch(
        "https://grimoire.example/callback?state=invalid&code=synthetic",
      )
    ).status,
    404,
  );
  const invoke = async (jwt) =>
    runtime.dispatchFetch("https://grimoire.example/mcp", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + jwt,
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "ping", arguments: {} },
      }),
    });
  const authenticated = await invoke(await sign());
  assert.equal(authenticated.status, 200);
  assert.match(await authenticated.text(), /"structuredContent":\{"ok":true\}/);
  assert.equal((await invoke(await sign("auth0|other"))).status, 403);
  assert.equal((await invoke("old:grant:secret")).status, 401);
  const missingKid = await invoke("eyJhbGciOiJSUzI1NiJ9.e30.invalid");
  assert.equal(missingKid.status, 401);
  assert.match(missingKid.headers.get("WWW-Authenticate"), /invalid_token/);
  process.stdout.write(
    "workerd smoke: 11 boundary assertions passed; isolated JWKS URL also verified.\n",
  );
  const publicChecks = await runPublicSmoke(
    "https://grimoire.example",
    "https://tenant.example/",
    (url, init) => runtime.dispatchFetch(url, init),
  );
  assert.equal(publicChecks, 8);
  process.stdout.write(
    "Prepared post-deployment smoke: 8 checks passed against local workerd.\n",
  );
} finally {
  await runtime.dispose();
}
