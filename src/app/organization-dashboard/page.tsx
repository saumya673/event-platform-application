import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StatusBadge } from "@/components/events/status-badge";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { db } from "@/db/postgres";
import { events, organizations } from "@/db/postgres/schema";
import { signOut } from "@/lib/actions/auth";
import { getSession } from "@/lib/auth/session";
import { dateTimeFormat } from "@/lib/events";

export default async function OrganizationDashboardPage() {
  const session = await getSession();

  if (!session) {
    redirect("/sign-in");
  }

  const [org] = await db
    .select({
      name: organizations.name,
      description: organizations.description,
    })
    .from(organizations)
    .where(eq(organizations.id, session.orgId));

  if (!org) {
    redirect("/sign-in");
  }

  const orgEvents = await db
    .select({
      id: events.id,
      name: events.name,
      slug: events.slug,
      startsAt: events.startsAt,
      status: events.status,
      mode: events.mode,
    })
    .from(events)
    .where(eq(events.orgId, session.orgId))
    .orderBy(desc(events.startsAt));

  return (
    <main className="mx-auto w-full max-w-3xl p-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">Event Platform</p>
        <form action={signOut}>
          <button
            type="submit"
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50"
          >
            Logout
          </button>
        </form>
      </div>
      <h1 className="mt-1 text-2xl font-semibold">{org.name}</h1>
      <p className="mt-2 text-gray-600">{org.description}</p>

      <div className="mt-8 flex items-center justify-between">
        <h2 className="text-lg font-medium">Events</h2>
        <Link
          href="/organization-dashboard/events/new"
          className="rounded-md bg-black px-4 py-2 text-sm text-white hover:bg-gray-800"
        >
          Create event
        </Link>
      </div>

      {orgEvents.length === 0 ? (
        <section className="mt-4 rounded-md border border-dashed border-gray-300 p-6 text-center text-gray-500">
          No events yet. Create your first one.
        </section>
      ) : (
        <ul className="mt-4 divide-y divide-gray-200 rounded-md border border-gray-200">
          {orgEvents.map((event) => (
            <li
              key={event.id}
              className="flex items-center justify-between gap-4 p-4 hover:bg-gray-50"
            >
              <Link
                href={`/organization-dashboard/events/${event.id}`}
                className="min-w-0 flex-1"
              >
                <p className="font-medium">{event.name}</p>
                <p className="text-sm text-gray-500">
                  {dateTimeFormat.format(event.startsAt)} · {event.mode}
                </p>
              </Link>
              <div className="flex shrink-0 items-center gap-2">
                {event.status !== "draft" && (
                  <CopyLinkButton path={`/event/${event.slug}`} />
                )}
                <StatusBadge status={event.status} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
