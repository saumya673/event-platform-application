# Cookie theft and cross-site request forgery (CSRF)

Two attacks on cookie-based sessions, and what stops each one in this project:

```text
cookie theft → attacker HAS your session ID     → sends it from their own browser
CSRF         → attacker DOESN'T have the ID     → tricks YOUR browser into sending a request that carries it
```

## Q: Can someone take this cookie and log in to my application?

**Short answer:** Yes. The session ID is a bearer token: whoever has it is signed in as that user until it expires or is deleted from Redis. Every cookie-based session system works this way. Our job is to make the cookie very hard to steal, and to be able to end the session on the server.

How the cookie settings stop the usual ways of stealing it:

| Setting            | What it stops                                                                            |
| ------------------ | ---------------------------------------------------------------------------------------- |
| `httpOnly: true`   | JavaScript can't read it (`document.cookie`), so an XSS bug can't send it to an attacker |
| `secure: true`     | Only sent over HTTPS, so someone on the same Wi-Fi can't read it off the network         |
| `sameSite: "lax"`  | Not sent on cross-site POSTs or fetches (see the CSRF question below)                    |
| `randomBytes(32)`  | 256 random bits, so nobody can guess a valid ID                                          |

What still lets someone take it:

- Someone using your unlocked computer, who can copy it from DevTools → Application → Cookies.
- Malware, or a malicious browser extension with cookie permission (extensions can read `httpOnly` cookies).
- You sharing it: a screenshot, a pasted log, a support ticket.

What real apps add on top:

1. **Logout deletes the Redis key,** so a stolen ID stops working everywhere (see [17](17-sessions-getsession-and-proxy.md)).
2. **"Log out all devices":** keep a set of session IDs per user and delete them all.
3. **A new session ID on sign-in** and on privilege changes, so an ID planted before sign-in ("session fixation") is useless.
4. **Binding to the device (optional):** store the user-agent or IP with the session and flag mismatches. This is noisy, because mobile IPs change often.
5. **Shorter TTL with sliding expiry:** for example 1 day, extended on each request, so a stolen ID dies quickly if the real user stops using it.

## Q: Can someone do cross-site forgery?

**Short answer:** Not with the current setup. Two layers stop it: the cookie is `SameSite=Lax`, so the browser doesn't attach it to POSTs that come from other sites, and every change goes through a Server Action, which Next.js only accepts as a POST whose `Origin` matches our host. The hole to avoid is a GET request that changes data, because Lax still sends the cookie on top-level GET navigations.

**The attack:** you're signed in to our app and visit `evil.com`. It has a hidden form that auto-submits a POST to our app. Your browser attaches your session cookie by itself, so the server thinks you sent the request.

```html
<!-- on evil.com -->
<form action="https://yourapp.com/delete-event" method="POST">
  <input type="hidden" name="id" value="123" />
</form>
<script>document.forms[0].submit()</script>
```

**Layer 1: `sameSite: "lax"`**

| Request from another site                         | Cookie sent with `Lax`? |
| ------------------------------------------------- | ----------------------- |
| Hidden form POST, `fetch`, iframe, `<img>`        | No                      |
| Top-level GET navigation (clicking a link)        | Yes                     |

The second row is why Lax still keeps you signed in when you click a link to the app from an email.

**Layer 2: Next.js's Server Action check.** From the Next.js docs (`server-actions.md`, `serverActions.md`):

- Server Actions only accept `POST`.
- Next.js compares the request's `Origin` header with `Host` (or `X-Forwarded-Host`) and rejects a mismatch. Add trusted proxy or CDN domains in `experimental.serverActions.allowedOrigins`.
- Requests with no `Origin` header skip this comparison. Modern browsers send `Origin` on cross-site POSTs, and SameSite covers that case anyway.

**Ways to open a hole later:**

1. **A GET that changes data,** like `GET /events/123/delete` or a page that deletes something when it loads. Lax sends the cookie on a link click, so one click on the attacker's link is enough. **Rule: GET never changes anything.**
2. **Your own `POST` route handlers (`route.ts`).** Next.js's Origin check only applies to Server Actions, not route handlers. SameSite still protects them, but check `Origin` yourself if you need defense in depth.
3. **Switching to `sameSite: "none"`** (for example, to embed the app on another site). Then you need real CSRF tokens.
4. **Sibling subdomains.** SameSite works on the *site* (`example.com`), not the *origin*, so `attacker.example.com` counts as same-site. This matters if users can host content on your subdomains.

**When you'd need CSRF tokens:** with `SameSite=None` cookies, old browsers that ignore SameSite, or forms handled outside Server Actions without an Origin check. A CSRF token is a random value stored in the session and put in each form. The server rejects requests where it's missing or wrong, because another site can't read it.
