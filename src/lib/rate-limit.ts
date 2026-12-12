/**
 * Demo-grade rate limiting for the public /api/chat endpoint.
 *
 * What this is: an in-process fixed-window counter (per-IP + a global cap),
 * so a single browser session (or a tight burst of bot probes) cannot burn the
 * server-side OpenUI Gateway key by hammering the endpoint.
 *
 * Fixed-window (not sliding): a caller can briefly exceed the limit at a window
 * boundary (up to the full limit in each of two adjacent windows). That is the
 * documented behavior, not a bug.
 *
 * What this is NOT (read this before calling it "secure"): it is per-process
 * and per-instance. On serverless deployments (Vercel) each cold-start/instance
 * gets fresh counters, the `x-forwarded-for` header it keys on is spoofable when
 * the platform doesn't overwrite it, and a distributed flood can bypass it by
 * rotating IPs. It is a demo-grade control — not an authentication boundary.
 * A production deployment should add an edge-level limiter (Vercel/Cloudflare)
 * or a shared store (e.g. Upstash) plus rate-limit-aware auth.
 */

export interface RateLimitOptions {
  /** Maximum requests per minute from one client IP. */
  perIpRequests: number;
  /** Maximum requests per minute across the whole process, from any IP. */
  globalRequests: number;
  /** Fixed-window length in ms (default 60_000). */
  windowMs?: number;
  /** Clock — injectable for tests. Defaults to Date.now. */
  now?: () => number;
  /** Hard cap on tracked per-IP buckets (spoofed-IP bound). Default 1024. */
  maxBuckets?: number;
}

export interface RateDecision {
  ok: boolean;
  reason: "allowed" | "per-ip" | "global";
  /** Remaining requests in the caller's per-IP window. */
  remaining: number;
  /** Seconds to wait before the call is allowed again (≥1 when blocked). */
  retryAfterSeconds: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

export class RateLimiter {
  private buckets = new Map<string, Bucket>();
  private globalBucket: Bucket = { count: 0, resetAt: 0 };
  private lastSweep = 0;
  private readonly windowMs: number;
  private readonly now: () => number;
  private readonly maxBuckets: number;

  constructor(private readonly options: RateLimitOptions) {
    if (!Number.isInteger(options.perIpRequests) || options.perIpRequests < 1) {
      throw new Error("perIpRequests must be a positive integer");
    }
    if (!Number.isInteger(options.globalRequests) || options.globalRequests < 1) {
      throw new Error("globalRequests must be a positive integer");
    }
    this.windowMs = options.windowMs ?? 60_000;
    this.now = options.now ?? (() => Date.now());
    this.maxBuckets = options.maxBuckets ?? 1024;
  }

  /** Current per-IP bucket count for tests (not part of the public API). */
  get trackedBuckets(): number {
    return this.buckets.size;
  }

  private sweep(now: number) {
    if (now - this.lastSweep < this.windowMs) return;
    this.lastSweep = now;
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
    if (this.buckets.size > this.maxBuckets) {
      // Keep the most recently touched buckets; never grow without bound.
      const keys = [...this.buckets.keys()].slice(0, this.buckets.size - this.maxBuckets);
      for (const k of keys) this.buckets.delete(k);
    }
  }

  check(ip: string): RateDecision {
    const now = this.now();
    this.sweep(now);

    // Global cap first (the cheapest ceiling for the process).
    if (this.globalBucket.resetAt <= now) {
      this.globalBucket = { count: 0, resetAt: now + this.windowMs };
    }
    if (this.globalBucket.count >= this.options.globalRequests) {
      return {
        ok: false,
        reason: "global",
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((this.globalBucket.resetAt - now) / 1000)),
      };
    }

    // Per-IP window.
    let bucket = this.buckets.get(ip);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + this.windowMs };
      this.buckets.set(ip, bucket);
    }

    if (bucket.count >= this.options.perIpRequests) {
      return {
        ok: false,
        reason: "per-ip",
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
      };
    }

    bucket.count += 1;
    this.globalBucket.count += 1;
    return {
      ok: true,
      reason: "allowed",
      remaining: Math.max(0, this.options.perIpRequests - bucket.count),
      retryAfterSeconds: 0,
    };
  }
}

/**
 * Best-effort client IP label for the limiter. Trusts the platform headers
 * (Vercel and most proxies replace/overwrite them) and never stores the IP
 * anywhere beyond this call — it is used only as a map key, in memory.
 */
export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  const real = req.headers.get("x-real-ip");
  if (real?.trim()) return real.trim();
  return "unknown";
}
