"use server";

import { randomBytes } from "node:crypto";
import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db/postgres";
import { isForeignKeyViolation, isUniqueViolation } from "@/db/postgres/errors";
import { events, ticketCategories } from "@/db/postgres/schema";
import { getSession } from "@/lib/auth/session";
import { getOwnedEvent } from "@/lib/data/events";
import {
  fromDateTimeInput,
  slugify,
  toTimestamp,
  type EventStatus,
} from "@/lib/events";
import {
  eventSchema,
  registrationSettingsSchema,
  ticketCategorySchema,
  type EventInput,
} from "@/lib/validations/event";

type EventField = keyof z.input<typeof eventSchema>;

export type EventFormState = {
  errors?: Partial<Record<EventField, string[]>>;
  error?: string;
  values?: Partial<Record<EventField, string>>;
};

async function insertEvent(orgId: string, data: EventInput, slug: string) {
  const [event] = await db
    .insert(events)
    .values({
      orgId,
      slug,
      name: data.name,
      description: data.description,
      category: data.category,
      startsAt: toTimestamp(data.date, data.startTime),
      endsAt: toTimestamp(data.date, data.endTime),
      mode: data.mode,
      venue: data.venue,
      organizerName: data.organizerName,
      contactEmail: data.contactEmail,
      contactPhone: data.contactPhone,
    })
    .returning({ id: events.id });

  return event.id;
}

export async function createEvent(
  _prevState: EventFormState,
  formData: FormData,
): Promise<EventFormState> {
  const session = await getSession();

  if (!session) {
    redirect("/sign-in");
  }

  const values = Object.fromEntries(
    [...formData.entries()]
      .filter(([key]) => !key.startsWith("$ACTION"))
      .map(([key, value]) => [key, value.toString()]),
  ) as Partial<Record<EventField, string>>;

  const result = eventSchema.safeParse(values);

  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors, values };
  }

  const baseSlug = slugify(result.data.name) || "event";

  let eventId: string;

  try {
    eventId = await insertEvent(session.orgId, result.data, baseSlug);
  } catch (error) {
    if (!isUniqueViolation(error)) {
      throw error;
    }
    // The readable slug is taken: add a short random suffix
    const slug = `${baseSlug}-${randomBytes(3).toString("hex")}`;
    eventId = await insertEvent(session.orgId, result.data, slug);
  }

  redirect(eventPath(eventId));
}

// The signed-in organization's event, or redirect away. Every action below
// starts here, so an event ID from another organization is never touched.
async function requireOwnedEvent(eventId: string) {
  const session = await getSession();

  if (!session) {
    redirect("/sign-in");
  }

  const event = await getOwnedEvent(eventId, session.orgId);

  if (!event) {
    redirect("/organization-dashboard");
  }

  return event;
}

function eventPath(eventId: string) {
  return `/organization-dashboard/events/${eventId}`;
}

const allowedFrom: Record<EventStatus, EventStatus[]> = {
  published: ["draft", "closed"],
  draft: ["published", "closed"],
  closed: ["published"],
  cancelled: ["draft", "published", "closed"],
};

export async function setEventStatus(eventId: string, status: EventStatus) {
  const event = await requireOwnedEvent(eventId);

  if (!allowedFrom[status].includes(event.status)) {
    redirect(`${eventPath(eventId)}?error=status`);
  }

  if (status === "published") {
    const [{ total }] = await db
      .select({ total: count() })
      .from(ticketCategories)
      .where(eq(ticketCategories.eventId, eventId));

    if (total === 0) {
      redirect(`${eventPath(eventId)}?error=no-tickets`);
    }
  }

  await db
    .update(events)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(events.id, eventId), eq(events.orgId, event.orgId)));

  revalidatePath(eventPath(eventId));
}

export type TicketCategoryState = {
  errors?: { name?: string[]; quantity?: string[] };
  values?: { name: string; quantity: string };
  savedAt?: number;
};

export async function addTicketCategory(
  eventId: string,
  _prevState: TicketCategoryState,
  formData: FormData,
): Promise<TicketCategoryState> {
  await requireOwnedEvent(eventId);

  const values = {
    name: formData.get("name")?.toString() ?? "",
    quantity: formData.get("quantity")?.toString() ?? "",
  };
  const result = ticketCategorySchema.safeParse(values);

  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors, values };
  }

  try {
    await db.insert(ticketCategories).values({ eventId, ...result.data });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        errors: { name: ["This event already has that category"] },
        values,
      };
    }
    throw error;
  }

  revalidatePath(eventPath(eventId));
  return { savedAt: Date.now() };
}

export async function removeTicketCategory(
  eventId: string,
  categoryId: string,
) {
  await requireOwnedEvent(eventId);

  try {
    await db
      .delete(ticketCategories)
      .where(
        and(
          eq(ticketCategories.id, categoryId),
          eq(ticketCategories.eventId, eventId),
        ),
      );
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      redirect(`${eventPath(eventId)}?error=category-in-use`);
    }
    throw error;
  }

  revalidatePath(eventPath(eventId));
}

type RegistrationSettingsField = keyof z.input<
  typeof registrationSettingsSchema
>;

export type RegistrationSettingsState = {
  errors?: Partial<Record<RegistrationSettingsField, string[]>>;
  saved?: boolean;
};

export async function updateRegistrationSettings(
  eventId: string,
  _prevState: RegistrationSettingsState,
  formData: FormData,
): Promise<RegistrationSettingsState> {
  const event = await requireOwnedEvent(eventId);

  const result = registrationSettingsSchema.safeParse({
    maxRegistrations: formData.get("maxRegistrations")?.toString() ?? "",
    registrationStartsAt:
      formData.get("registrationStartsAt")?.toString() ?? "",
    registrationEndsAt: formData.get("registrationEndsAt")?.toString() ?? "",
  });

  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  const { maxRegistrations, registrationStartsAt, registrationEndsAt } =
    result.data;

  await db
    .update(events)
    .set({
      maxRegistrations: maxRegistrations === "" ? null : maxRegistrations,
      registrationStartsAt: registrationStartsAt
        ? fromDateTimeInput(registrationStartsAt)
        : null,
      registrationEndsAt: registrationEndsAt
        ? fromDateTimeInput(registrationEndsAt)
        : null,
      updatedAt: new Date(),
    })
    .where(and(eq(events.id, eventId), eq(events.orgId, event.orgId)));

  revalidatePath(eventPath(eventId));
  return { saved: true };
}
