# Unique constraints

## Q: What does `.unique()` do on a column?

**Short answer:** It adds a unique constraint: Postgres refuses any insert or update that would put a value already in that column into a second row. To enforce it, Postgres creates an index on the column, so lookups by that column are fast too.

### Example

```ts
email: text().notNull().unique(),
```

The first sign-up with `ravi@mail.com` is saved. A second insert with the same email fails:

```
duplicate key value violates unique constraint "users_email_unique"
```

The app catches that error and shows "email already registered".

## Q: Why not just check in code whether the email exists before inserting?

**Short answer:** Because of race conditions. Two requests at the same moment can both check, both see "no user", and both insert. Only the database sees every insert one at a time, so only a database constraint actually guarantees uniqueness. A check in code is still useful for showing a friendly message, but it doesn't replace the constraint.

### The race

1. Request A runs `SELECT ... WHERE email = 'ravi@mail.com'` and finds nothing.
2. Request B runs the same query and also finds nothing.
3. A inserts.
4. B inserts. Without a constraint there are now two users with the same email.

With `.unique()`, step 4 fails. For what our sign-up code does when it fails (the rollback, and Postgres making the second insert wait), see [Catching errors](15-catch-errors-and-unknown.md#q-what-happens-when-two-users-try-to-register-with-the-same-email).

## Q: Is `Ravi@mail.com` the same as `ravi@mail.com` for a unique column?

**Short answer:** No. The constraint compares the exact text, so both would be allowed and one person could have two accounts. Normalize before saving and before looking up: `.trim().toLowerCase()` (for example in the zod schema).

### Other options

- Store the email lowercased (what this project does). Simple, and the index works for login lookups.
- A unique index on `lower(email)`. The database enforces it, but every query must also use `lower(email)` to use the index.
- Postgres `citext` type (case-insensitive text). Needs an extension.

## Q: What's the difference between `.unique()` and `.primaryKey()`?

**Short answer:** A primary key is unique and not null, and it's the row's main identity. A table has only one. You can put `.unique()` on any number of columns, and it allows nulls unless you also add `.notNull()` (in Postgres, multiple nulls don't count as duplicates by default).
