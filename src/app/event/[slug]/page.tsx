import { and, eq, ne } from "drizzle-orm";
import { notFound } from "next/navigation";
import { RegistrationForm } from "@/components/events/registration-form";
import { db } from "@/db/postgres";
import { events, organizations } from "@/db/postgres/schema";
import { getTicketCategoriesWithSeats } from "@/lib/data/events";
import { dateTimeFormat, getRegistrationState } from "@/lib/events";

export default async function PublicEventPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const [row] = await db
    .select({ event: events, orgName: organizations.name })
    .from(events)
    .innerJoin(organizations, eq(organizations.id, events.orgId))
    .where(and(eq(events.slug, slug), ne(events.status, "draft")));

  if (!row) {
    notFound();
  }

  const { event, orgName } = row;
  const categories = await getTicketCategoriesWithSeats(event.id);
  const registration = getRegistrationState(event, categories);

  return (
    <main className="mx-auto w-full max-w-3xl p-6">
      <p className="text-sm text-gray-500">
        {orgName} · {event.category}
      </p>
      <h1 className="mt-1 text-3xl font-semibold">{event.name}</h1>
      <p className="mt-2 text-gray-600">
        {dateTimeFormat.format(event.startsAt)} –{" "}
        {dateTimeFormat.format(event.endsAt)}
      </p>
      <p className="text-gray-600">
        <span className="capitalize">{event.mode}</span> · {event.venue}
      </p>

      <div
        className={`mt-6 flex flex-wrap items-center justify-between gap-3 rounded-md px-3 py-2 text-sm ${
          registration.open
            ? "bg-green-50 text-green-800"
            : "bg-amber-50 text-amber-800"
        }`}
      >
        <p>{registration.message}</p>
        {registration.open && (
          <a
            href="#register"
            className="rounded-md bg-black px-3 py-1.5 text-white hover:bg-gray-800"
          >
            Register now
          </a>
        )}
      </div>

      <section className="mt-8">
        <h2 className="text-lg font-medium">About the event</h2>
        <p className="mt-2 whitespace-pre-line text-gray-700">
          {event.description}
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-medium">Tickets</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {categories.map((category) => (
            <li
              key={category.id}
              className="rounded-md border border-gray-200 p-4"
            >
              <p className="font-medium">{category.name}</p>
              <p className="text-sm text-gray-500">
                {category.remaining > 0
                  ? `${category.remaining} of ${category.quantity} seats left`
                  : "Sold out"}
              </p>
            </li>
          ))}
        </ul>
      </section>

      {registration.open && (
        <section
          id="register"
          className="mt-8 rounded-md border border-gray-200 p-4"
        >
          <h2 className="text-lg font-medium">Register</h2>
          <p className="mb-4 mt-1 text-sm text-gray-600">
            Already registered? Check your email inbox for your confirmation and
            registration ID.
          </p>
          <RegistrationForm slug={event.slug} tickets={categories} />
        </section>
      )}

      <section className="mt-8">
        <h2 className="text-lg font-medium">Contact</h2>
        <p className="mt-2 text-gray-700">
          {event.organizerName} · {event.contactEmail} · {event.contactPhone}
        </p>
      </section>
    </main>
  );
}
