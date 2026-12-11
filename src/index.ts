import { validateConfig, READ_SCOPE, type Env } from "./config/env";
import { authorize, auth0Keys } from "./auth/access-token";
import type { JWTVerifyGetKey } from "jose";
import { mcp } from "./mcp/server";
import { limitBody, secure } from "./security/http";

// Test injection supplies signing keys only: the actual JWT and authorization boundary still runs.
export function createWorker(testKeys?: JWTVerifyGetKey) {
  let cached: { issuer: string; keys: JWTVerifyGetKey } | undefined;
  return {
    async fetch(req: Request, env: Env): Promise<Response> {
      const url = new URL(req.url);
      if (url.pathname === "/health" && req.method === "GET")
        return secure(Response.json({ status: "ok" }));
      try {
        validateConfig(env);
      } catch {
        return secure(new Response("Service unavailable", { status: 503 }));
      }
      if (
        url.origin !== env.PUBLIC_ORIGIN ||
        (req.headers.has("Origin") &&
          req.headers.get("Origin") !== env.PUBLIC_ORIGIN)
      )
        return secure(new Response("Forbidden", { status: 403 }));
      const metadataPath = "/.well-known/oauth-protected-resource/mcp";
      if (
        [metadataPath, "/.well-known/oauth-protected-resource"].includes(
          url.pathname,
        )
      ) {
        if (req.method !== "GET")
          return secure(
            new Response("Method not allowed", {
              status: 405,
              headers: { Allow: "GET" },
            }),
          );
        return secure(
          Response.json({
            resource: env.PUBLIC_ORIGIN + "/mcp",
            authorization_servers: [env.AUTH0_ISSUER],
            scopes_supported: [READ_SCOPE],
            bearer_methods_supported: ["header"],
          }),
        );
      }
      // No OAuth server, callback, registration or legacy-token fallback exists.
      if (url.pathname !== "/mcp")
        return secure(new Response("Not found", { status: 404 }));
      if (!cached || cached.issuer !== env.AUTH0_ISSUER)
        cached = {
          issuer: env.AUTH0_ISSUER,
          keys: testKeys ?? auth0Keys(env.AUTH0_ISSUER),
        };
      const status = await authorize(req, env, cached.keys);
      if (status !== 200) {
        const headers = new Headers();
        if (status === 401 || status === 403)
          headers.set(
            "WWW-Authenticate",
            `Bearer resource_metadata="${env.PUBLIC_ORIGIN + metadataPath}", scope="${READ_SCOPE}", error="${status === 401 ? "invalid_token" : "insufficient_scope"}"`,
          );
        return secure(
          new Response(
            status === 503
              ? "Service unavailable"
              : status === 401
                ? "Unauthorized"
                : "Forbidden",
            { status, headers },
          ),
        );
      }
      if (!["GET", "POST", "DELETE"].includes(req.method))
        return secure(
          new Response("Method not allowed", {
            status: 405,
            headers: { Allow: "GET, POST, DELETE" },
          }),
        );
      try {
        await limitBody(req);
      } catch {
        return secure(new Response("Request too large", { status: 413 }));
      }
      try {
        return secure(await mcp.fetch(req));
      } catch {
        return secure(
          new Response("Request could not be completed", { status: 500 }),
        );
      }
    },
  };
}
export default createWorker();
