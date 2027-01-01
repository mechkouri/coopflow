import { timingSafeEqual } from "node:crypto";

/**
 * The visitor's network address, for rate limiting. Only headers the visitor cannot choose are believed:
 * `cf-connecting-ip` is written by Cloudflare. Requests forwarded by `pages-alias/` arrive from Cloudflare's own
 * address, so the forwarder names the visitor and proves itself with a shared key.
 */
export function clientAddress(headers: Pick<Headers, "get">, proxyKey: string | undefined): string {
  const given = headers.get("x-coopflow-key");
  if (proxyKey && given && sameText(given, proxyKey)) {
    const forwarded = headers.get("x-coopflow-client");
    if (forwarded) return forwarded;
  }
  return headers.get("cf-connecting-ip") ?? "unknown";
}

function sameText(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
