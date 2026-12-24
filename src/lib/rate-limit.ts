/**
 * A small limit per visitor so one person cannot use up the Sarvam credit.
 * Counts live in memory, so each server instance counts separately.
 */
const WINDOW_MS = 60_000;
const MAX_VISITORS = 5_000;

export function createRateLimiter(limit: number, now: () => number = Date.now) {
  const visitors = new Map<string, { count: number; resetAt: number }>();
  return function allow(visitor: string): boolean {
    const time = now();
    const entry = visitors.get(visitor);
    if (entry && entry.resetAt > time) return ++entry.count <= limit;
    if (visitors.size >= MAX_VISITORS) {
      for (const [key, value] of visitors) if (value.resetAt <= time) visitors.delete(key);
      if (visitors.size >= MAX_VISITORS) return false;
    }
    visitors.set(visitor, { count: 1, resetAt: time + WINDOW_MS });
    return true;
  };
}
