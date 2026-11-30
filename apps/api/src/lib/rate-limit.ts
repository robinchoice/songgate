import { type Database, rateLimits } from '@app/db';
import { lt, sql } from 'drizzle-orm';
import type { Context } from 'hono';

// Fixed-window counters in Postgres, so all API instances share them and a
// restart keeps them. `name` keeps the keys of different limits apart.
export function rateLimit(name: string, limit: number, windowMs: number) {
  let nextSweep = 0;

  return {
    // Counts `amount` hits for `key`; false, without counting them, if they
    // would go over the limit, so a rejected batch leaves the rest of the quota.
    async hit(db: Database, key: string, amount = 1) {
      if (Date.now() >= nextSweep) {
        nextSweep = Date.now() + windowMs;
        await db.delete(rateLimits).where(lt(rateLimits.resetAt, new Date()));
      }

      // An expired window starts over. Both CASEs see the old row.
      const [row] = await db
        .insert(rateLimits)
        .values({ key: `${name}:${key}`, count: amount, resetAt: new Date(Date.now() + windowMs) })
        .onConflictDoUpdate({
          target: rateLimits.key,
          set: {
            count: sql`case when ${rateLimits.resetAt} <= now() then ${amount} else ${rateLimits.count} + ${amount} end`,
            resetAt: sql`case when ${rateLimits.resetAt} <= now() then excluded.reset_at else ${rateLimits.resetAt} end`,
          },
          setWhere: sql`${rateLimits.resetAt} <= now() or ${rateLimits.count} + ${amount} <= ${limit}`,
        })
        .returning({ count: rateLimits.count });
      return row !== undefined && row.count <= limit;
    },
  };
}

// Traefik sets X-Forwarded-For and the web app passes it through. Its last
// entry is the address Traefik saw.
export function clientIp(c: Context) {
  return c.req.header('x-forwarded-for')?.split(',').at(-1)?.trim() || 'unknown';
}
