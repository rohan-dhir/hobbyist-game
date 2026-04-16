// In-memory sliding-window rate limiter.
// Per serverless instance — imperfect across cold starts / instance fan-out,
// but a reasonable guardrail against single-instance abuse for this MVP.

type Bucket = number[];
const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
  ok: boolean;
  retryAfterMs: number;
}

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const cutoff = now - windowMs;
  const bucket = buckets.get(key) ?? [];
  // Drop entries outside the window
  let i = 0;
  while (i < bucket.length && bucket[i] < cutoff) i++;
  const trimmed = i === 0 ? bucket : bucket.slice(i);

  if (trimmed.length >= limit) {
    const retryAfterMs = trimmed[0] + windowMs - now;
    buckets.set(key, trimmed);
    return { ok: false, retryAfterMs };
  }

  trimmed.push(now);
  buckets.set(key, trimmed);

  // Occasional sweep to avoid unbounded growth
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (v.length === 0 || v[v.length - 1] < cutoff) buckets.delete(k);
    }
  }

  return { ok: true, retryAfterMs: 0 };
}
