"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db/postgres";
import { isUniqueViolation } from "@/db/postgres/errors";
import { events } from "@/db/postgres/schema";
import { getSession } from "@/lib/auth/session";
import { slugify, toTimestamp } from "@/lib/events";
import { eventSchema, type EventInput } from "@/lib/validations/event";

type EventField = keyof z.input<typeof eventSchema>;

export type EventFormState = {
  errors?: Partial<Record<EventField, string[]>>;
  error?: string;
  values?: Partial<Record<EventField, string>>;
};

async function insertEvent(orgId: string, data: EventInput, slug: string) {
  await db.insert(events).values({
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
  });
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

  try {
    await insertEvent(session.orgId, result.data, baseSlug);
  } catch (error) {
    if (!isUniqueViolation(error)) {
      throw error;
    }
    // The readable slug is taken: add a short random suffix
    const slug = `${baseSlug}-${randomBytes(3).toString("hex")}`;
    await insertEvent(session.orgId, result.data, slug);
  }

  redirect("/organization-dashboard");
}
