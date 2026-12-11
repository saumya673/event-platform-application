# Ticket categories, publishing and the public event page

## Q: How are ticket categories and seats stored?

**Short answer:** Each event has many ticket categories (General, Student Pass, VIP), so they're a separate `ticket_categories` table with `event_id`, `name` and `quantity`. Remaining seats are never stored: they're calculated as `quantity − registrations in that category`, so they can't drift out of sync.

```text
events 1 ──< ticket_categories 1 ──< registrations
   └────────────────────────────────< registrations
```

- **`ON DELETE CASCADE` from events:** deleting an event deletes its categories and registrations.
- **`ON DELETE RESTRICT` from a category to its registrations:** a category with registrations can't be deleted (Postgres error `23503`, foreign key violation), so nobody loses their ticket. The action catches it and shows "This category already has registrations".
- **Seats with one query:** `LEFT JOIN registrations … GROUP BY ticket_categories.id` with `count(registrations.id)`. `LEFT JOIN` keeps categories with 0 registrations, and `count(column)` counts only matching rows, so they show 0, not 1.
- **The `registrations` table was created now**, before the registration form, because remaining seats need it to count.
- Event-wide limits live on `events`: `max_registrations`, `registration_starts_at`, `registration_ends_at`.

## Q: What do the event statuses mean, and how do they change?

**Short answer:** `draft` (only the organizer sees it), `published` (public, registrations can be open), `closed` (public, registrations stopped), `cancelled` (public notice, final). Buttons on the event page call one Server Action, `setEventStatus`, which only allows certain changes and refuses to publish without a ticket category.

```text
draft ──publish──▶ published ──close──▶ closed
  ▲                  │   ▲                │
  └───unpublish──────┘   └────reopen──────┘
any status ──cancel──▶ cancelled (final)
```

```ts
const allowedFrom: Record<EventStatus, EventStatus[]> = {
  published: ["draft", "closed"],
  draft: ["published", "closed"],
  closed: ["published"],
  cancelled: ["draft", "published", "closed"],
};
```

- **Buttons are forms with bound actions:** `action={setEventStatus.bind(null, event.id, "published")}`. `bind` fixes the first arguments, so each button calls the same action with different values. They're still POST requests.
- **Errors after a redirect** use a URL flag (`?error=no-tickets`), mapped to a message on the page, the same idea as `?registered=successful`.

## Q: How is each organization kept to its own events?

**Short answer:** Every organizer page and action loads the event through `getOwnedEvent(eventId, session.orgId)`, which queries `WHERE id = $1 AND org_id = $2`. The event ID comes from the URL or the browser, so anyone could send another organization's ID, but the query then finds nothing: pages show 404, and actions redirect away without changing anything.

```ts
const [event] = await db
  .select()
  .from(events)
  .where(and(eq(events.id, eventId), eq(events.orgId, orgId)));
```

- **The ID is validated as a UUID first.** Otherwise `/events/abc` would make Postgres throw "invalid input syntax for type uuid" (a 500 error) instead of a clean 404.
- **Updates repeat the check** (`AND org_id = …` in the `UPDATE`), so even a mistake elsewhere can't change another org's event.
- **Tested:** the owner gets 200, a random UUID gets 404, and `abc` gets 404.
- This is the assignment's "enforced on the server, not just hidden in the UI".

## Q: How does the public page work, and how do registrations stop automatically?

**Short answer:** `/event/[slug]` loads the event by slug where the status isn't `draft` (drafts are a 404), shows the details and each category's remaining seats, and asks one function, `getRegistrationState`, whether registrations are open. The same function will run again inside the registration action, so "stop when seats run out or the end date passes" is checked at the moment someone registers. No background job is needed.

```text
cancelled                               → "This event is cancelled"
not published (draft, closed)           → "Registrations are closed"
before registration_starts_at           → "Registrations open on …"
after registration_ends_at (or event end) → "Registrations are closed"
max_registrations reached / all full    → "Sold out"
otherwise                               → "Registrations are open"
```

- **It's public:** the proxy has a list of public prefixes (`/event/`), so visitors aren't sent to sign-in.
- **The status isn't changed to "closed" when time passes.** The state is calculated from the dates every time, so it's always correct, even if nobody opens the dashboard.
- **Checked twice on purpose:** the page check is for showing a message, and the action check is the one that counts (a visitor could submit an old page after the last seat is gone).

## Q: Why go to the event page right after creating an event?

**Short answer:** The assignment asks for "an easy, step-by-step event creation flow". Creating an event leads straight to its management page, which shows the next steps in order: add ticket categories, set registration limits, then publish. Publishing is refused until there's at least one ticket category, so an event can't go live with nothing to register for.
