// Every Next.js cache key starts with the BUILD_ID, so each deploy orphans the previous build's
//   entries. They are never read again but fill up the Redis we share with the Rails cache.
//   This deletes every key in the Next.js database that does not belong to the running build.
import { readFileSync } from "node:fs";
import { createClient } from "redis";

// @trieb.work/nextjs-turbo-redis-cache uses database 1 unless VERCEL_ENV is "production".
const NEXT_CACHE_DATABASE = 1;
const LOCK_TTL_SECONDS = 60 * 60;
const SCAN_BATCH_SIZE = 1000;
const UNLINK_BATCH_SIZE = 500;

const currentPrefix =
  process.env.KEY_PREFIX || readFileSync(".next/BUILD_ID", "utf8").trim();

if (!currentPrefix) {
  throw new Error(
    "Refusing to purge: could not determine the current key prefix",
  );
}

const client = createClient({
  url: process.env.REDIS_URL,
  database: NEXT_CACHE_DATABASE,
});
await client.connect();

// All tasks of a deploy run this; the lock key carries the current prefix, so it survives the purge.
const acquired = await client.set(`${currentPrefix}__stale_purge_lock__`, "1", {
  NX: true,
  EX: LOCK_TTL_SECONDS,
});

if (acquired) {
  const allKeys = await Array.fromAsync(
    client.scanIterator({ COUNT: SCAN_BATCH_SIZE }),
  );
  const staleKeys = allKeys.filter((key) => !key.startsWith(currentPrefix));

  const batches = Array.from(
    { length: Math.ceil(staleKeys.length / UNLINK_BATCH_SIZE) },
    (_, i) =>
      staleKeys.slice(i * UNLINK_BATCH_SIZE, (i + 1) * UNLINK_BATCH_SIZE),
  );
  const unlinkedCounts = await Promise.all(
    batches.map((batch) => client.unlink(batch)),
  );
  const unlinked = unlinkedCounts.reduce((sum, count) => sum + count, 0);

  console.log(
    `purge-stale-cache: unlinked ${unlinked} keys not prefixed with ${currentPrefix}`,
  );
}

await client.quit();
