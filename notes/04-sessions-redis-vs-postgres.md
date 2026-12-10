# Sessions: Redis vs Postgres

**Decision for this project:** Redis for sessions, Postgres for organizations and users. Both options below are valid; only the in-process cache is wrong.

## Q: Why don't we just use Postgres for sessions? Can't we store sessions in a cache?

**Short answer:** We could. A `session` table in Postgres is a mainstream, production-grade choice, and at this app's scale the speed difference won't be noticeable. But "a cache" inside the Next.js process (a JavaScript `Map`) is wrong: it's lost on restart, it isn't shared between app instances, and it breaks logout.

### Option A: sessions in a Postgres table ✅

```sql
CREATE TABLE session (
  id          TEXT PRIMARY KEY,
  user_id     UUID NOT NULL,
  org_id      UUID NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL
);

SELECT user_id, org_id FROM session WHERE id = $1 AND expires_at > now();
```

- About 1 ms by primary key on a small table.
- No built-in TTL: check `expires_at > now()` and delete old rows now and then (on login, or with a scheduled job).
- Logout: `DELETE` takes effect for everyone at once.
- One fewer service to run.

### Option B: an in-memory `Map` inside the app ❌

1. **Restart = everyone logged out.** The memory is lost on every deploy.
2. **Not shared.** On Vercel or behind a load balancer there are many app processes. A user logs in on process 1; process 2 doesn't know them, so they're sent to `/login`.
3. **Caching Postgres sessions per process breaks logout.** The row is deleted, but another process's cache still accepts the session until that cache expires. That's a security bug.

**That's why Redis exists in this setup:** it's shared memory **outside** the app. Every instance sees the same sessions, and logout works everywhere at once.

### Comparison

|                                 | Postgres only                | Postgres + Redis |
| ------------------------------- | ---------------------------- | ---------------- |
| Services to run                 | 1                            | 2                |
| Session lookup                  | ~1 ms                        | well under 1 ms  |
| Expiry                          | `expires_at` check + cleanup | built-in TTL     |
| Logout everywhere at once       | ✅                           | ✅               |
| Shows the session-store pattern | –                            | ✅               |

## Q: You said Postgres keeps data in RAM too. If the lookup happens in RAM, isn't it the same as Redis?

**Short answer:** Partly. Postgres caches frequently used data in RAM ("shared buffers"), so a busy session table wouldn't touch the disk on reads. But Postgres still does more work per query: it parses and plans SQL, walks an index, checks transaction visibility, and runs a process per connection. On writes it waits for the disk by default. Redis does one hash-table lookup. Both are under a millisecond at small scale; the gap matters only at very high traffic.

| Step                   | Redis `GET`                                 | Postgres `SELECT`                            |
| ---------------------- | ------------------------------------------- | -------------------------------------------- |
| Understand the request | very simple command                         | parse SQL, plan the query                    |
| Find the data          | one hash-table lookup                       | walk an index, read the row                  |
| Correctness checks     | none                                        | transaction visibility (MVCC)                |
| Per connection         | very little                                 | a whole server process                       |
| Writes                 | saved to disk ~every 1 s, in the background | waits for the disk on each commit by default |

At small scale, the **network trip** between the app and the database usually costs more than the lookup itself.

## Q: Which companies use Postgres to store sessions?

**Short answer:** What companies use internally is rarely public, so don't name companies from memory. Point to popular frameworks whose **default or standard** session storage is a SQL database instead. Every app built on them with default settings does it.

- **Django:** the default session backend is a database table (`django_session`), usually Postgres
- **Laravel:** the default session driver is `database` (since Laravel 11)
- **Auth.js / NextAuth:** with a database adapter, sessions are rows in a `sessions` table
- **Supabase Auth:** tracks login sessions in Postgres tables

## Interview summary

> "For sessions I'd use either Postgres or Redis. Postgres is simpler with one fewer service, and many frameworks default to it. Redis gives built-in TTL, faster lookups and a shared store that every app instance can reach. The one wrong answer is an in-process memory cache, because it's lost on restart and not shared between instances. I chose Redis here, with AOF persistence so a Redis restart doesn't log everyone out."
