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

## Q: What is `?registered=successful` in the URL after sign-up? Why do we need it?

**Short answer:** A redirect is two separate requests, and the server doesn't remember anything between them. The sign-in page can't tell a normal visit from an arrival straight after sign-up, so the sign-up action passes a message along in the URL. The page reads it from `searchParams` and shows "Registration successful".

```text
1. POST /sign-up   → signUp saves the user → responds "go to /sign-in?registered=successful"
2. GET  /sign-in   → a brand-new request renders the sign-in page
```

- When request 2 renders the page, it has no idea request 1 created an account. Without the flag, both kinds of visit look identical.
- The value is just a label. The page checks `registered === "successful"`.

**Other ways to pass the message**

| Way                    | URL                                | Tradeoff                                                                                                                                                                                                                           |
| ---------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Query parameter (ours) | `/sign-in?registered=successful`   | Simplest. Visible in the URL, and the message shows again on refresh.                                                                                                                                                              |
| Flash cookie           | `/sign-in`                         | Clean URL: set a short-lived cookie, show the message once, delete the cookie. But cookies can't be set or deleted while a Server Component renders (only in a Server Function or Route Handler), so deleting it needs extra code. |
| Message, then redirect | (stays on `/sign-up` for a moment) | Show "Success!" and redirect after a few seconds. Slower, and needs client-side timer code.                                                                                                                                        |

**Is it safe?** Yes: anyone can type the URL by hand, and all they get is a message on their own screen. A URL flag is fine for a message, never for anything that grants access.

**If the URL bothers you:** after the message is shown, a small client-side `router.replace("/sign-in")` can remove the flag from the address bar.
