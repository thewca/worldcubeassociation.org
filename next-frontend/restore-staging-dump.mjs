// Runs inside a staging Next.js task through import-dump-staging.sh. Only that task's IAM role can log in
//   to the staging DocumentDB, and the Alpine image has no mongorestore, so this restores with the app's driver.
import { createRequire } from "node:module";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire("/app/");
const { MongoClient, BSON } = require("mongodb");
const { createClient } = require("redis");

// The public dump never contains these, but they must survive the restore even if it ever does.
const CONFIDENTIAL_COLLECTIONS = [
  "users",
  "accounts",
  "sessions",
  "verifications",
];
const INSERT_BATCH_SIZE = 1000;
const DUMP_ONLY_INDEX_OPTIONS = ["v", "ns"];
// @trieb.work/nextjs-turbo-redis-cache uses database 1 unless VERCEL_ENV is "production".
const NEXT_CACHE_DATABASE = 1;

const [dumpDir] = process.argv.slice(2);
const databaseUri = process.env.DATABASE_URI;

if (!databaseUri?.includes("staging")) {
  throw new Error(
    `Refusing to restore into a non-staging database: ${databaseUri}`,
  );
}

function readBsonDocuments(file) {
  const buffer = readFileSync(file);
  const documents = [];

  for (let offset = 0; offset < buffer.length;) {
    const size = buffer.readInt32LE(offset);
    documents.push(
      BSON.deserialize(buffer.subarray(offset, offset + size), {
        promoteValues: false,
      }),
    );
    offset += size;
  }

  return documents;
}

async function restoreCollection(db, databaseDir, name) {
  const documents = readBsonDocuments(path.join(databaseDir, `${name}.bson`));
  const { indexes } = BSON.EJSON.parse(
    readFileSync(path.join(databaseDir, `${name}.metadata.json`), "utf8"),
  );

  const [existing] = await db.listCollections({ name }).toArray();
  if (existing) await db.collection(name).drop();

  const collection = await db.createCollection(name);

  for (let i = 0; i < documents.length; i += INSERT_BATCH_SIZE) {
    await collection.insertMany(documents.slice(i, i + INSERT_BATCH_SIZE));
  }

  const secondaryIndexes = indexes
    .filter((index) => index.name !== "_id_")
    .map((index) =>
      Object.fromEntries(
        Object.entries(index).filter(
          ([option]) => !DUMP_ONLY_INDEX_OPTIONS.includes(option),
        ),
      ),
    );
  if (secondaryIndexes.length > 0) {
    await collection.createIndexes(secondaryIndexes);
  }

  console.log(
    `restored ${name}: ${documents.length} documents, ${secondaryIndexes.length} indexes`,
  );
}

const mongo = new MongoClient(databaseUri, {
  authMechanism: "MONGODB-AWS",
  authSource: "$external",
  tls: true,
  tlsCAFile: "/app/global-bundle.pem",
});
await mongo.connect();
const db = mongo.db();

for (const databaseName of readdirSync(dumpDir)) {
  const databaseDir = path.join(dumpDir, databaseName);
  const collectionNames = readdirSync(databaseDir)
    .filter((file) => file.endsWith(".bson"))
    .map((file) => path.basename(file, ".bson"))
    .filter((name) => !CONFIDENTIAL_COLLECTIONS.includes(name));

  for (const name of collectionNames) {
    await restoreCollection(db, databaseDir, name);
  }
}

await mongo.close();

const redis = createClient({
  url: process.env.REDIS_URL,
  database: NEXT_CACHE_DATABASE,
});
await redis.connect();
await redis.flushDb();
await redis.quit();

console.log("restore complete, Next.js cache cleared");
