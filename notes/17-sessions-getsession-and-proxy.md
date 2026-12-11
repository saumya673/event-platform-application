# Sessions: createSession, getSession, proxy.ts and logout

How a signed-in user is remembered, checked and logged out in this project:

```text
sign in  → createSession() → Redis: session:<id> = { userId, orgId, createdAt } (7 days)
                           → cookie: session=<id> (HttpOnly, Secure, SameSite=Lax, 7 days)

request  → proxy.ts: is there a session cookie? no → redirect /sign-in   (cheap check)
         → page / action: getSession() → is <id> in Redis? no → redirect  (real check)

logout   → signOut() → deleteSession() → Redis: DEL session:<id> → delete cookie → redirect /sign-in
```

## Q: How does createSession work, and why these settings?

**Short answer:** It makes a random 256-bit session ID, stores the user's ID and org ID in Redis under `session:<id>` with a 7-day expiry, and sends the ID to the browser in a cookie that also lasts 7 days. The cookie holds only the random ID, never user data, so it means nothing without Redis.

- **`randomBytes(32)`** from `node:crypto`: 256 random bits, impossible to guess. Never use `Math.random()` for IDs that grant access: it isn't designed to be unpredictable.
- **`EX` in Redis:** Redis deletes the key after 7 days by itself, with no cleanup job.
- **`maxAge` on the cookie, matching Redis.** Without it, the cookie is deleted when the browser closes, so the 7-day session would never last 7 days.
- **Cookie flags:** `httpOnly` (JavaScript on the page can't read it, so an XSS bug can't steal it), `secure` (HTTPS only; browsers treat `localhost` as secure, except Safari), `sameSite: "lax"` (not sent on cross-site POSTs, which blocks most CSRF), `path: "/"` (sent on every page).
- **A session ID works like a password.** Anyone who has it is signed in as that user until it expires. Never paste a real one from a live site into a chat, ticket or screenshot.

## Q: Why is session.ts `import "server-only"` and not `"use server"`?

**Short answer:** `"use server"` turns every export into a Server Action that the browser can call. Then anyone could call `createSession(someoneElsesUserId, ...)` and be signed in as them. `createSession` must only run inside `signIn`, after the password check. `import "server-only"` does the opposite job: it makes the build fail if a Client Component ever imports the file.

- `"use server"`: "these functions are endpoints, callable from the browser".
- `import "server-only"`: "this code must never reach the browser at all".
- Next.js handles `server-only` itself, so nothing needs installing.

## Q: How does getSession work, and why does it use `cache`?

**Short answer:** It reads the session cookie, looks the ID up in Redis, and returns `{ userId, orgId, createdAt }` or `null`. Redis is the real check: anyone can put any value in a cookie, but only an ID that exists in Redis counts, and expired sessions are already gone. React's `cache` makes it run once per request, however many components call it.

```ts
export const getSession = cache(async (): Promise<Session | null> => {
  const sessionId = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!sessionId) return null;

  const data = await (await getRedis()).get(`session:${sessionId}`);
  if (!data) return null;

  return JSON.parse(data) as Session;
});
```

- **It returns `null` instead of redirecting,** so each page decides: the dashboard redirects, while a public page could just show a "Sign in" link.
- **Use `session.orgId`, never an ID from the URL,** to load the user's data. Then a user can only ever see their own organization.
- Next.js calls this a **Data Access Layer (DAL)**: one place that checks the session, used by every page and Server Action.

## Q: If every page checks getSession, what is proxy.ts for?

**Short answer:** Two things. It redirects visitors with no session cookie before any page code runs, and, with a matcher that covers everything except public pages, it protects new pages by default. But it's only a first filter: the real check stays in every page and Server Action, because the Next.js docs say not to rely on Proxy alone.

- **Why not rely on Proxy alone:** Server Actions are POST requests to the page they're used on. If a matcher change or a refactor moves an action to a path the proxy doesn't cover, that action silently loses its protection. A `getSession()` check inside the action can't be skipped that way.
- **Protected by default:** public paths are listed (`/`, `/sign-in`, `/sign-up`), and everything else needs a cookie. A page added later is protected even if someone forgets the check, though the check in the page is still what makes it secure.
- **The matcher excludes static files** (`_next/static`, `_next/image`, `favicon.ico`, images). Otherwise CSS and JS would be redirected to `/sign-in` too, and pages would load without styles.
- **Signed-in users on `/sign-in` are let through,** not redirected to the dashboard (a decision in this project's design).

## Q: Should proxy.ts check Redis, or only that the cookie exists?

**Short answer:** Only the cookie. The proxy runs on every matched request, including the background prefetches that every visible `<Link>` triggers, so a Redis call there adds a round trip to all of them. The page's `getSession()` already checks Redis, so a fake or expired cookie is still rejected. It just gets one step further first.

| Proxy checks               | Cost per request                     | A fake or expired cookie                         |
| -------------------------- | ------------------------------------ | ------------------------------------------------ |
| Cookie only (this project) | nothing extra                        | passes the proxy, then `getSession()` rejects it |
| Cookie + Redis             | one Redis call, on top of the page's | stopped at the proxy                             |

Tested in this project:

| Request                                | Result                                      |
| -------------------------------------- | ------------------------------------------- |
| `/organization-dashboard`, no cookie   | `307` → `/sign-in` (proxy)                  |
| `/organization-dashboard`, fake cookie | `307` → `/sign-in` (page's `getSession()`)  |
| `/made-up-page`, no cookie             | `307` → `/sign-in` (protected by default)   |
| `/made-up-page`, fake cookie           | `404` (proxy only checks the cookie exists) |
| CSS file / `favicon.ico`, no cookie    | `200` (excluded by the matcher)             |

- **The cookie name lives in `src/lib/auth/constants.ts`.** The proxy imports only that, not `session.ts`, so it doesn't load the Redis client or `server-only` code it never uses.

## Q: How does logout work? Isn't deleting the cookie enough?

**Short answer:** Logout deletes the session from Redis first, then deletes the cookie, then redirects to `/sign-in`. Deleting only the cookie is a "fake" logout: the browser forgets the ID, but the session is still valid in Redis for up to 7 days, so anyone who copied the ID (from a shared computer, a stolen laptop, a leaked log) can still use it. Deleting the Redis key is what actually ends the session, on every device that has the ID.

```ts
// src/lib/auth/session.ts
export async function deleteSession() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE)?.value;

  if (sessionId) {
    await (await getRedis()).del(`session:${sessionId}`); // 1. end the session
  }
  cookieStore.delete(SESSION_COOKIE); // 2. browser stops sending it
}

// src/lib/actions/auth.ts ("use server")
export async function signOut() {
  await deleteSession();
  redirect("/sign-in");
}
```

- **This is a big advantage of server-side sessions.** With a self-contained token (like a JWT) stored only in the cookie, the server has nothing to delete: the token stays valid until it expires, unless you add a blocklist. With Redis, logout is one `DEL`.
- **`signOut` can be a Server Action** (callable from the browser) because the only thing it can do is end the caller's own session. `createSession` can't, because it would let anyone sign in as anyone.
- **After logout,** the Back button or opening the dashboard directly redirects to `/sign-in`: the proxy sees no cookie, and even an old copy of the cookie fails `getSession()`.

## Q: Why is logout a form with a Server Action, not a link?

**Short answer:** A link (`<Link href="/logout">`) sends a GET request, and any other website can make your browser send a GET request, for example with `<img src="https://yourapp.com/logout">`. Visiting that site would log you out of our app. A form that calls a Server Action sends a POST, which other sites can't trigger as easily, and Next.js also checks that Server Action requests come from our own site.

```tsx
<form action={signOut}>
  <button type="submit">Logout</button>
</form>
```

- **The rule:** GET requests must never change anything (log out, delete, buy). Use POST for actions.
- Logging someone out against their will is a mild attack (it's called "logout CSRF"), but the same mistake with a "delete account" link would be serious, so it's a habit worth keeping everywhere.
- **No `"use client"` needed.** The dashboard is a Server Component, and a form can call a Server Action directly.
