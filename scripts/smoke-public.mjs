// Read-only, anonymous HTTP checks. Never accepts credentials or calls Auth0.
import assert from "node:assert/strict";
import process from "node:process";
import { pathToFileURL, URL } from "node:url";

export async function runPublicSmoke(
  origin,
  issuer,
  fetcher = globalThis.fetch,
) {
  assert.equal(
    new URL(origin).origin,
    origin,
    "Use an HTTPS origin without trailing slash",
  );
  assert.equal(new URL(origin).protocol, "https:");
  assert.equal(
    new URL(issuer).origin + "/",
    issuer,
    "Issuer must be an HTTPS origin with trailing slash",
  );
  assert.equal(new URL(issuer).protocol, "https:");
  let checks = 0;
  const request = (path, init = {}) =>
    fetcher(origin + path, {
      ...init,
      redirect: "error",
      signal: globalThis.AbortSignal.timeout(10000),
    });
  const health = await request("/health");
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: "ok" });
  checks++;
  for (const path of [
    "/.well-known/oauth-protected-resource",
    "/.well-known/oauth-protected-resource/mcp",
  ]) {
    const response = await request(path);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      resource: origin + "/mcp",
      authorization_servers: [issuer],
      scopes_supported: ["mcp:read"],
      bearer_methods_supported: ["header"],
    });
    checks++;
  }
  for (const method of ["initialize", "tools/list", "tools/call"]) {
    const response = await request("/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: {} }),
    });
    assert.equal(
      response.status,
      401,
      "Anonymous MCP must return 401, including initialization/discovery",
    );
    assert.ok(
      response.headers
        .get("WWW-Authenticate")
        ?.includes(
          'resource_metadata="' +
            origin +
            '/.well-known/oauth-protected-resource/mcp"',
        ),
    );
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    checks++;
  }
  assert.equal(
    (
      await request("/mcp", {
        headers: { Authorization: "Bearer synthetic-legacy-credential" },
      })
    ).status,
    401,
  );
  checks++;
  assert.equal((await request("/callback")).status, 404);
  checks++;
  return checks;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [origin, issuer] = process.argv.slice(2);
  assert.ok(
    origin && issuer,
    "Usage: node scripts/smoke-public.mjs HTTPS_ORIGIN HTTPS_AUTH0_ISSUER",
  );
  const count = await runPublicSmoke(origin, issuer);
  process.stdout.write(
    "Public smoke: " +
      count +
      " checks passed. Authenticated ChatGPT/refresh acceptance remains separate.\n",
  );
}
