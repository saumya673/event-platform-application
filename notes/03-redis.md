# Redis: how it stores data, TTL and persistence

## Q: How is `SET session:test "hello" EX 60` stored in Redis?

**Short answer:** Redis is one big key → value dictionary in RAM. The key `session:test` maps to the string `"hello"`. `EX 60` stores an absolute "delete at" timestamp (now + 60 s) in a separate expiry dictionary.

```
SET  session:test  "hello"  EX 60
 │        │           │      │  └─ 60 seconds
 │        │           │      └─ expire after (EX = seconds, PX = milliseconds)
 │        │           └─ value
 │        └─ key
 └─ command
```

```
Main dictionary                       Expiry dictionary
"session:test" → "hello"              "session:test" → 1765372860000 (ms timestamp)
```

**Keys**

- Just strings. One flat space: no tables, no folders.
- The `:` has **no meaning to Redis**. `type:id` (`session:abc`, `user:42`) is a naming convention to keep keys organized.

**Values**

- `SET` creates a **string**: any bytes (text, numbers, JSON), up to 512 MB.
- Other types: **hash** (a small dictionary of fields), **list**, **set**, **sorted set**.

**How expiry works**

- Redis stores the exact deletion time, not "60". `TTL` = that time minus now, worked out each time you ask.
- Expired keys are deleted two ways:
  - **On access:** a `GET` checks the expiry first; if it has passed, the key is deleted and `nil` is returned. You never see an expired value.
  - **In the background:** about 10 times a second, Redis samples keys that have expiry times and deletes the expired ones, so keys nobody reads don't use RAM forever.

## Q: What do the TTL numbers mean?

| `TTL` returns     | Meaning                                                    |
| ----------------- | ---------------------------------------------------------- |
| a positive number | seconds left                                               |
| `-1`              | the key exists but **never expires** (`SET` without `EX`)  |
| `-2`              | the key doesn't exist (never created, expired, or deleted) |

- `-1` on a session key is a bug: a session that never expires.
- **Reading does not reset the TTL.** `GET` leaves the timer alone. A session expires a fixed time after login unless you call `EXPIRE` again (a "sliding" session).

## Q: How will this project store sessions?

```
SET session:<random-id> '{"userId":"...","orgId":"...","createdAt":"..."}' EX 604800
```

- Key: `session:` plus the random id that's also in the user's cookie
- Value: `JSON.stringify(session)`; read back with `JSON.parse`
- TTL: 604800 s = 7 days
- Logout: `DEL session:<id>`
- Proxy check: `GET session:<cookie>` → `null` means missing or expired → redirect to `/login`
- JSON string rather than a hash, because the whole session is always read and written at once.

## Q: With `--appendonly yes`, does data live in both memory and disk? Then what's the point? In-memory is why we use Redis; otherwise we'd use Postgres.

**Short answer:** Yes, it's in both, but they do different jobs. **All reads are served from RAM**; the disk is only a backup log, read once when Redis starts. Writes are added to a buffer that's saved to disk about once per second in the background, so speed is nearly unaffected.

```
       write
         │
         ▼
     ┌───────┐
     │  RAM  │ ──► every read is served here
     └───┬───┘
         │ added to a log (saved every ~1 s)
         ▼
   ┌───────────┐
   │ disk (AOF)│ ──► read only at startup to rebuild RAM
   └───────────┘
```

- **AOF (append-only file):** a log of every write command, replayed at startup.
- `appendfsync everysec` (the default): writes are saved to disk once per second. Tradeoff: up to ~1 s of writes can be lost if the machine loses power.
- **RDB snapshots:** a full copy of memory saved every few minutes. The official image already does this to `/data` by default; AOF makes saving more frequent.
- Expiry times are written as absolute timestamps, so a key keeps its remaining TTL across a restart.
- AOF without a volume is useless: the file lives inside the container and `docker compose down` deletes it.

## Q: How does Redis persistence work in production?

**Short answer:** Most teams use managed Redis (Upstash, AWS ElastiCache, Redis Cloud), where the provider handles persistence, replicas and failover. You only get a URL. Self-hosted Redis is configured with AOF and/or RDB plus a replica.

Whether to persist depends on what's stored:

| Data in Redis                        | Persist?    | Why                             |
| ------------------------------------ | ----------- | ------------------------------- |
| Pure cache (a copy of Postgres data) | often no    | rebuild it from Postgres        |
| **Sessions**                         | **yes**     | losing them logs everyone out   |
| Queues, rate limits                  | usually yes | losing them causes visible bugs |

In this project, sessions exist **only** in Redis, so persistence is on.
