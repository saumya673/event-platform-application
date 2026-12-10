# Zod validation

The sign-up schema is in `src/lib/validations/auth.ts`. For "Drizzle schema vs Zod schema", see [05](05-orm-and-drizzle.md).

## Q: How does a Zod schema work?

**Short answer:** A Zod schema describes what valid data looks like. You give it unknown input with `safeParse`, and it returns either clean, typed data or a list of errors, one set per field. It doesn't only check the data, it also cleans it (trim, lowercase), and the cleaned version is what you save.

### Parsing

```ts
const result = signUpSchema.safeParse(input);

if (!result.success) {
  // result.error has the errors
} else {
  // result.data is cleaned and typed
}
```

- `safeParse` returns the result. `parse` throws a `ZodError` instead.
- For forms, use `safeParse`: the errors are an expected outcome to send back to the form, not a crash.
- `z.flattenError(result.error).fieldErrors` turns the errors into `{ fieldName: ["message", ...] }`, ready to show under each input.

### A chain runs from left to right

```ts
email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email"));
```

1. `z.string()`: is it a string at all? If not, this field stops here.
2. `.trim()` then `.toLowerCase()`: `" Ravi@Mail.com "` becomes `"ravi@mail.com"`.
3. `.pipe(z.email(...))`: the cleaned value is passed into another schema, which checks the email.

| Kind      | Examples                                    | What it does                                   |
| --------- | ------------------------------------------- | ---------------------------------------------- |
| Type      | `z.string()`, `z.object()`                  | Is it the right kind of value?                 |
| Transform | `.trim()`, `.toLowerCase()`                 | Changes the value                              |
| Check     | `.min()`, `.max()`, `.regex()`, `z.email()` | Adds an error if a rule fails; value unchanged |

### Why `.pipe()` for the email (order matters)

`z.email().trim()` rejects `" ravi@mail.com "`, because the email check runs before the trim. `.pipe()` means "clean first, then check". This was tested on Zod 4.6.7.

### Rules in the sign-up schema, and why

- `.trim()` before `.min(1)`: a field with only spaces counts as empty.
- `.max()` on every text field: Postgres `text` has no length limit, so Zod is the only limit.
- Password `.min(8)`: the common minimum (NIST guidance). No `.trim()`, because spaces can be part of a password.
- Password `.max(128)`: argon2 is slow on purpose, so hashing huge "passwords" wastes CPU and could be used to slow the server down.
- Phone `.regex(/^\+?[0-9 -]{7,20}$/)`: deliberately loose. Real phone validation per country needs a library (libphonenumber).

## Q: What is `.refine`?

**Short answer:** `.refine` adds a custom check, written as a function that returns `true` (valid) or `false` (error). On an object, it sees all the fields, so it's how you check rules that involve two fields, like "password must equal confirm password". `path` decides which field the error is attached to.

```ts
z.object({ ... }).refine(
  (data) => data.password === data.confirmPassword,
  { message: "Passwords do not match", path: ["confirmPassword"] },
);
```

- Without `path`, the error belongs to the whole form, not a field, so it wouldn't show under any input.
- Use `.refine` for rules the built-in checks can't express. For a single field, prefer the built-ins (`.min`, `.regex`): they're clearer and give standard error codes.

### When does it run? (tested on Zod 4.6.7)

| Input                               | Errors returned                                                  |
| ----------------------------------- | ---------------------------------------------------------------- |
| Password `"1"`, confirm `"2"`       | too short **and** "Passwords do not match"                       |
| Empty org name, passwords different | "Organization name is required" **and** "Passwords do not match" |
| `confirmPassword` missing           | "expected string, received undefined", **no** refine error       |

- It still runs when other fields fail a check like `.min`, so the user sees every problem at once.
- It's skipped when a field has the wrong type (missing, or not a string), because the data isn't the shape the function expects.

## Q: If the browser already has `required` and `type="email"`, why validate on the server?

**Short answer:** Browser checks are for the user's convenience; anyone can skip them by sending the request directly (curl, devtools). The server must treat every request as untrusted and validate it again. Zod on the server is the real check.
