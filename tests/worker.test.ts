import { describe, it, expect } from "vitest";
import { worker, env, call, rpc, token } from "./helpers";

describe("protected Worker and MCP protocol", () => {
  it.each(["initialize", "tools/list", "tools/call"])(
    "protects anonymous %s",
    async (method) => {
      const r = await call(rpc(method), { Authorization: "" });
      expect(r.status).toBe(401);
      expect(r.headers.get("WWW-Authenticate")).toContain(
        "/.well-known/oauth-protected-resource/mcp",
      );
    },
  );
  it.each(["GET", "DELETE", "PUT"])(
    "requires authentication for %s too",
    async (method) => {
      expect(
        (
          await worker.fetch(
            new Request(env.PUBLIC_ORIGIN + "/mcp", { method }),
            env,
          )
        ).status,
      ).toBe(401);
    },
  );
  it("initializes legacy protocol", async () => {
    const r = await call(
      rpc("initialize", {
        protocolVersion: "2025-11-25",
        capabilities: {},
        clientInfo: { name: "test", version: "1" },
      }),
    );
    expect(r.status).toBe(200);
    expect(await r.text()).toContain("2025-11-25");
  });
  it("negotiates unsupported legacy version", async () => {
    const r = await call(
      rpc("initialize", {
        protocolVersion: "1900-01-01",
        capabilities: {},
        clientInfo: { name: "test", version: "1" },
      }),
    );
    expect(r.status).toBe(200);
    expect(await r.text()).not.toContain("1900-01-01");
  });
  it("discovers modern protocol", async () => {
    const r = await call(
      rpc("server/discover", {
        _meta: {
          "io.modelcontextprotocol/protocolVersion": "2026-07-28",
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      }),
      { "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "server/discover" },
    );
    expect(r.status).toBe(200);
    expect(await r.text()).toContain("grimoire");
  });
  it("discovers exactly two read-only tools", async () => {
    const raw = await (await call(rpc("tools/list"))).text();
    const line = raw.split("\n").find((l) => l.startsWith("data: "));
    const data = JSON.parse(line ? line.slice(6) : raw) as {
      result: {
        tools: { name: string; annotations: { readOnlyHint: boolean } }[];
      };
    };
    expect(data.result.tools.map((t) => t.name).sort()).toEqual([
      "ping",
      "read_note",
    ]);
    expect(data.result.tools.every((t) => t.annotations.readOnlyHint)).toBe(
      true,
    );
  });
  it.each(["ping", "read_note"])("invokes %s", async (name) => {
    const r = await call(rpc("tools/call", { name, arguments: {} }));
    expect(r.status).toBe(200);
    expect(await r.text()).toContain("structuredContent");
  });
  it.each([
    { name: "unknown", arguments: {} },
    { name: "ping", arguments: { extra: true } },
    { name: "create_page", arguments: {} },
  ])("rejects invalid operation %j", async (params) => {
    expect(await (await call(rpc("tools/call", params))).text()).toMatch(
      /error|isError/,
    );
  });
  it.each(["{", "[]", '{"wrong":true}'])(
    "rejects malformed JSON/RPC %s",
    async (body) => {
      expect((await call(body)).status).toBeGreaterThanOrEqual(400);
    },
  );
  it("rejects unsupported RPC method", async () => {
    expect(await (await call(rpc("unknown"))).text()).toContain("error");
  });
  it("validates content type and negotiation", async () => {
    expect(
      (await call(rpc("ping"), { "Content-Type": "text/plain" })).status,
    ).toBe(415);
    expect((await call(rpc("ping"), { Accept: "text/plain" })).status).toBe(
      406,
    );
  });
  it("handles initialized notification", async () => {
    expect(
      (await call({ jsonrpc: "2.0", method: "notifications/initialized" }))
        .status,
    ).toBe(202);
  });
  it("rejects oversized request", async () => {
    expect((await call("x".repeat(65537))).status).toBe(413);
  });
  it("rejects unsupported HTTP method after authorization", async () => {
    expect(
      (
        await worker.fetch(
          new Request(env.PUBLIC_ORIGIN + "/mcp", {
            method: "PUT",
            headers: { Authorization: "Bearer " + (await token()) },
          }),
          env,
        )
      ).status,
    ).toBe(405);
  });
  it.each([
    "/.well-known/oauth-protected-resource",
    "/.well-known/oauth-protected-resource/mcp",
  ])("publishes minimal metadata at %s", async (path) => {
    const r = await worker.fetch(new Request(env.PUBLIC_ORIGIN + path), env);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({
      resource: env.PUBLIC_ORIGIN + "/mcp",
      authorization_servers: [env.AUTH0_ISSUER],
      scopes_supported: ["mcp:read"],
      bearer_methods_supported: ["header"],
    });
  });
  it("only serves metadata over GET", async () => {
    expect(
      (
        await worker.fetch(
          new Request(
            env.PUBLIC_ORIGIN + "/.well-known/oauth-protected-resource",
            { method: "POST" },
          ),
          env,
        )
      ).status,
    ).toBe(405);
  });
  it.each([
    "/callback?code=synthetic-secret",
    "/authorize?redirect_uri=https://evil.example",
    "/oauth/token",
    "/oauth/register",
    "/.well-known/oauth-authorization-server",
    "/private",
    "/mcp/extra",
  ])("has no legacy or unknown route %s", async (path) => {
    const r = await worker.fetch(new Request(env.PUBLIC_ORIGIN + path), env);
    expect(r.status).toBe(404);
    expect(r.headers.get("Location")).toBeNull();
    expect(await r.text()).not.toContain("synthetic-secret");
  });
  it.each(["PUBLIC_ORIGIN", "AUTH0_ISSUER", "OWNER_SUB"] as const)(
    "fails closed without %s",
    async (key) => {
      expect(
        (
          await worker.fetch(new Request(env.PUBLIC_ORIGIN + "/mcp"), {
            ...env,
            [key]: "",
          })
        ).status,
      ).toBe(503);
    },
  );
  it.each([
    { PUBLIC_ORIGIN: "http://grimoire.example" },
    { PUBLIC_ORIGIN: "https://grimoire.example/" },
    { AUTH0_ISSUER: "https://tenant.example" },
    { AUTH0_ISSUER: "https://tenant.example/path/" },
    { AUTH0_ISSUER: "https://user:pass@tenant.example/" },
    { OWNER_SUB: "replace-owner" },
  ])("rejects invalid configuration %j", async (change) => {
    expect(
      (
        await worker.fetch(new Request(env.PUBLIC_ORIGIN + "/mcp"), {
          ...env,
          ...change,
        })
      ).status,
    ).toBe(503);
  });
  it("validates origin and host", async () => {
    expect(
      (await call(rpc("ping"), { Origin: "https://evil.example" })).status,
    ).toBe(403);
    expect(
      (await worker.fetch(new Request("https://evil.example/mcp"), env)).status,
    ).toBe(403);
  });
  it("does not accept query tokens", async () => {
    expect(
      (
        await worker.fetch(
          new Request(
            env.PUBLIC_ORIGIN + "/mcp?access_token=" + (await token()),
          ),
          env,
        )
      ).status,
    ).toBe(401);
  });
  it("returns minimal liveness independently of auth configuration", async () => {
    expect(
      await (
        await worker.fetch(new Request(env.PUBLIC_ORIGIN + "/health"), {
          ...env,
          OWNER_SUB: "",
        })
      ).json(),
    ).toEqual({ status: "ok" });
  });
  it("applies security headers to authorization failures", async () => {
    const r = await call(rpc("ping"), { Authorization: "" });
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    expect(r.headers.get("Referrer-Policy")).toBe("no-referrer");
    expect(r.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });
});
