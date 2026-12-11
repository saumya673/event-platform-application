# Event Platform

An event management and registration platform. Organizations sign up, create events with ticket categories and seat limits, and publish them. Anyone with the link can then open the event's public page and register, and gets a confirmation page and email.

- **Postgres** stores organizations, users, events, ticket categories and registrations.
- **Redis** stores login sessions.

Both run locally in Docker, so you don't need to install either of them yourself.

**Live demo:** [event-platform-application.vercel.app](https://event-platform-application.vercel.app)

## Deployment

The live demo runs on services I set up with my own free accounts, so it works without any setup on your side:

| Part                | Service                         | Environment variable           |
| ------------------- | ------------------------------- | ------------------------------ |
| App                 | [Vercel](https://vercel.com)    | `APP_URL` (its public address) |
| Postgres            | [Neon](https://neon.tech)       | `DATABASE_URL`                 |
| Redis (sessions)    | [Upstash](https://upstash.com)  | `REDIS_URL` (`rediss://`, TLS) |
| Confirmation emails | Gmail SMTP with an app password | `SMTP_USER`, `SMTP_PASSWORD`   |

The real values are set only in Vercel's environment variables and are not in this repository. `.env.example` lists the same names with local Docker values. The tables on Neon were created by running the same migrations as locally (`pnpm db:migrate` with `DATABASE_URL` pointing at Neon).

Because these are free plans, the first request after a quiet period can take a few seconds while the Neon database wakes up, and Gmail allows about 500 emails a day.

## Features

The assignment has 9 core modules. I chose to finish a smaller set completely rather than start every module, so each module below is either working end to end or listed as not built.

| #   | Module                         | Status      | What works                                                                                                                                                                                                 |
| --- | ------------------------------ | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Organizer authentication       | Done        | Sign-up creates the organization and its first user in one transaction. Sign-in, logout, argon2 password hashing, sessions in Redis with an HttpOnly cookie, protected routes. Logo upload is not built.   |
| 2   | Organization dashboard         | Partly done | Organization name and description, list of its events with status, link to each event, **Copy link** for published events. No statistics.                                                                  |
| 3   | Event creation                 | Done        | Name, description, category, date and times, online/offline, venue or meeting link, organizer contact. Each event gets a readable unique URL (`/event/dance-mela`). Banner and logo uploads are not built. |
| 4   | Landing page builder           | Not built   | Every event uses the same public page layout.                                                                                                                                                              |
| 5   | Registration form builder      | Not built   | The registration form has fixed fields: ticket, full name, email, phone.                                                                                                                                   |
| 6   | Ticket categories and capacity | Done        | Categories (General, Student Pass, VIP, Early Bird, Group Pass) with seat counts, an optional overall cap and an optional registration window. Sold-out categories can't be chosen.                        |
| 7   | Publishing                     | Done        | Draft → published → closed, or cancelled. Publishing needs at least one ticket category. Drafts have no public page.                                                                                       |
| 8   | Participant registration       | Done        | Public registration form, one registration per email per event, confirmation page with a registration ID (`REG-…`), confirmation email whose replies go to the organizer.                                  |
| 9   | Event management dashboard     | Not built   | The event page shows registered counts per ticket category, but there is no participant list, search, filter or CSV export.                                                                                |

Bonus features (admin panel, QR codes, drag and drop, charts, tests) are not built.

## Test credentials

Use this organizer account to sign in, or create your own on the sign-up page.

| Email              | Password     |
| ------------------ | ------------ |
| `demo@example.com` | `Demo@12345` |

On a fresh local setup the database is empty, so sign up first (any email, a 10-digit phone number, a password of at least 8 characters), then create an event, add a ticket category and publish it. Open the event's public link in a private window to register as a participant.

## Tech stack

| Technology                                                                                          | Used for                                                | Why                                                                                                                                                                                                                                                                                                        |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Next.js 16](https://nextjs.org) (App Router) + React 19                                            | Pages, server actions, request proxy                    | Rendering, server-side logic and auth checks live in one TypeScript codebase, with no separate API server.                                                                                                                                                                                                 |
| TypeScript                                                                                          | All application code                                    | Catches type errors at compile time, especially in database queries and session data.                                                                                                                                                                                                                      |
| [Tailwind CSS 4](https://tailwindcss.com)                                                           | Styling                                                 | Styles stay next to the markup, with no separate CSS files to maintain.                                                                                                                                                                                                                                    |
| [PostgreSQL 18](https://www.postgresql.org)                                                         | Organizations, users, events, tickets and registrations | Relational data with constraints and transactions. Sign-up creates an organization and its first user in one transaction, so neither can exist without the other.                                                                                                                                          |
| [Redis 8](https://redis.io)                                                                         | Login sessions                                          | Lookups are served from memory and are very fast, and built-in key expiry (TTL) removes sessions after 7 days with no cleanup job. As a store outside the app, every app instance sees the same sessions, so logout takes effect everywhere at once. AOF persistence keeps sessions across Redis restarts. |
| [Drizzle ORM](https://orm.drizzle.team) + [`postgres`](https://github.com/porsager/postgres) driver | Database queries and migrations                         | Drizzle's queries read like SQL and are type-checked against the schema. `drizzle-kit` generates versioned SQL migrations, so anyone can recreate the same tables. Plain SQL is still possible for complex queries.                                                                                        |
| Docker Compose                                                                                      | Running Postgres and Redis locally                      | One command starts both services with pinned versions, so nobody installs or configures databases by hand.                                                                                                                                                                                                 |
| pnpm                                                                                                | Package management                                      | Fast installs, and the exact version is pinned in `package.json`.                                                                                                                                                                                                                                          |
| [Zod](https://zod.dev)                                                                              | Form validation                                         | Every form is validated on the server with one schema per form, which also gives the error messages shown next to each field.                                                                                                                                                                              |
| [Nodemailer](https://nodemailer.com) + Gmail SMTP                                                   | Confirmation emails                                     | Free and needs no extra account for a demo. A real product would use a sending service with its own domain.                                                                                                                                                                                                |

## Database design (ER diagram)

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ USERS : "has"
    ORGANIZATIONS ||--o{ EVENTS : "owns"
    EVENTS ||--o{ TICKET_CATEGORIES : "offers"
    EVENTS ||--o{ REGISTRATIONS : "receives"
    TICKET_CATEGORIES ||--o{ REGISTRATIONS : "chosen in"

    ORGANIZATIONS {
        uuid id PK
        text name
        text description
        text logo_url "nullable, upload not built"
        timestamptz created_at
    }
    USERS {
        uuid id PK
        uuid org_id FK
        text email UK
        text phone "stored as +91XXXXXXXXXX"
        text password_hash "argon2"
        timestamptz created_at
    }
    EVENTS {
        uuid id PK
        uuid org_id FK
        text slug UK "public URL"
        text name
        text description
        text category
        timestamptz starts_at
        timestamptz ends_at
        event_mode mode "online or offline"
        text venue
        text organizer_name
        text contact_email
        text contact_phone
        text banner_url "nullable"
        text logo_url "nullable"
        event_status status "draft, published, closed, cancelled"
        int max_registrations "nullable, no cap if empty"
        timestamptz registration_starts_at "nullable"
        timestamptz registration_ends_at "nullable"
        jsonb theme "reserved for the page builder"
        timestamptz created_at
        timestamptz updated_at
    }
    TICKET_CATEGORIES {
        uuid id PK
        uuid event_id FK
        text name "unique per event"
        int quantity "seats"
        timestamptz created_at
    }
    REGISTRATIONS {
        uuid id PK
        text registration_code UK "REG-XXXXXXXXXXXX"
        uuid event_id FK
        uuid ticket_category_id FK
        text full_name
        text email
        text phone
        jsonb answers "reserved for the form builder"
        timestamptz created_at
    }
```

- **Seats left are calculated, not stored:** `quantity` minus the number of registrations for that category. A stored counter could drift out of sync with the real rows.
- **Deleting an event deletes its ticket categories and registrations** (`ON DELETE CASCADE`). A ticket category that already has registrations **can't be deleted** (`ON DELETE RESTRICT`), so no registration loses its ticket.
- **Indexes** on every foreign key column (`org_id`, `event_id`, `ticket_category_id`), because each page looks rows up by them.
- Login sessions are not in Postgres: they are Redis keys `session:<random id>` holding `{ userId, orgId }`, which expire after 7 days.

## Scope and assumptions

To keep the project simple, some features are limited on purpose:

- **Phone numbers are Indian only.** The sign-up form shows a fixed `+91` country code and accepts a 10-digit number. The number is stored with the country code (for example `+919876543210`), so adding more countries later doesn't require changing existing data. A full version would have a country dropdown and validate each country's number format.
- **Events are shared by link only.** Each published event has a public page at `/event/<slug>` (for example `/event/dance-mela`), which anyone can open without an account. Organizers share it themselves, using the **Copy link** button on the dashboard and on the event page. There is no public page that lists or searches all events; a full version could add one. Draft events have no public page.
- **Public links only work for others once the app is deployed.** Locally the link starts with `http://localhost:3000`, which only opens on your own computer. On a deployed app, the copied link uses the deployed address automatically.

Assumptions:

- **One organizer account per organization.** Sign-up creates the organization and one user. Inviting more team members is not built.
- **All times are India time (IST, UTC+05:30).** Organizers enter times in IST and everyone sees them in IST, matching the India-only phone numbers.
- **An event happens on one day.** It has one date with a start and end time.
- **Participants don't have accounts.** They register with name, email and phone. Their registration ID and the confirmation email are how they find their registration again.
- **One registration per email per event.** Registering again with the same email shows a message instead of creating a second registration.
- **Participants choose their own ticket category.** For example, nobody checks that a Student Pass holder is a student; the organizer can check at the event.
- **Tickets are free.** There are no prices or payments.
- **Registration closes when the event ends,** unless the organizer sets an earlier registration end time.

## Prerequisites

Install these before you start:

- [Docker Desktop](https://www.docker.com/products/docker-desktop/), and make sure it is **running**
- [Node.js](https://nodejs.org/) (tested with Node 24)
- [pnpm](https://pnpm.io/installation)

## Getting started

### 1. Install dependencies

```bash
pnpm install
```

### 2. Set up environment variables

Copy the example file:

```bash
cp .env.example .env.local
```

On Windows Command Prompt, use `copy .env.example .env.local` instead.

The example values already match the local Docker services, so you don't need to change anything. `.env.local` is ignored by git, so put any personal or secret values there.

**Confirmation emails (optional).** Registrations send a confirmation email through Gmail SMTP. To turn it on, set `SMTP_USER` to a Gmail address and `SMTP_PASSWORD` to a Gmail **app password** for it (Google Account → Security → 2-Step Verification → App passwords). Never use your normal Gmail password. If these are empty, registration still works and the app logs that the email was skipped. On a deployed app, also set `APP_URL` to its public address, so the links in emails point to it.

### 3. Start Postgres and Redis

```bash
docker compose up -d
```

The first run downloads the Postgres and Redis images, which takes a minute.

Check that both services are up:

```bash
docker compose ps
```

Wait until the `STATUS` column shows `(healthy)` for both `postgres` and `redis`.

### 4. Start the app

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

## Local services

These are local development values only. They are not used in production.

| Service  | Address          | User             | Password                      | Database         |
| -------- | ---------------- | ---------------- | ----------------------------- | ---------------- |
| Postgres | `localhost:5432` | `event_platform` | `event_platform_dev_password` | `event_platform` |
| Redis    | `localhost:6379` | (none)           | (none)                        | (none)           |

Local Redis has **no password**. The official Redis image starts without authentication and needs no `environment:` settings, which is fine for a database that only runs on your machine. A production Redis (for example Upstash or Redis Cloud) always requires a password, and the app gets it from its connection URL.

Open a Postgres shell:

```bash
docker compose exec postgres psql -U event_platform -d event_platform
```

Open a Redis shell:

```bash
docker compose exec redis redis-cli
```

## Stopping and resetting

| Command                  | What it does                                              |
| ------------------------ | --------------------------------------------------------- |
| `docker compose stop`    | Stops the services. Data is kept.                         |
| `docker compose down`    | Removes the containers. Data is kept in Docker volumes.   |
| `docker compose down -v` | Removes the containers **and deletes all database data**. |

## Project structure

| Folder                 | What's in it                                                                                                                  |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`             | Pages and routes (Next.js App Router)                                                                                         |
| `src/components/`      | React components: `ui/` for small shared pieces (field error, phone input), plus one folder per feature (`auth/`, `events/`)  |
| `src/db/`              | Every data store the app connects to, one folder each: `postgres/` (Drizzle client and `schema/`) and `redis/` (Redis client) |
| `src/lib/actions/`     | Server Actions, such as `signUp` and `signIn`                                                                                 |
| `src/lib/validations/` | Zod schemas for form input; `common.ts` holds rules shared by several forms (email, phone)                                    |
| `src/lib/auth/`        | Login sessions, stored in Redis with a cookie holding the session ID                                                          |
| `drizzle/`             | Generated SQL migrations                                                                                                      |

Code that connects to storage lives in `src/db/`, with one folder per store, so a new data store gets its own folder there too. Code that uses the stores (actions, sessions) lives in `src/lib/`.

## Learning notes

While building this project, I kept notes on the concepts and tradeoffs behind each decision, written as the questions I asked along the way. They cover, for example, Redis vs Postgres for sessions, ORM vs plain SQL, Docker volumes and healthchecks, and supply-chain risks in npm packages. See [`notes/index.md`](notes/index.md).

## Known issues

- **Events can't be edited or deleted after they are created.** Only the status, ticket categories and registration settings can be changed.
- **Ticket categories can't be edited,** only added or removed, and a category with registrations can't be removed.
- **Unpublishing an event that already has registrations hides its public page.** Existing confirmation pages and emails still work.
- **Emails are not retried.** If Gmail fails, the registration is still saved and the error is logged, but the email isn't sent again.
- **Participant emails are not verified.** Someone could register with another person's email address, and that person would get the confirmation email.
- **No rate limiting** on sign-in or on the public registration form.
- **Sign-in doesn't work on `http://localhost` in Safari,** because the session cookie is marked `Secure` and Safari doesn't treat localhost as secure. Use Chrome or Firefox locally; the deployed app (HTTPS) works in every browser.

## Troubleshooting

**Port 5432 or 6379 is already in use.** Another Postgres or Redis is running on your machine. Stop it, or change the left-hand number in `ports:` in `docker-compose.yml` (for example `"5433:5432"`) and connect on that port.

**Changing the Postgres user or password has no effect.** Postgres reads these values only on its first start, when the data volume is empty. To apply new values, reset with `docker compose down -v` and start again. This deletes all local data.
