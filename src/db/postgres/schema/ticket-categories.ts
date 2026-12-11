import {
  pgTable,
  uuid,
  text,
  integer,
  timestamp,
  index,
  unique,
} from "drizzle-orm/pg-core";
import { events } from "./events";

export const ticketCategories = pgTable(
  "ticket_categories",
  {
    id: uuid().primaryKey().defaultRandom(),
    eventId: uuid()
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    name: text().notNull(),
    quantity: integer().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("ticket_categories_event_id_idx").on(table.eventId),
    unique("ticket_categories_event_id_name_unique").on(
      table.eventId,
      table.name,
    ),
  ],
);
