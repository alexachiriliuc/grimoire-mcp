import {
  createRemoteJWKSet,
  decodeProtectedHeader,
  jwtVerify,
  errors,
  type JWTVerifyGetKey,
} from "jose";
import { READ_SCOPE, type Env } from "../config/env";

export function auth0Keys(issuer: string): JWTVerifyGetKey {
  // Configuration determines the URL; token jku/x5u/iss never choose a key endpoint.
  return createRemoteJWKSet(new URL(".well-known/jwks.json", issuer), {
    timeoutDuration: 5000,
    cacheMaxAge: 600000,
    cooldownDuration: 30000,
  });
}
export async function authorize(
  request: Request,
  env: Env,
  keys: JWTVerifyGetKey,
): Promise<200 | 401 | 403 | 503> {
  const header = request.headers.get("Authorization");
  if (!header || header.length > 16384) return 401;
  const match = header.match(
    /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i,
  );
  if (!match?.[1]) return 401;
  let kid: unknown;
  try {
    ({ kid } = decodeProtectedHeader(match[1]));
  } catch {
    return 401; // Only header parsing failures; JWKS failures are handled below.
  }
  // Auth0 RS256 tokens must identify a key; decoding does not authenticate it.
  if (typeof kid !== "string" || kid.length === 0) return 401;
  try {
    const { payload } = await jwtVerify(match[1], keys, {
      issuer: env.AUTH0_ISSUER,
      audience: env.PUBLIC_ORIGIN + "/mcp",
      algorithms: ["RS256"],
      requiredClaims: ["exp", "iat", "sub"],
      maxTokenAge: 300,
      clockTolerance: 0,
    });
    // Bound the offline-verification revocation window, even if Auth0 is misconfigured.
    if (
      typeof payload.iat !== "number" ||
      typeof payload.exp !== "number" ||
      payload.exp <= payload.iat ||
      payload.exp - payload.iat > 300
    )
      return 401;
    if (payload.sub !== env.OWNER_SUB) return 403;
    // Auth0 RBAC intersects requested scopes with assigned user permissions.
    // Do not substitute the broader `permissions` array for client-granted scopes.
    if (
      typeof payload.scope !== "string" ||
      !payload.scope.split(" ").includes(READ_SCOPE)
    )
      return 403;
    return 200;
  } catch (error) {
    if (
      error instanceof errors.JWTExpired ||
      error instanceof errors.JWTClaimValidationFailed ||
      error instanceof errors.JWTInvalid ||
      error instanceof errors.JWSInvalid ||
      error instanceof errors.JOSEAlgNotAllowed ||
      error instanceof errors.JWSSignatureVerificationFailed ||
      error instanceof errors.JWKSNoMatchingKey
    )
      return 401;
    return 503; // JWKS/network/configuration failures never permit access or leak details.
  }
}
