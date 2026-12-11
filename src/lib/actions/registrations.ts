"use server";

import { randomBytes } from "node:crypto";
import { and, eq, ne } from "drizzle-orm";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/db/postgres";
import { events, registrations } from "@/db/postgres/schema";
import { getTicketCategoriesWithSeats } from "@/lib/data/events";
import { sendRegistrationEmail } from "@/lib/email/registration-email";
import { getRegistrationState } from "@/lib/events";
import { registrationSchema } from "@/lib/validations/event";

type RegistrationField = keyof z.input<typeof registrationSchema>;

export type RegistrationFormState = {
  errors?: Partial<Record<RegistrationField, string[]>>;
  error?: string;
  values?: Partial<Record<RegistrationField, string>>;
};

export async function registerForEvent(
  slug: string,
  _prevState: RegistrationFormState,
  formData: FormData,
): Promise<RegistrationFormState> {
  const values = {
    fullName: formData.get("fullName")?.toString() ?? "",
    email: formData.get("email")?.toString() ?? "",
    phone: formData.get("phone")?.toString() ?? "",
    ticketCategoryId: formData.get("ticketCategoryId")?.toString() ?? "",
  };

  const result = registrationSchema.safeParse(values);

  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors, values };
  }

  const data = result.data;

  const outcome = await db.transaction(async (tx) => {
    // Lock this event's row until the transaction ends, so two people can't
    // both take the last seat: the second waits, then sees the updated count
    const [event] = await tx
      .select()
      .from(events)
      .where(and(eq(events.slug, slug), ne(events.status, "draft")))
      .for("update");

    if (!event) {
      return { kind: "error", message: "This event isn't available" } as const;
    }

    const categories = await getTicketCategoriesWithSeats(event.id, tx);
    const state = getRegistrationState(event, categories);

    if (!state.open) {
      return { kind: "error", message: state.message } as const;
    }

    const category = categories.find((c) => c.id === data.ticketCategoryId);

    if (!category) {
      return { kind: "ticket", message: "Choose a ticket" } as const;
    }
    if (category.remaining <= 0) {
      return {
        kind: "ticket",
        message: `${category.name} is sold out`,
      } as const;
    }

    const [existing] = await tx
      .select({ id: registrations.id })
      .from(registrations)
      .where(
        and(
          eq(registrations.eventId, event.id),
          eq(registrations.email, data.email),
        ),
      );

    if (existing) {
      return {
        kind: "error",
        message:
          "This email is already registered for this event. Check your inbox for the confirmation email.",
      } as const;
    }

    const code = `REG-${randomBytes(6).toString("hex").toUpperCase()}`;

    await tx.insert(registrations).values({
      registrationCode: code,
      eventId: event.id,
      ticketCategoryId: category.id,
      fullName: data.fullName,
      email: data.email,
      phone: data.phone,
    });

    return {
      kind: "registered",
      code,
      ticket: category.name,
      event: {
        name: event.name,
        startsAt: event.startsAt,
        mode: event.mode,
        venue: event.venue,
        contactEmail: event.contactEmail,
      },
    } as const;
  });

  if (outcome.kind === "error") {
    return { error: outcome.message, values };
  }
  if (outcome.kind === "ticket") {
    return { errors: { ticketCategoryId: [outcome.message] }, values };
  }

  const confirmationPath = `/event/${slug}/registered/${outcome.code}`;
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";

  // Send after the response, so the visitor doesn't wait for Gmail. A failed
  // email is logged, never shown as a failed registration: it's already saved.
  after(async () => {
    try {
      await sendRegistrationEmail({
        to: data.email,
        fullName: data.fullName,
        code: outcome.code,
        ticket: outcome.ticket,
        eventName: outcome.event.name,
        startsAt: outcome.event.startsAt,
        mode: outcome.event.mode,
        venue: outcome.event.venue,
        confirmationUrl: `${appUrl}${confirmationPath}`,
        organizerEmail: outcome.event.contactEmail,
      });
    } catch (error) {
      console.error("Registration email failed for", outcome.code, error);
    }
  });

  redirect(confirmationPath);
}
