import { afterEach, expect, it, vi } from "vitest";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { createWorker } from "../src/index";
import { env, jwk, pair, rpc, token } from "./helpers";

afterEach(() => vi.unstubAllGlobals());

const otherPair = await generateKeyPair("RS256");
const otherJwk = {
  ...(await exportJWK(otherPair.publicKey)),
  kid: "other-synthetic-key",
};

it.each([undefined, "", null, 42, {}, []])(
  "rejects missing, empty or invalid kid %j before fetching a multi-key JWKS",
  async (kid) => {
    const fetchKeys = vi.fn(async () =>
      Response.json({ keys: [jwk, otherJwk] }),
    );
    vi.stubGlobal("fetch", fetchKeys);
    // Encode untrusted header types directly; signing APIs correctly reject some.
    const header = btoa(JSON.stringify({ alg: "RS256", kid }))
      .replace(/=/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");
    const response = await createWorker().fetch(
      new Request(env.PUBLIC_ORIGIN + "/mcp", {
        headers: { Authorization: "Bearer " + header + ".e30.invalid" },
      }),
      env,
    );
    expect(response.status).toBe(401);
    expect(response.headers.get("WWW-Authenticate")).toContain(
      'error="invalid_token"',
    );
    expect(fetchKeys).not.toHaveBeenCalled();
  },
);

it.each([true, false])(
  "validates owner signatures against a multi-key remote JWKS (valid=%s)",
  async (valid) => {
    const fetchKeys = vi.fn(async () =>
      Response.json({ keys: [jwk, otherJwk] }),
    );
    vi.stubGlobal("fetch", fetchKeys);
    const response = await createWorker().fetch(
      new Request(env.PUBLIC_ORIGIN + "/mcp", {
        method: "POST",
        headers: {
          Authorization:
            "Bearer " +
            (await token({}, valid ? pair.privateKey : otherPair.privateKey)),
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
        },
        body: JSON.stringify(rpc("ping")),
      }),
      env,
    );
    expect(response.status).toBe(valid ? 200 : 401);
    expect(fetchKeys).toHaveBeenCalledTimes(1);
    if (valid) expect(await response.text()).toContain('"result":{}');
    else
      expect(response.headers.get("WWW-Authenticate")).toContain(
        'error="invalid_token"',
      );
  },
);

it("preserves 503 for duplicate matching kid in a remote JWKS", async () => {
  const fetchKeys = vi.fn(async () =>
    Response.json({ keys: [jwk, { ...otherJwk, kid: jwk.kid }] }),
  );
  vi.stubGlobal("fetch", fetchKeys);
  const response = await createWorker().fetch(
    new Request(env.PUBLIC_ORIGIN + "/mcp", {
      headers: { Authorization: "Bearer " + (await token()) },
    }),
    env,
  );
  expect(response.status).toBe(503);
  expect(await response.text()).toBe("Service unavailable");
  expect(response.headers.has("WWW-Authenticate")).toBe(false);
  expect(fetchKeys).toHaveBeenCalledTimes(1);
});

it("preserves 503 when the real JWKS timeout aborts retrieval", async () => {
  let timedOut = false;
  vi.stubGlobal(
    "fetch",
    vi.fn((_input: unknown, init: RequestInit) => {
      const signal = init.signal;
      if (!signal) throw new Error("JWKS fetch must have a timeout signal");
      return new Promise<Response>((_resolve, reject) => {
        signal.addEventListener(
          "abort",
          () => {
            timedOut = true;
            reject(signal.reason);
          },
          { once: true },
        );
      });
    }),
  );
  const response = await createWorker().fetch(
    new Request(env.PUBLIC_ORIGIN + "/mcp", {
      headers: { Authorization: "Bearer " + (await token()) },
    }),
    env,
  );
  expect(timedOut).toBe(true);
  expect(response.status).toBe(503);
  expect(await response.text()).toBe("Service unavailable");
  expect(response.headers.has("WWW-Authenticate")).toBe(false);
}, 10000);

it("fetches only configured JWKS and caches keys, never authorization decisions", async () => {
  const fetchKeys = vi.fn(async (input: string | URL | Request) => {
    expect(String(input)).toBe(env.AUTH0_ISSUER + ".well-known/jwks.json");
    return Response.json({ keys: [jwk] });
  });
  vi.stubGlobal("fetch", fetchKeys);
  const app = createWorker();
  const good = await token();
  const bad = await token({ sub: "auth0|other" });
  const statuses = await Promise.all(
    Array.from({ length: 20 }, async (_, i) => {
      const response = await app.fetch(
        new Request(env.PUBLIC_ORIGIN + "/mcp", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + (i % 2 ? bad : good),
            "Content-Type": "application/json",
            Accept: "application/json, text/event-stream",
          },
          body: JSON.stringify(rpc("ping")),
        }),
        env,
      );
      return response.status;
    }),
  );
  expect(statuses).toEqual(
    Array.from({ length: 20 }, (_, i) => (i % 2 ? 403 : 200)),
  );
  expect(fetchKeys).toHaveBeenCalledTimes(1);
  expect(String(fetchKeys.mock.calls[0]?.[0])).toBe(
    env.AUTH0_ISSUER + ".well-known/jwks.json",
  );
});

it("rejects an unknown key without following token-supplied key URLs", async () => {
  const fetchKeys = vi.fn(async (input: string | URL | Request) => {
    expect(String(input)).toBe(env.AUTH0_ISSUER + ".well-known/jwks.json");
    return Response.json({ keys: [jwk, otherJwk] });
  });
  vi.stubGlobal("fetch", fetchKeys);
  const now = Math.floor(Date.now() / 1000);
  const jwt = await new SignJWT({
    iss: env.AUTH0_ISSUER,
    aud: env.PUBLIC_ORIGIN + "/mcp",
    sub: env.OWNER_SUB,
    scope: "mcp:read",
    iat: now,
    exp: now + 300,
  })
    .setProtectedHeader({
      alg: "RS256",
      kid: "unknown",
      jku: "https://attacker.example/keys",
    })
    .sign(pair.privateKey);
  const response = await createWorker().fetch(
    new Request(env.PUBLIC_ORIGIN + "/mcp", {
      headers: { Authorization: "Bearer " + jwt },
    }),
    env,
  );
  expect(response.status).toBe(401);
  expect(fetchKeys).toHaveBeenCalledTimes(1);
  expect(String(fetchKeys.mock.calls[0]?.[0])).toBe(
    env.AUTH0_ISSUER + ".well-known/jwks.json",
  );
});

it.each([503, 200])(
  "fails closed on unavailable or malformed remote JWKS (%s)",
  async (status) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("invalid JWKS", { status })),
    );
    const response = await createWorker().fetch(
      new Request(env.PUBLIC_ORIGIN + "/mcp", {
        headers: { Authorization: "Bearer " + (await token()) },
      }),
      env,
    );
    expect(response.status).toBe(503);
    expect(await response.text()).toBe("Service unavailable");
  },
);

it("concurrent legacy token exchanges cannot issue credentials", async () => {
  const app = createWorker();
  const responses = await Promise.all(
    Array.from({ length: 8 }, () =>
      app.fetch(
        new Request(env.PUBLIC_ORIGIN + "/token", {
          method: "POST",
          body: "grant_type=authorization_code&code=synthetic",
        }),
        env,
      ),
    ),
  );
  for (const response of responses) {
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("Not found");
    expect(response.headers.has("Set-Cookie")).toBe(false);
  }
});
