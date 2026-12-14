import type { Request, Response, NextFunction } from 'express';
import { redis } from '../lib/redis';
import type { AuthenticatedRequest } from '../types/express';

function checkLimitInMemory(
  store: Map<string, { count: number; resetAt: number }>,
  userId: string,
  maxRequests: number,
  windowSeconds: number
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const entry = store.get(userId);

  if (!entry || entry.resetAt <= now) {
    if (!entry && store.size >= 10_000) {
      for (const [owner, bucket] of store) if (bucket.resetAt <= now) store.delete(owner);
      if (store.size >= 10_000) return { allowed: false, retryAfterSeconds: 60 };
    }
    store.set(userId, { count: 1, resetAt: now + windowSeconds * 1000 });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  entry.count += 1;
  if (entry.count > maxRequests) {
    return { allowed: false, retryAfterSeconds: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

// Atomically count and establish/repair expiry so outages cannot leave a permanent bucket.
const redisWindow=`local count=redis.call('INCR',KEYS[1])
local ttl=redis.call('TTL',KEYS[1])
if ttl < 0 then redis.call('EXPIRE',KEYS[1],ARGV[1]); ttl=tonumber(ARGV[1]) end
return {count,ttl}`;
async function checkLimit(
  store: Map<string, { count: number; resetAt: number }>,
  keyPrefix: string,
  userId: string,
  maxRequests: number,
  windowSeconds: number
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  if (!redis) return checkLimitInMemory(store, userId, maxRequests, windowSeconds);

  const key = `${keyPrefix}:${userId}`;
  let timer:ReturnType<typeof setTimeout>|undefined;
  try {
    const deadline=new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('RATE_LIMIT_TIMEOUT')),2000);});
    const [count,ttl] = await Promise.race([redis.eval<number[],[number,number]>(redisWindow,[key],[windowSeconds]),deadline]);
    if (!Number.isFinite(count)||!Number.isFinite(ttl))return {allowed:false,retryAfterSeconds:60};
    if (count > maxRequests) return { allowed: false, retryAfterSeconds: Math.max(1,ttl) };
    return { allowed: true, retryAfterSeconds: 0 };
  } catch (error) {
    console.error(`Rate limit Redis unavailable (${keyPrefix}); AI budget requests denied.`);
    void error;
    return { allowed: false, retryAfterSeconds: 60 };
  }finally{clearTimeout(timer);}
}

/**
 * Builds a per-user rate-limiting middleware. Must run after `requireAuth`.
 * Redis-backed (shared across instances) with an in-memory fallback for
 * local development without Redis. Redis outages deny calls to preserve budgets.
 */
export function createUserRateLimit(keyPrefix: string, maxRequests: number, windowSeconds: number, shared = true) {
  const memoryStore = new Map<string, { count: number; resetAt: number }>();

  return async function userRateLimit(req: Request, res: Response, next: NextFunction) {
    const userId = (req as AuthenticatedRequest).user?.id;
    if (!userId) return next();

    const { allowed, retryAfterSeconds } = shared
      ? await checkLimit(memoryStore, keyPrefix, userId, maxRequests, windowSeconds)
      : checkLimitInMemory(memoryStore, userId, maxRequests, windowSeconds);
    if (!allowed) {
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        success: false,
        error: `Rate limit reached. Please try again in ${Math.max(1, Math.ceil(retryAfterSeconds / 60))} minute(s).`,
      });
    }

    next();
  };
}

export const aiRateLimit = createUserRateLimit('ai-rate', 30, 60 * 60);
