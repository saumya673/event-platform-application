import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db/postgres";
import { events, registrations, ticketCategories } from "@/db/postgres/schema";
import { dateTimeFormat } from "@/lib/events";

export default async function RegistrationConfirmationPage({
  params,
}: {
  params: Promise<{ slug: string; code: string }>;
}) {
  const { slug, code } = await params;

  const [row] = await db
    .select({
      code: registrations.registrationCode,
      fullName: registrations.fullName,
      email: registrations.email,
      ticket: ticketCategories.name,
      eventName: events.name,
      startsAt: events.startsAt,
      venue: events.venue,
      mode: events.mode,
    })
    .from(registrations)
    .innerJoin(events, eq(events.id, registrations.eventId))
    .innerJoin(
      ticketCategories,
      eq(ticketCategories.id, registrations.ticketCategoryId),
    )
    .where(
      and(eq(registrations.registrationCode, code), eq(events.slug, slug)),
    );

  if (!row) {
    notFound();
  }

  return (
    <main className="mx-auto w-full max-w-md p-6">
      <div className="rounded-md border border-green-200 bg-green-50 p-6">
        <p className="text-sm font-medium text-green-800">
          Registration confirmed
        </p>
        <h1 className="mt-1 text-2xl font-semibold">{row.eventName}</h1>
        <p className="mt-1 text-gray-700">
          {dateTimeFormat.format(row.startsAt)} ·{" "}
          <span className="capitalize">{row.mode}</span> · {row.venue}
        </p>
      </div>

      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
        <dt className="text-gray-500">Registration ID</dt>
        <dd className="font-mono font-medium">{row.code}</dd>
        <dt className="text-gray-500">Name</dt>
        <dd>{row.fullName}</dd>
        <dt className="text-gray-500">Email</dt>
        <dd>{row.email}</dd>
        <dt className="text-gray-500">Ticket</dt>
        <dd>{row.ticket}</dd>
      </dl>

      <p className="mt-6 text-sm text-gray-600">
        We&apos;ve sent a confirmation email to {row.email} with these details.
        Keep your registration ID: you may be asked for it at the event.
      </p>
      <Link
        href={`/event/${slug}`}
        className="mt-4 inline-block text-sm underline"
      >
        ← Back to the event
      </Link>
    </main>
  );
}
