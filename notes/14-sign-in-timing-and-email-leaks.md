# Sign-in: timing attacks and leaking which emails are registered

## Q: Why run argon2 verify against a dummy hash when the email doesn't exist?

**Short answer:** Without it, a wrong email gets an instant error (no user, nothing to verify), and a wrong password gets a slow one (argon2 takes tens of milliseconds). An attacker can measure that difference and find out which emails are registered, even though both errors say "invalid email or password". Verifying against a dummy hash makes both cases take about the same time.

```ts
const DUMMY_HASH = await hash("dummy-password-never-used"); // made once, same argon2 settings

const [user] = await db.select().from(users).where(eq(users.email, email));
const passwordOk = await verify(user?.passwordHash ?? DUMMY_HASH, password);

if (!user || !passwordOk) {
  return { error: "Invalid email or password" };
}
```

- The dummy must be a real hash made with `hash()` and the same settings. A made-up string fails instantly, which brings the timing difference back.
- Always check `!user` too, so typing the dummy password never logs anyone in.

## Q: If sign-up already says "email already registered", why bother? Isn't it a waste of time?

**Short answer:** It's a fair point: the sign-up message leaks the same thing, so the dummy hash alone doesn't stop anyone from learning which emails are registered. I'd still add it because it costs three lines. And the two leaks aren't equally easy to exploit: checking emails through sign-up creates accounts and is easy to spot, while failed logins look like normal traffic.

- **Sign-up is a noisy way to check emails.** For every email that isn't registered, the attacker creates a real account (a new org + user row), which shows up in the database and can be rate limited or flagged. Failed logins look like users mistyping their passwords.
- **The sign-up leak can be removed later.** If email verification is added, sign-up can show "check your email" for every email, registered or not, and send the "you already have an account" message to the inbox instead. Then the login timing would be the only leak left, and it's easier to fix it now than to remember it then.
- **Rate limiting covers both.** Limiting attempts per IP and per email (Redis `INCR` + `EXPIRE`) slows down checking emails through either form. It's the more important defense; the dummy hash is a cheap extra one.
- **What it costs:** each failed login with an unknown email now runs one argon2 verify (CPU time). That's another reason to rate limit login.
- **When it's fine to skip:** in a small app where knowing that an email is registered doesn't matter much. It matters more when an account reveals something sensitive (e.g. a health or dating app) or is used for phishing ("we noticed you have an account at...").
