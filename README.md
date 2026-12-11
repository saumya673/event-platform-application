# Event Platform

A Next.js app where organizations sign up, log in and manage events.

- **Postgres** stores organizations and users.
- **Redis** stores login sessions.

Both run locally in Docker, so you don't need to install either of them yourself.

## Tech stack

| Technology                                                                                          | Used for                             | Why                                                                                                                                                                                                                                                                                                        |
| --------------------------------------------------------------------------------------------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Next.js 16](https://nextjs.org) (App Router) + React 19                                            | Pages, server actions, request proxy | Rendering, server-side logic and auth checks live in one TypeScript codebase, with no separate API server.                                                                                                                                                                                                 |
| TypeScript                                                                                          | All application code                 | Catches type errors at compile time, especially in database queries and session data.                                                                                                                                                                                                                      |
| [Tailwind CSS 4](https://tailwindcss.com)                                                           | Styling                              | Styles stay next to the markup, with no separate CSS files to maintain.                                                                                                                                                                                                                                    |
| [PostgreSQL 18](https://www.postgresql.org)                                                         | Organizations and users              | Relational data with constraints and transactions. Sign-up creates an organization and its first user in one transaction, so neither can exist without the other.                                                                                                                                          |
| [Redis 8](https://redis.io)                                                                         | Login sessions                       | Lookups are served from memory and are very fast, and built-in key expiry (TTL) removes sessions after 7 days with no cleanup job. As a store outside the app, every app instance sees the same sessions, so logout takes effect everywhere at once. AOF persistence keeps sessions across Redis restarts. |
| [Drizzle ORM](https://orm.drizzle.team) + [`postgres`](https://github.com/porsager/postgres) driver | Database queries and migrations      | Drizzle's queries read like SQL and are type-checked against the schema. `drizzle-kit` generates versioned SQL migrations, so anyone can recreate the same tables. Plain SQL is still possible for complex queries.                                                                                        |
| Docker Compose                                                                                      | Running Postgres and Redis locally   | One command starts both services with pinned versions, so nobody installs or configures databases by hand.                                                                                                                                                                                                 |
| pnpm                                                                                                | Package management                   | Fast installs, and the exact version is pinned in `package.json`.                                                                                                                                                                                                                                          |

## Scope

To keep the project simple, some features are limited on purpose:

- **Phone numbers are Indian only.** The sign-up form shows a fixed `+91` country code and accepts a 10-digit number. The number is stored with the country code (for example `+919876543210`), so adding more countries later doesn't require changing existing data. A full version would have a country dropdown and validate each country's number format.
- **Events are shared by link only.** Each published event has a public page at `/event/<slug>` (for example `/event/dance-mela`), which anyone can open without an account. Organizers share it themselves, using the **Copy link** button on the dashboard and on the event page. There is no public page that lists or searches all events; a full version could add one. Draft events have no public page.
- **Public links only work for others once the app is deployed.** Locally the link starts with `http://localhost:3000`, which only opens on your own computer. On a deployed app, the copied link uses the deployed address automatically.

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

## Troubleshooting

**Port 5432 or 6379 is already in use.** Another Postgres or Redis is running on your machine. Stop it, or change the left-hand number in `ports:` in `docker-compose.yml` (for example `"5433:5432"`) and connect on that port.

**Changing the Postgres user or password has no effect.** Postgres reads these values only on its first start, when the data volume is empty. To apply new values, reset with `docker compose down -v` and start again. This deletes all local data.
