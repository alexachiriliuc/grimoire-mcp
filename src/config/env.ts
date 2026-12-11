export interface Env {
  PUBLIC_ORIGIN: string;
  AUTH0_ISSUER: string;
  OWNER_SUB: string;
}
export const READ_SCOPE = "mcp:read";
export function validateConfig(env: Env): void {
  for (const key of ["PUBLIC_ORIGIN", "AUTH0_ISSUER", "OWNER_SUB"] as const) {
    if (
      typeof env[key] !== "string" ||
      !env[key] ||
      env[key] !== env[key].trim() ||
      env[key].startsWith("replace-")
    )
      throw new Error("Configuration unavailable");
  }
  const origin = new URL(env.PUBLIC_ORIGIN);
  const issuer = new URL(env.AUTH0_ISSUER);
  if (
    origin.protocol !== "https:" ||
    origin.origin !== env.PUBLIC_ORIGIN ||
    issuer.protocol !== "https:" ||
    issuer.origin + "/" !== env.AUTH0_ISSUER ||
    /\s/.test(env.OWNER_SUB) ||
    [...env.OWNER_SUB].some(
      (c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127,
    )
  )
    throw new Error("Configuration unavailable");
}
