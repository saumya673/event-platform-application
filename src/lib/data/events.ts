import "server-only";
import { and, asc, count, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/postgres";
import { events, registrations, ticketCategories } from "@/db/postgres/schema";
import type { TicketCategoryWithSeats } from "@/lib/events";

// An event only if it belongs to this organization. Every organizer page and
// action loads events through here, so another org's event ID finds nothing.
export async function getOwnedEvent(eventId: string, orgId: string) {
  if (!z.uuid().safeParse(eventId).success) {
    return null;
  }

  const [event] = await db
    .select()
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.orgId, orgId)));

  return event ?? null;
}

// db, or a transaction (tx) when the count must be part of one
export type DbOrTx =
  typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function getTicketCategoriesWithSeats(
  eventId: string,
  executor: DbOrTx = db,
): Promise<TicketCategoryWithSeats[]> {
  const rows = await executor
    .select({
      id: ticketCategories.id,
      name: ticketCategories.name,
      quantity: ticketCategories.quantity,
      registered: count(registrations.id),
    })
    .from(ticketCategories)
    .leftJoin(
      registrations,
      eq(registrations.ticketCategoryId, ticketCategories.id),
    )
    .where(eq(ticketCategories.eventId, eventId))
    .groupBy(ticketCategories.id)
    .orderBy(asc(ticketCategories.createdAt));

  return rows.map((row) => ({
    ...row,
    remaining: Math.max(row.quantity - row.registered, 0),
  }));
}
