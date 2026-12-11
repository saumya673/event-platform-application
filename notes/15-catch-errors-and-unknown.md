# Catching errors: `unknown`, `instanceof` and unique violations

## Q: What is `error: unknown` in a catch block? Why unknown?

**Short answer:** In JavaScript you can `throw` any value: an `Error`, a string, a number, even `undefined`. And the error can come from any line inside the `try`, including library code. So TypeScript can't know what the caught value is, and types it as `unknown`. `unknown` means "could be anything, check before you use it": TypeScript won't let you read `error.message` or `error.cause` until you've narrowed it, for example with `instanceof`.

```ts
throw new Error("boom"); // usual
throw "boom"; // allowed: a string
throw 42; // allowed: a number
throw undefined; // allowed
```

**`unknown` vs `any`**

- Both mean "could be anything".
- `any` turns type checking off: `error.cause.code` compiles, and crashes at runtime if `error` is a string.
- `unknown` keeps checking on: you must prove the type first.
- Catch variables used to be `any`. TypeScript 4.4 added the `useUnknownInCatchVariables` option, which `"strict": true` turns on, so in strict projects they're `unknown`.

**Narrowing with `instanceof`**

```ts
catch (error) {
  // error: unknown
  if (error instanceof DrizzleQueryError) {
    // error: DrizzleQueryError here, so error.cause is allowed
  }
}
```

Each check tells TypeScript more, so the next line can use it. That's how `isUniqueViolation` reaches `error.cause.code` safely.

## Q: How do we detect a duplicate email after the insert?

**Short answer:** Postgres rejects the insert with error code `23505` (unique violation). Drizzle wraps that error in a `DrizzleQueryError`, with the original `PostgresError` in `.cause`. We check the two types and the code, return a form error for this case, and rethrow anything else.

```ts
function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof DrizzleQueryError &&
    error.cause instanceof postgres.PostgresError &&
    error.cause.code === "23505"
  );
}
```

- Rethrow other errors (`throw error`), so problems like the database being down aren't shown as "email taken".

## Q: What happens when two users try to register with the same email?

**Short answer:** Exactly one account is created, whatever the timing. The second user's insert fails with `23505`, the transaction rolls back (so their organization row is removed too), and our `catch` turns it into "This email is already registered" on the form. If both submit at the same moment, Postgres makes the second insert wait until the first transaction finishes, then fails it (or lets it through if the first one rolled back).

### Case 1: one after the other (the usual case)

1. A signs up with `abc@gmail.com`: org A and user A are saved.
2. Later, B signs up with `abc@gmail.com`. B's transaction inserts org B (not committed yet).
3. B's user insert hits the unique constraint: Postgres raises `23505`.
4. The transaction rolls back, so org B is removed.
5. The `catch` sees `23505` and returns the email error. B sees the message, and their other inputs are still filled in.

Result: 1 organization and 1 user, both A's.

### Case 2: at the same moment (the race)

```
A: BEGIN → insert org A → insert user abc@gmail.com   (not committed yet)
B: BEGIN → insert org B → insert user abc@gmail.com   ⏸ waits
```

B's insert neither fails nor succeeds right away. Postgres sees that another transaction has inserted the same value into the unique index but hasn't committed yet, so B waits to see how A ends:

- **A commits:** B's insert fails with `23505`, and B's transaction rolls back. Same ending as case 1.
- **A rolls back** (e.g. an error or a crash): the email is free again, so B's insert succeeds and B gets the account.

### Why "catch only" handles both

- Every duplicate ends in `23505`, whatever the timing, so one `catch` covers both cases.
- With SELECT-first, A and B would both check before either inserted, both see "no user", and the loser's insert would throw an error that nothing catches: a crash, not a form error. See [Unique constraints](10-unique-constraints.md) for the race itself.
- The transaction is what keeps the data clean: without it, B's failed sign-up would leave behind an organization with no users.

## Q: What is 23505?

**Short answer:** It's a Postgres error code (a SQLSTATE) that means "unique violation": the insert would have created a duplicate in a column with a unique constraint. Every Postgres error has a 5-character code like this. Checking the code is more reliable than reading the error message, because messages can change or be translated, and the codes don't.

- The first 2 characters are the class: `23` means "integrity constraint violation".
- Other codes in the same class:

| Code    | Meaning                 | Example                                         |
| ------- | ----------------------- | ----------------------------------------------- |
| `23505` | unique violation        | signing up with an email that already exists    |
| `23503` | foreign key violation   | a user with an `org_id` that has no organization |
| `23502` | not null violation      | inserting a user without a `phone`              |

- The full list is in the Postgres docs, under "PostgreSQL Error Codes" (Appendix A).
- The error also says which constraint failed (`constraint_name`, e.g. `users_email_unique`). If a table has several unique columns, check that too, so you know which field to show the error on. Our `users` table has only one (email), so the code is enough.

## Q: Why import the `postgres` package in the action, if Drizzle runs the queries?

**Short answer:** Only for its error class. `postgres` is the driver: Drizzle builds the SQL, and the driver sends it to the database (see `src/db/index.ts`). When Postgres rejects a query, the driver creates the `PostgresError`, and Drizzle wraps it. To check `error.cause instanceof postgres.PostgresError`, we need the class from the driver.

```
DrizzleQueryError          ← from drizzle-orm (the wrapper)
  └─ .cause: PostgresError ← from the postgres driver
       └─ .code: "23505"   ← from Postgres itself
```
- This is why we don't SELECT first: see [Unique constraints](10-unique-constraints.md) and the race condition, where two requests both see "no user" and then both try to insert.

## Q: Why we should not redirect in try catch?

**Short answer:** `redirect()` doesn't return. It works by throwing a special error (`NEXT_REDIRECT`), and Next.js catches that error further up and turns it into the redirect response. If you call it inside a `try`, your own `catch` gets that error first. If the catch swallows it or returns a form error, Next.js never sees it, so the user isn't redirected. So: do the risky work inside `try`, and call `redirect()` after the `try/catch`.

```ts
// ❌ redirect inside try
try {
  await db.insert(users).values(...);
  redirect("/sign-in");          // throws NEXT_REDIRECT...
} catch (error) {
  return { error: "Something went wrong" }; // ...caught here: no redirect, and the user sees an error even though sign-up worked
}

// ✅ redirect after try/catch (what signUp does)
try {
  await db.insert(users).values(...);
} catch (error) {
  if (isUniqueViolation(error)) return { errors: { email: [...] } };
  throw error;
}
redirect("/sign-in?registered=successful");
```

- `redirect()`'s TypeScript return type is `never`: a hint that it always throws, so code after it never runs.
- Same for `notFound()`, `forbidden()`, `unauthorized()` and `permanentRedirect()`: all of them throw.
- Our `signUp` catch would actually survive it by luck, because it rethrows anything that isn't a unique violation. But a catch that logs and returns a generic error, or any later change to the catch, would silently break the redirect. Keeping `redirect()` outside the `try` means you don't depend on what the catch does.
- If you really need a `try` around code that might redirect (e.g. a helper that calls `notFound()`), put `unstable_rethrow(error)` as the first line of the catch. It rethrows Next.js's own errors and does nothing for yours.
- `finally` still runs when `redirect()` throws, so cleanup there is fine.
