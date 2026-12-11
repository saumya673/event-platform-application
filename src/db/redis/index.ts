import "server-only";
import { createClient } from "redis";

const redisUrl = process.env.REDIS_URL;

if (!redisUrl) {
  throw new Error(
    "REDIS_URL is not set. Copy .env.example to .env.local and restart the dev server",
  );
}

const client = createClient({ url: redisUrl }).on("error", (error) =>
  console.error("Redis client error", error),
);

let connection: ReturnType<typeof client.connect> | undefined;

export function getRedis() {
  connection ??= client.connect();
  return connection;
}
