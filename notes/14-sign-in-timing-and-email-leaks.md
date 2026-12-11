# Sign-in: timing attacks and leaking which emails are registered

## Q: Why run argon2 verify against a dummy hash when the email doesn't exist?

**Short answer:** Without it, a wrong email gets an instant error (no user, nothing to verify), and a wrong password gets a slow one (argon2 takes tens of milliseconds). An attacker can measure that difference and find out which emails are registered, even though both errors say "invalid email or password". Verifying against a dummy hash makes both cases take about the same time.

```ts
// top of src/lib/actions/auth.ts: no await, no export
const dummyHash = hash("dummy-password-never-used");

// inside signIn
const passwordOk = await verify(
  user?.passwordHash ?? (await dummyHash),
  result.data.password,
);

if (!user || !passwordOk) {
  return { error: "Invalid email or password", values };
}
```

- **A real hash, not a made-up string.** The dummy must come from `hash()`, with the same settings as real hashes. A made-up string makes `verify` fail instantly, which brings the timing difference back.
- **Always check `!user` too.** `verify(dummyHash, "dummy-password-never-used")` returns `true`, so without `!user`, typing that password with any unregistered email would get through.
- **No `await` at the top of the file.** `hash()` returns a Promise that starts the work. It's created once when the file loads, and each sign-in awaits the same Promise, which is already finished after the first time. A top-level `await` would make the whole file wait for the hash before it could load.
- **No `export`.** In a `"use server"` file, every export becomes an action the browser can call, so only async functions may be exported. The constant stays private to the file.

**Measured in this project** (average of 5 attempts):

| Case                                  | Time                     |
| ------------------------------------- | ------------------------ |
| Registered email, wrong password      | 22.8 ms                  |
| Unknown email, with the dummy hash    | 21.1 ms                  |
| Unknown email, without the dummy hash | ~0 ms (no verify at all) |

## Q: If sign-up already says "email already registered", why bother? Isn't it a waste of time?

**Short answer:** It's a fair point: the sign-up message leaks the same thing, so the dummy hash alone doesn't stop anyone from learning which emails are registered. I'd still add it because it costs three lines. And the two leaks aren't equally easy to exploit: checking emails through sign-up creates accounts and is easy to spot, while failed logins look like normal traffic.

- **Sign-up is a noisy way to check emails.** For every email that isn't registered, the attacker creates a real account (a new org + user row), which shows up in the database and can be rate limited or flagged. Failed logins look like users mistyping their passwords.
- **The sign-up leak can be removed later.** If email verification is added, sign-up can show "check your email" for every email, registered or not, and send the "you already have an account" message to the inbox instead. Then the login timing would be the only leak left, and it's easier to fix it now than to remember it then.
- **Rate limiting covers both.** Limiting attempts per IP and per email (Redis `INCR` + `EXPIRE`) slows down checking emails through either form. It's the more important defense; the dummy hash is a cheap extra one.
- **What it costs:** each failed login with an unknown email now runs one argon2 verify (CPU time). That's another reason to rate limit login.
- **When it's fine to skip:** in a small app where knowing that an email is registered doesn't matter much. It matters more when an account reveals something sensitive (e.g. a health or dating app) or is used for phishing ("we noticed you have an account at...").
