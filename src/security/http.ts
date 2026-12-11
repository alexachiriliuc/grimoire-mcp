export function secure(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("X-Frame-Options", "DENY");
  headers.set(
    "Content-Security-Policy",
    "default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  );
  headers.set("Strict-Transport-Security", "max-age=31536000");
  headers.delete("Access-Control-Allow-Origin");
  return new Response(response.body, { status: response.status, headers });
}
export async function limitBody(req: Request): Promise<void> {
  if (!req.body) return;
  const reader = req.clone().body!.getReader();
  let size = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > 65536) throw new Error("Too large");
    }
  } finally {
    void reader.cancel();
  }
}
