# Talking to Postgres: drivers, ORMs, Drizzle, migrations and zod

**Decision for this project:** Drizzle ORM on top of the `postgres` (postgres.js) driver, with `drizzle-kit` for migrations.

## Q: Do we need to connect a database adapter for looking up in the database?

**Short answer:** No. "Adapter" is an **Auth.js** term: a plug that lets the Auth.js library save its data into your database. This project writes its own auth (argon2, its own session id and cookie), so there's nothing to plug in. What we need is a **driver** (required) and optionally an **ORM** on top.

```
your code
   │
   ▼
[optional] ORM / query builder   → write queries in TypeScript
   │
   ▼
driver / client                  → required: connects, sends SQL, returns rows
   │   network, localhost:5432
   ▼
Postgres
```

- **Drivers:** `pg` (node-postgres, the oldest and most used), `postgres` (postgres.js, newer with tagged-template syntax)
- **ORMs / query builders:** Drizzle (close to SQL, light), Prisma (more abstracted, own schema language), Kysely (type-safe query builder)
- Redis also needs its own client: `redis` (official) or `ioredis`. No adapter there either.

## Q: In industry, they use an ORM, right?

**Short answer:** Mostly. New TypeScript projects usually use Prisma or Drizzle. Larger codebases mix an ORM for everyday CRUD with plain SQL for complex or performance-critical queries. Some teams avoid ORMs on purpose. Either way, engineers are expected to know SQL.

Why teams use an ORM:

1. **Type safety:** `user.emial` fails at compile time, not in production
2. **Migrations:** schema changes are versioned files in git; one command rebuilds the same database anywhere
3. **Less repetitive code** for simple inserts and selects

Why Drizzle here:

- Reads like SQL, so you still learn SQL: `db.select().from(users).where(eq(users.email, email))`
- Tables defined in TypeScript (`schema.ts`)
- `drizzle-kit` handles migrations
- Prisma hides SQL more, so you'd learn Prisma rather than databases

## Q: Why two packages, `drizzle-orm` and `postgres`?

**Short answer:** They do different jobs. `drizzle-orm` is the **translator**: it turns TypeScript into SQL text plus values, and has no networking code. `postgres` is the **messenger**: it connects, logs in, sends the SQL and turns the returned bytes into JS objects. They're separate so you can pick the driver for where the app runs.

```
db.select().from(users).where(eq(users.email, email))
   │ drizzle-orm
   ▼
"SELECT ... FROM users WHERE email = $1", ["a@b.com"]
   │ postgres (driver)
   ▼
Postgres
```

| Where the app runs             | Driver under Drizzle              |
| ------------------------------ | --------------------------------- |
| Normal Node server, or locally | `postgres` or `pg`                |
| Neon on serverless (Vercel)    | `@neondatabase/serverless` (HTTP) |
| Supabase, AWS, etc.            | usually `postgres` or `pg`        |

Only the driver changes; the Drizzle queries stay the same.

## Q: What is `drizzle-kit`, and what's a "dev tool for migrations"?

**Short answer:** `drizzle-kit` is a command-line tool you run yourself during development; the app never imports it. It reads `schema.ts`, generates numbered SQL **migration** files, and applies them to the database. It's a devDependency because the running app doesn't need it.

```
schema.ts ──(drizzle-kit generate)──► drizzle/0000_xxx.sql ──(drizzle-kit migrate)──► real tables
```

- `schema.ts` is only a description. Postgres knows nothing about it until a migration runs.
- **`generate`:** compares the schema with the last snapshot and writes a migration (readable SQL)
- **`migrate`:** runs the migrations the database hasn't run yet, tracked in a bookkeeping table in Postgres
- **Migration** = one step in the database's history, committed to git:
  ```
  0000_create_organization_and_user.sql
  0001_add_phone_to_user.sql
  0002_create_events.sql
  ```
- That's how a reviewer gets identical tables: `docker compose up -d` → `pnpm db:migrate`.

| `package.json` list | Meaning                         | Examples                              |
| ------------------- | ------------------------------- | ------------------------------------- |
| `dependencies`      | the **running app** needs it    | `drizzle-orm`, `postgres`, `redis`    |
| `devDependencies`   | only for developing or building | `drizzle-kit`, `typescript`, `eslint` |

Install dev tools with `pnpm add -D`.

## Q: So I can still write SQL queries myself?

**Short answer:** Yes. Use Drizzle's `sql` template tag (on its own with `db.execute`, or mixed into a builder query), or the `postgres` driver directly. They share the same connection. The one rule: always pass values through `${}` in a tagged template, never by gluing strings together.

```ts
import { sql } from "drizzle-orm";

// whole query
await db.execute(sql`
  SELECT o.name, COUNT(u.id) AS user_count
  FROM organization o
  LEFT JOIN "user" u ON u.org_id = o.id
  WHERE o.created_at > ${since}
  GROUP BY o.name
`);

// just the hard part, inside a builder query
db.select({
  email: users.email,
  domain: sql<string>`split_part(${users.email}, '@', 2)`,
}).from(users);

// the driver directly
const [user] = await client`SELECT * FROM "user" WHERE email = ${email}`;
```

### SQL injection: the rule

```ts
// ✅ SAFE: tagged template, value sent separately as $1
sql`SELECT * FROM "user" WHERE email = ${email}`;

// ❌ SQL INJECTION: a string you built yourself
db.execute(`SELECT * FROM "user" WHERE email = '${email}'`);
```

- Tagged template (backtick directly after `sql` or `client`): the value is sent as a **parameter**, and Postgres treats it purely as data.
- A plain string: the input becomes **part of the SQL**. An email of `' OR '1'='1` could log in as anyone.

What you lose with plain SQL: column names aren't type-checked, and you describe result types yourself with `sql<Type>`.

## Q: So Drizzle verifies queries against the schema automatically?

**Short answer:** Not Drizzle at runtime: TypeScript, at compile time. The table objects in the schema files carry TypeScript types for their columns, so builder queries with a wrong column name, a missing required column or a wrong value type don't compile. Raw `sql` is just text to TypeScript, so it isn't checked. And nothing checks that the schema matches the real database: that's the job of migrations.

```ts
tx.insert(users).values({ pasword_hash: "..." });
//                        ^ TypeScript error: 'pasword_hash' doesn't exist

tx.execute(sql`INSERT INTO users (pasword_hash) VALUES (...)`);
// compiles fine; fails only when Postgres runs it
```

| Check                                                | Query builder                   | Raw `sql`                    |
| ---------------------------------------------------- | ------------------------------- | ---------------------------- |
| Column names and types (TypeScript, at compile time) | ✅                              | ❌                           |
| SQL injection protection (values sent as parameters) | ✅                              | ✅ (with the `sql` template) |
| Schema matches the real database                     | ❌ (migrations keep it in sync) | ❌                           |

- **Schema vs database:** Drizzle assumes they match. If you edit `users.ts` and forget `pnpm db:generate` + `pnpm db:migrate`, TypeScript is happy but the query fails at runtime. Drizzle doesn't warn at startup.
- **Renaming a column:** with the builder, TypeScript points to every query that uses the old name. With raw SQL you have to search for the queries yourself.
- **This project's choice:** the query builder for normal queries (sign-up, sign-in), keeping `sql` for things the builder can't express well.

## Q: For the schema we have to use zod, right?

**Short answer:** Both, for different jobs. The Drizzle schema (`pgTable`) describes the database tables and is used for migrations and type-checked queries. A zod schema checks the data a user submits at runtime, before anything is saved. Zod can't create tables, and it can't replace database rules like `UNIQUE`.

|                 | Drizzle table schema                       | Zod schema                                       |
| --------------- | ------------------------------------------ | ------------------------------------------------ |
| Describes       | Tables in Postgres                         | Data a user submits (a form, a request body)     |
| Used            | Creating migrations, type-checking queries | At runtime, before saving                        |
| Example rule    | `email` is `text NOT NULL UNIQUE`          | `email` looks like an email; the passwords match |
| In this project | `src/db/schema.ts`                         | Next to the sign-up action                       |

### Why the database rule is still needed

Two people sign up with the same email at the same moment. Both requests pass zod, because neither email exists yet. Only the `UNIQUE` constraint in Postgres stops the second insert. **Zod gives the user friendly error messages; the database protects the data.**

### Why one schema can't do both

The sign-up form and the tables have different fields:

- The form has `password` and `confirmPassword`. The table stores only `password_hash`.
- The form has fields for both the organization and the user, which go into two tables.

### Building zod from Drizzle: `drizzle-zod`

`createInsertSchema(users)` builds a zod schema from a table, so the two can't drift apart. It works well when a form matches a table (for example, "edit event"). For sign-up, a hand-written zod schema is clearer because the fields differ so much.

**Order in this project:** Drizzle tables first (sign-up needs somewhere to save data), then zod when writing the sign-up action.

## Q: How do you write a database schema? Is there a general way, or is it different for every ORM?

**Short answer:** The ideas are the same everywhere: tables, columns, types, and whether a column is required. Only the syntax changes between ORMs. Every ORM turns its schema into a SQL `CREATE TABLE` in the end.

### The same small table in SQL and in Drizzle

```sql
CREATE TABLE tags (
  id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL
);
```

```ts
export const tags = pgTable("tags", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
});
```

Read them side by side: each Drizzle line matches a SQL line.

| SQL                         | Drizzle                    |
| --------------------------- | -------------------------- |
| `CREATE TABLE tags`         | `pgTable("tags", { ... })` |
| `uuid PRIMARY KEY`          | `uuid().primaryKey()`      |
| `DEFAULT gen_random_uuid()` | `.defaultRandom()`         |
| `text NOT NULL`             | `text().notNull()`         |

Other ORMs write the same table differently: Prisma uses its own `.prisma` file, and TypeORM uses a TypeScript class. The table they create is the same.

⚠️ In SQL and Drizzle, a column can be empty (NULL) unless you add `NOT NULL` / `.notNull()`.
