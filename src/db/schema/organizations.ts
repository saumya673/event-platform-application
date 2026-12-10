import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";

export const organizations = pgTable("organizations", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  description: text().notNull(),
  logoUrl: text(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});
