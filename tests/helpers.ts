import { generateKeyPair, exportJWK, createLocalJWKSet, SignJWT } from "jose";
import { createWorker } from "../src/index";
import type { Env } from "../src/config/env";
export const pair = await generateKeyPair("RS256");
export const jwk = {
  ...(await exportJWK(pair.publicKey)),
  kid: "synthetic-key",
};
export const keys = createLocalJWKSet({ keys: [jwk] });
export const env: Env = {
  PUBLIC_ORIGIN: "https://grimoire.example",
  AUTH0_ISSUER: "https://tenant.example/",
  OWNER_SUB: "auth0|synthetic-owner",
};
export const worker = createWorker(keys);
export async function token(
  changes: Record<string, unknown> = {},
  key: CryptoKey = pair.privateKey,
  alg = "RS256",
) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({
    iss: env.AUTH0_ISSUER,
    aud: env.PUBLIC_ORIGIN + "/mcp",
    sub: env.OWNER_SUB,
    scope: "mcp:read",
    iat: now,
    exp: now + 300,
    ...changes,
  })
    .setProtectedHeader({ alg, kid: "synthetic-key" })
    .sign(key);
}
export function rpc(method: string, params: unknown = {}) {
  return { jsonrpc: "2.0", id: 1, method, params };
}
export async function call(
  body: unknown = rpc("ping"),
  headers: Record<string, string> = {},
  bindings: Env = env,
) {
  return worker.fetch(
    new Request(bindings.PUBLIC_ORIGIN + "/mcp", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + (await token()),
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        ...headers,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    bindings,
  );
}
