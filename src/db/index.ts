import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    "DATABASE_URL is not set. Copy .env.example to .env.local and restart the dev server",
  );
}

const client = postgres(databaseUrl);

export const db = drizzle({ client, casing: "snake_case" });
