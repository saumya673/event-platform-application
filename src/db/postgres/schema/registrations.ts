import {
  pgTable,
  uuid,
  text,
  jsonb,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { events } from "./events";
import { ticketCategories } from "./ticket-categories";

export const registrations = pgTable(
  "registrations",
  {
    id: uuid().primaryKey().defaultRandom(),
    registrationCode: text().notNull().unique(),
    eventId: uuid()
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    ticketCategoryId: uuid()
      .notNull()
      .references(() => ticketCategories.id, { onDelete: "restrict" }),
    fullName: text().notNull(),
    email: text().notNull(),
    phone: text().notNull(),
    answers: jsonb().notNull().default({}),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("registrations_event_id_idx").on(table.eventId),
    index("registrations_ticket_category_id_idx").on(table.ticketCategoryId),
  ],
);
