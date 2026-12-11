import { describe, it, expect, vi } from "vitest";
import { generateKeyPair } from "jose";
import { authorize } from "../src/auth/access-token";
import { createWorker } from "../src/index";
import { keys, token, env, call, rpc } from "./helpers";

describe("Auth0 access token boundary with real signatures", () => {
  it("accepts exact owner, API audience and granted scope", async () => {
    expect((await call()).status).toBe(200);
  });
  it.each([
    { iss: "https://other.example/" },
    { iss: "https://tenant.example" },
    { aud: "client-id" },
    { aud: "https://other.example/mcp" },
    { aud: undefined },
    { exp: 1 },
    { exp: undefined },
    { iat: undefined },
    { iat: Math.floor(Date.now() / 1000) + 60 },
    { nbf: Math.floor(Date.now() / 1000) + 60 },
    { sub: undefined },
    { exp: Math.floor(Date.now() / 1000) + 3600 },
  ])("rejects invalid claims %j", async (claims) => {
    expect(
      (
        await call(rpc("ping"), {
          Authorization: "Bearer " + (await token(claims)),
        })
      ).status,
    ).toBe(401);
  });
  it.each([
    { sub: "auth0|other" },
    { sub: "google-oauth2|other" },
    { scope: "" },
    { scope: undefined },
    { scope: ["mcp:read"] },
    { scope: "mcp:read-all" },
    { scope: "openid profile", permissions: ["mcp:read"] },
  ])("denies owner/permission mismatch %j", async (claims) => {
    expect(
      (
        await call(rpc("ping"), {
          Authorization: "Bearer " + (await token(claims)),
        })
      ).status,
    ).toBe(403);
  });
  it("accepts Auth0 multi-audience tokens containing the API", async () => {
    expect(
      (
        await call(rpc("ping"), {
          Authorization:
            "Bearer " +
            (await token({
              aud: [env.PUBLIC_ORIGIN + "/mcp", env.AUTH0_ISSUER + "userinfo"],
            })),
        })
      ).status,
    ).toBe(200);
  });
  it("rejects invalid signature", async () => {
    const other = await generateKeyPair("RS256");
    expect(
      (
        await call(rpc("ping"), {
          Authorization: "Bearer " + (await token({}, other.privateKey)),
        })
      ).status,
    ).toBe(401);
  });
  it("rejects a different signing algorithm", async () => {
    const other = await generateKeyPair("ES256");
    expect(
      (
        await call(rpc("ping"), {
          Authorization:
            "Bearer " + (await token({}, other.privateKey, "ES256")),
        })
      ).status,
    ).toBe(401);
  });
  it.each([
    "",
    "Bearer garbage",
    "Bearer old:grant:secret",
    "Basic abc",
    "Bearer a.b.c",
    "Bearer a.b.c, Bearer d.e.f",
  ])("rejects malformed or legacy credentials %s", async (header) => {
    expect((await call(rpc("ping"), { Authorization: header })).status).toBe(
      401,
    );
  });
  it("denies owner changed after issuance", async () => {
    expect(
      (await call(rpc("ping"), {}, { ...env, OWNER_SUB: "auth0|new-owner" }))
        .status,
    ).toBe(403);
  });
  it("rejects oversized credential", async () => {
    expect(
      (
        await call(rpc("ping"), {
          Authorization: "Bearer " + "a".repeat(17000) + ".b.c",
        })
      ).status,
    ).toBe(401);
  });
  it("fails closed on key service outage and hides sensitive details", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const app = createWorker(async () => {
        throw new Error("synthetic-secret-canary");
      });
      const r = await app.fetch(
        new Request(env.PUBLIC_ORIGIN + "/mcp", {
          headers: { Authorization: "Bearer " + (await token()) },
        }),
        env,
      );
      expect(r.status).toBe(503);
      expect(await r.text()).toBe("Service unavailable");
      expect(warn).not.toHaveBeenCalled();
      expect(error).not.toHaveBeenCalled();
    } finally {
      vi.restoreAllMocks();
    }
  });
  it("does not accept an unsigned JWT", async () => {
    expect(
      await authorize(
        new Request(env.PUBLIC_ORIGIN + "/mcp", {
          headers: { Authorization: "Bearer eyJhbGciOiJub25lIn0.e30." },
        }),
        env,
        keys,
      ),
    ).toBe(401);
  });
});
