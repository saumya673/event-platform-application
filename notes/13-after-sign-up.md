# After sign-up: log the user in, or send them to /login?

## Q: What's the difference between logging the user in straight after sign-up and redirecting them to login?

**Short answer:** Both save the user to the database first. Auto-login then creates a session right away, the same way sign-in does, and sends the user to the dashboard. Redirecting to `/login` creates no session, so the user signs in with the password they just chose. Auto-login is smoother for the user. Redirecting keeps all session code in one place (sign-in), and it's the natural choice when the email must be verified before the user can log in.

**Option A: redirect to `/login` (what this project's design does)**

```text
sign up → validate → hash → insert org + user → "registration successful" → /login
user types email + password → sign in → session in Redis → cookie → /organization-dashboard
```

- Sign-up only writes to the database. It never touches Redis or cookies.
- Only the sign-in action creates sessions, so there's one place to get right (random session id, TTL, cookie flags).
- Cost: one extra step for the user, who has to type the password they just chose.
- It's the usual flow when the email must be verified first. The user can't log in until they click the link in the email, so there's nothing to log them into yet.

**Option B: log in straight after sign-up**

```text
sign up → validate → hash → insert org + user → create session in Redis → set cookie → /organization-dashboard
```

- Better experience: the user lands in the app right away.
- Sign-up and sign-in both need to create a session. Move that code into one shared helper (e.g. `createSession(userId, orgId)`) and call it from both, so it isn't written twice.
- The account is saved first, then the session is created. If the Redis step fails, the account still exists. Show "account created, please log in", not "sign-up failed". Otherwise the user tries again and gets "email already taken".
- Without email verification, anyone can sign up with someone else's email and get a logged-in session straight away. With option A they can too, by logging in, so verification is what actually fixes this, not the redirect.

**Same in both**

- Session security is the same: a new random session id, stored in Redis with a TTL, in an `HttpOnly; Secure; SameSite=Lax` cookie.
- Both still have to handle a duplicate email on sign-up.

**Which to choose**

- Email verification required → redirect to login (or a "check your email" page).
- No verification and you want less friction → auto-login, using the shared `createSession` helper.
- This project: redirect to login for now. Once sign-in has a `createSession` helper, switching to auto-login is a small change.
