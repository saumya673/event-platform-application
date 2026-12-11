import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  jsonb,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { organizations } from "./organizations";

export const eventMode = pgEnum("event_mode", ["online", "offline"]);

export const eventStatus = pgEnum("event_status", [
  "draft",
  "published",
  "closed",
  "cancelled",
]);

export const events = pgTable(
  "events",
  {
    id: uuid().primaryKey().defaultRandom(),
    orgId: uuid()
      .notNull()
      .references(() => organizations.id),
    slug: text().notNull().unique(),
    name: text().notNull(),
    description: text().notNull(),
    category: text().notNull(),
    startsAt: timestamp({ withTimezone: true }).notNull(),
    endsAt: timestamp({ withTimezone: true }).notNull(),
    mode: eventMode().notNull(),
    venue: text().notNull(),
    organizerName: text().notNull(),
    contactEmail: text().notNull(),
    contactPhone: text().notNull(),
    bannerUrl: text(),
    logoUrl: text(),
    status: eventStatus().notNull().default("draft"),
    maxRegistrations: integer(),
    registrationStartsAt: timestamp({ withTimezone: true }),
    registrationEndsAt: timestamp({ withTimezone: true }),
    theme: jsonb().notNull().default({}),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("events_org_id_idx").on(table.orgId)],
);
