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

## Q: How does a visitor register, and how do you stop two people taking the last seat?

**Short answer:** The public page shows a form (ticket, full name, email, phone) only while registrations are open. The `registerForEvent` action validates the input, then does everything else inside one transaction that starts by locking the event's row with `SELECT … FOR UPDATE`. A second registration for the same event waits at that line until the first one commits, then counts seats again, so the last seat can only be given once. It saves the registration with a unique code like `REG-7F3A9C21B4E0` and redirects to a confirmation page.

```ts
await db.transaction(async (tx) => {
  const [event] = await tx
    .select()
    .from(events)
    .where(and(eq(events.slug, slug), ne(events.status, "draft")))
    .for("update"); // lock: other registrations for this event wait here

  const categories = await getTicketCategoriesWithSeats(event.id, tx);
  const state = getRegistrationState(event, categories); // same rule as the page
  // …check the chosen ticket has seats, check the email isn't registered yet…
  await tx.insert(registrations).values({ registrationCode: code /* … */ });
});
```

**Without the lock (the race):**

```text
A: count VIP → 0 of 1 taken ✅     B: count VIP → 0 of 1 taken ✅
A: insert                          B: insert   → 2 people in 1 seat ❌
```

**With the lock:** B's `SELECT … FOR UPDATE` waits until A commits, then B counts 1 of 1 taken and gets "VIP is sold out".

- **Why not a unique constraint, like emails?** A constraint can say "no duplicates", but not "at most 30 rows". Counting has to happen in code, so the code needs the lock.
- **The lock is per event row,** so registrations for different events never wait for each other.
- **The seat count runs on `tx`** (the transaction), not `db`, so it's part of the locked transaction.
- **One registration per email per event:** checked inside the same locked transaction, so it's race-safe without an extra constraint.
- **The ticket ID comes from the browser,** so the action checks it's one of _this_ event's categories (`categories.find(...)`), never trusting it.
- **Registration code:** `REG-` + 6 random bytes in hex (12 characters, about 280 trillion possibilities), unique in the database. The confirmation page URL contains it, so it's hard to guess someone else's.
- **Confirmation page** `/event/<slug>/registered/<code>`: it matches both the code and the slug, so a code only works with its own event (tested: wrong code → 404, right code with another event → 404).

## Q: What is `REG-${randomBytes(6).toString("hex").toUpperCase()}`?

**Short answer:** It creates the participant's registration ID, e.g. `REG-7F3A9C21B4E0`: 6 unpredictable random bytes from `node:crypto`, written as 12 hexadecimal characters, uppercased, with a `REG-` prefix. It's random rather than 1, 2, 3 so nobody can guess other people's confirmation pages or tell how many people registered.

```ts
randomBytes(6)       // <Buffer 7f 3a 9c 21 b4 e0>  6 bytes, each 0–255
  .toString("hex")   // "7f3a9c21b4e0"             each byte → 2 hex chars = 12 chars
  .toUpperCase()     // "7F3A9C21B4E0"             easier to read out loud
`REG-${...}`         // "REG-7F3A9C21B4E0"         says what the code is
```

- **Same randomness source as session IDs** (`node:crypto`), never `Math.random()`, which isn't designed to be unpredictable.
- **6 bytes = 48 bits ≈ 281 trillion codes.** Guessing a valid one is about a 1-in-a-billion chance per try.
- **Collisions:** the `registration_code` column is unique, so the database refuses a duplicate instead of storing it. There's no automatic retry: in the very unlikely case of a clash (about 0.2% chance across a million registrations), the person sees an error and submits again. A bigger system would catch `23505` and retry, like the slug code does.

## Q: Why a short code and not the UUID?

**Short answer:** Both exist, for different jobs. The UUID (`registrations.id`) is the primary key that the database and code use. The short code is for people: 16 characters with a prefix is easy to read out at an entrance desk, type into a search box or quote in an email, while a 36-character UUID isn't.

|                  | UUID                                   | Registration code     |
| ---------------- | -------------------------------------- | --------------------- |
| Example          | `3f2b8c1e-9d4a-4e7b-a1c2-5b6d7e8f9a0b` | `REG-7F3A9C21B4E0`    |
| Length           | 36 characters                          | 16 characters         |
| Read out or type | painful                                | easy                  |
| Says what it is  | no                                     | `REG-` = registration |
| Random bits      | 122                                    | 48                    |

- The same idea as airline booking references (PNRs) or movie ticket numbers: a short human code on top of an internal ID.
- **Alternative:** put the UUID in the confirmation URL and only _display_ the short code. That makes the URL unguessable beyond any doubt; 48 bits is already enough for this app.

## Q: What does the registration code do for the person registering?

**Short answer:** It's their proof and reference for that registration, like a booking number. They show it at the entrance, quote it when contacting the organizer, and find it again in the confirmation email. The organizer can look up exactly one registration from it, which a name can't do (two people can share a name).

1. **Proof at the entrance:** the volunteer searches the code in the participants list.
2. **Contacting the organizer:** "I registered with REG-7F3A…, can I change my ticket?" points to exactly one registration.
3. **Finding the confirmation again:** it's in the confirmation email and in the confirmation page URL.
4. **QR tickets (bonus):** a QR code would simply contain this ID.

Honest limit: this app has no check-in feature yet, so today the code is a receipt for the participant, a reference for the organizer, and the assignment's "unique registration ID". It becomes more useful with the confirmation email and the participants list.
