# Event Platform

A Next.js app where organizations sign up, log in and manage events.

- **Postgres** stores organizations and users.
- **Redis** stores login sessions.

Both run locally in Docker, so you don't need to install either of them yourself.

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

| Command                  | What it does                                               |
| ------------------------ | ---------------------------------------------------------- |
| `docker compose stop`    | Stops the services. Data is kept.                          |
| `docker compose down`    | Removes the containers. Data is kept in Docker volumes.    |
| `docker compose down -v` | Removes the containers **and deletes all database data**.  |

## Troubleshooting

**Port 5432 or 6379 is already in use.** Another Postgres or Redis is running on your machine. Stop it, or change the left-hand number in `ports:` in `docker-compose.yml` (for example `"5433:5432"`) and connect on that port.

**Changing the Postgres user or password has no effect.** Postgres reads these values only on its first start, when the data volume is empty. To apply new values, reset with `docker compose down -v` and start again. This deletes all local data.
