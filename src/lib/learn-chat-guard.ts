// Request checks for the public Learn assistant endpoint. Pure and tested.

export const MAX_MESSAGES = 6;
export const MAX_CHARS = 500;
export const RATE_LIMIT = 10;
export const RATE_WINDOW_MS = 10 * 60 * 1000;

const PROJECT_ID = "7b9c8ed8-fcea-47bb-bbca-2af72562d55b";
const PUBLISHED_HOST = "maternitycaree.lovable.app";

/** Only the visitor's own questions are accepted: the last 6, 500 characters each. */
export function cleanMessages(input: unknown): { role: "user"; content: string }[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter(
      (m): m is { role: "user"; content: string } =>
        !!m &&
        typeof m === "object" &&
        (m as { role?: unknown }).role === "user" &&
        typeof (m as { content?: unknown }).content === "string" &&
        (m as { content: string }).content.trim() !== "",
    )
    .slice(-MAX_MESSAGES)
    .map((m) => ({ role: "user" as const, content: m.content.trim().slice(0, MAX_CHARS) }));
}

/** True when the browser's Origin is this app itself (same host, its preview or its published site). */
export function isAllowedOrigin(origin: string | null, ownHosts: (string | null | undefined)[]) {
  if (!origin) return false;
  let host: string;
  try {
    host = new URL(origin).host;
  } catch {
    return false;
  }
  return (
    ownHosts.some((h) => !!h && h === host) || host === PUBLISHED_HOST || host.includes(PROJECT_ID)
  );
}

/**
 * Rough per-visitor limit kept in server memory: it resets whenever the server
 * restarts and is not shared between servers, so it only slows casual overuse.
 */
export function createRateLimiter(limit = RATE_LIMIT, windowMs = RATE_WINDOW_MS) {
  const hits = new Map<string, number[]>();
  return (key: string, now: number) => {
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    const allowed = recent.length < limit;
    if (allowed) recent.push(now);
    hits.set(key, recent);
    if (hits.size > 5000)
      for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
    return allowed;
  };
}
