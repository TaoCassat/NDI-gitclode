// Rate-limit simple en mémoire par IP (protège le quota Mistral en ligne).
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 15;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(req: Request): { ok: boolean; retryAfterSec?: number } {
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
  const now = Date.now();
  const bucket = rateBuckets.get(ip);

  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return { ok: true };
  }

  if (bucket.count >= MAX_REQUESTS_PER_WINDOW) {
    return { ok: false, retryAfterSec: Math.ceil((bucket.resetAt - now) / 1000) };
  }

  bucket.count += 1;
  return { ok: true };
}
