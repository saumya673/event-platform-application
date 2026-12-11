import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { RegistrationSettingsForm } from "@/components/events/registration-settings-form";
import { TicketCategoryForm } from "@/components/events/ticket-category-form";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { StatusBadge } from "@/components/events/status-badge";
import { removeTicketCategory, setEventStatus } from "@/lib/actions/events";
import { getSession } from "@/lib/auth/session";
import { getOwnedEvent, getTicketCategoriesWithSeats } from "@/lib/data/events";
import {
  dateTimeFormat,
  getRegistrationState,
  toDateTimeInput,
  type EventStatus,
} from "@/lib/events";

const errorMessages: Record<string, string> = {
  "no-tickets": "Add at least one ticket category before publishing.",
  "category-in-use":
    "This category already has registrations, so it can't be removed.",
  status: "That status change isn't allowed.",
};

const statusActions: Record<
  EventStatus,
  { label: string; to: EventStatus; danger?: boolean }[]
> = {
  draft: [
    { label: "Publish", to: "published" },
    { label: "Cancel event", to: "cancelled", danger: true },
  ],
  published: [
    { label: "Close registrations", to: "closed" },
    { label: "Unpublish", to: "draft" },
    { label: "Cancel event", to: "cancelled", danger: true },
  ],
  closed: [
    { label: "Reopen registrations", to: "published" },
    { label: "Unpublish", to: "draft" },
    { label: "Cancel event", to: "cancelled", danger: true },
  ],
  cancelled: [],
};

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getSession();

  if (!session) {
    redirect("/sign-in");
  }

  const { id } = await params;
  const { error } = await searchParams;
  const event = await getOwnedEvent(id, session.orgId);

  if (!event) {
    notFound();
  }

  const categories = await getTicketCategoriesWithSeats(event.id);
  const registration = getRegistrationState(event, categories);
  const totalRegistered = categories.reduce((sum, c) => sum + c.registered, 0);

  return (
    <main className="mx-auto w-full max-w-3xl p-6">
      <Link
        href="/organization-dashboard"
        className="text-sm text-gray-600 underline"
      >
        ← Dashboard
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{event.name}</h1>
          <p className="mt-1 text-sm text-gray-500">
            {dateTimeFormat.format(event.startsAt)} · {event.mode} ·{" "}
            {event.venue}
          </p>
        </div>
        <StatusBadge status={event.status} />
      </div>

      {error && errorMessages[error] && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          {errorMessages[error]}
        </p>
      )}

      <section className="mt-6 rounded-md border border-gray-200 p-4">
        <h2 className="font-medium">Publishing</h2>
        {event.status === "draft" ? (
          <p className="mt-1 text-sm text-gray-600">
            Only you can see this event. Publish it to get a public link.
          </p>
        ) : (
          <p className="mt-1 text-sm text-gray-600">
            Public page:{" "}
            <Link href={`/event/${event.slug}`} className="underline">
              /event/{event.slug}
            </Link>{" "}
            <CopyLinkButton path={`/event/${event.slug}`} /> ·{" "}
            {registration.message}
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {statusActions[event.status].map((action) => (
            <form
              key={action.to}
              action={setEventStatus.bind(null, event.id, action.to)}
            >
              <button
                type="submit"
                className={
                  action.danger
                    ? "rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50"
                    : "rounded-md border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50"
                }
              >
                {action.label}
              </button>
            </form>
          ))}
        </div>
      </section>

      <section className="mt-6 rounded-md border border-gray-200 p-4">
        <h2 className="font-medium">Ticket categories</h2>
        <p className="mt-1 text-sm text-gray-600">
          {totalRegistered} registered
          {event.maxRegistrations !== null &&
            ` of ${event.maxRegistrations} max`}
        </p>

        {categories.length === 0 ? (
          <p className="mt-3 rounded-md border border-dashed border-gray-300 p-4 text-center text-sm text-gray-500">
            No ticket categories yet. Add one, e.g. General or Student Pass.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-gray-200 rounded-md border border-gray-200">
            {categories.map((category) => (
              <li
                key={category.id}
                className="flex items-center justify-between gap-4 p-3"
              >
                <div>
                  <p className="font-medium">{category.name}</p>
                  <p className="text-sm text-gray-500">
                    {category.registered} / {category.quantity} registered ·{" "}
                    {category.remaining} left
                  </p>
                </div>
                <form
                  action={removeTicketCategory.bind(
                    null,
                    event.id,
                    category.id,
                  )}
                >
                  <button
                    type="submit"
                    className="text-sm text-red-700 underline"
                  >
                    Remove
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}

        {event.status !== "cancelled" && (
          <div className="mt-4">
            <TicketCategoryForm eventId={event.id} />
          </div>
        )}
      </section>

      <section className="mt-6 rounded-md border border-gray-200 p-4">
        <h2 className="mb-3 font-medium">Registration settings</h2>
        <RegistrationSettingsForm
          eventId={event.id}
          maxRegistrations={event.maxRegistrations}
          registrationStartsAt={toDateTimeInput(event.registrationStartsAt)}
          registrationEndsAt={toDateTimeInput(event.registrationEndsAt)}
        />
      </section>
    </main>
  );
}
