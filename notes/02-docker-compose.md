# Writing the docker-compose.yml

The final file is [`docker-compose.yml`](../docker-compose.yml) in the project root. These notes explain each part.

## YAML basics

- Indentation is meaningful. Use **spaces, never tabs**, 2 per level.
- `key: value` is a setting; `- item` is a list entry.
- Quote port mappings (`"5432:5432"`) so YAML doesn't misread `number:number` as some other kind of number.

## Q: What does `image: postgres:18-alpine` mean?

**Short answer:** The ready-made image to download from Docker Hub: official Postgres, major version 18, on the small Alpine Linux base.

- Pin the major version so an upgrade never happens by accident.
- `alpine` = smaller download.

## Q: What does `environment:` do for Postgres?

**Short answer:** On the first start, the Postgres image creates a user, password and empty database from `POSTGRES_USER`, `POSTGRES_PASSWORD` and `POSTGRES_DB`.

- `POSTGRES_PASSWORD` is the only required one.
- ⚠️ **First start only.** The values are applied only when the data folder is empty. Changing them later has no effect on the existing database; you must reset the volume (`docker compose down -v`, which deletes the data).
- Dev passwords in the compose file are fine because the database only runs locally. Real production secrets never go in committed files.
- Redis needs **no** `environment:` block. The official image starts with no password, which is fine locally. Production Redis always requires a password.

## Q: What does `ports: - "5432:5432"` mean?

**Short answer:** Forward port 5432 on my PC to port 5432 inside the container. The format is `"HOST_PORT:CONTAINER_PORT"`.

- Each container has its own separate network, so without this the app (running on Windows) couldn't reach the database.
- Left side = the port my app connects to (`localhost:5432`). Right side = the port Postgres listens on inside the container.
- If the host port is taken, change only the left side: `"5433:5432"`.

## Q: What are volumes, and why are they declared in two places?

**Short answer:** A container's own storage is temporary: removing the container deletes it. A volume is storage Docker manages outside the container, so the data survives. The top-level `volumes:` **creates** the volume; the service-level `volumes:` **attaches** it to a folder inside the container.

```yaml
services:
  postgres:
    volumes:
      - postgres-data:/var/lib/postgresql # attach: VOLUME_NAME:FOLDER_IN_CONTAINER

volumes: # top level, no indentation
  postgres-data: # create, with default settings
```

- Analogy: the top level = "make a drive called `postgres-data`"; the service = "plug it in at this folder".
- Declared at the top level because a volume outlives any single container, and several services could share it.
- `postgres-data:` with nothing after it = default settings.
- Docker prefixes the project name: `event-platform-application_postgres-data` (see `docker volume ls`).
- ⚠️ **Postgres 18 changed the path.** Mount at `/var/lib/postgresql`. Older tutorials use `/var/lib/postgresql/data`, which was correct up to Postgres 17 and fails on 18.
- Redis writes to `/data`, so: `redis-data:/data`.

## Q: What is a healthcheck?

**Short answer:** A command Docker runs again and again inside the container to check that the program is actually ready, not just started. It marks the container `starting`, `healthy` or `unhealthy`.

```yaml
healthcheck:
  test: ["CMD-SHELL", "pg_isready -U event_platform -d event_platform"]
  interval: 5s # check every 5 seconds
  timeout: 3s # a check taking longer than 3 s counts as failed
  retries: 10 # unhealthy only after 10 failures in a row
```

- Postgres: `pg_isready` asks "do you accept connections?"
- Redis: `["CMD", "redis-cli", "ping"]` → a ready server answers `PONG`.
- `CMD` = run the program directly (each word a list item). `CMD-SHELL` = pass one string to a shell. Both work for simple commands.

## Q: What does `command: ["redis-server", "--appendonly", "yes"]` do?

**Short answer:** Replaces the container's startup command so Redis starts with AOF persistence switched on. See [03-redis.md](03-redis.md).

## Reading `docker compose up` output

| Line                               | Meaning                                                |
| ---------------------------------- | ------------------------------------------------------ |
| `Image ... Pulled`                 | image downloaded (first time only)                     |
| `Volume ... Created`               | the named volume was created                           |
| `Network ..._default Created`      | Compose creates a private network automatically        |
| `Container ...-postgres-1 Started` | `-1` = copy number (a service can have several copies) |
| `Container ... Running`            | already running and unchanged, so left alone           |

`docker compose ps` → `Up 14 seconds (healthy)` means the healthcheck passed. `0.0.0.0:5432->5432/tcp` is the port mapping (`[::]` is the same for IPv6).
