# Confirmation email

## Q: How is the confirmation email sent, and why from the server?

**Short answer:** After a registration is saved, the `registerForEvent` Server Action sends the email through Gmail SMTP with Nodemailer, inside `after()`, so the visitor is redirected to the confirmation page straight away and Gmail's delay happens after the response. The email contains the registration ID, ticket, date, venue and a "View your registration" link back to the confirmation page.

- **Why the server, not the browser (e.g. EmailJS in the browser):** the email must go out only after the registration is really saved. If the browser sent it, anyone could trigger our email template with any text using the public key in the page source, and refreshing the confirmation page could send it again.
- **`after()` from `next/server`:** runs the callback after the response is sent. The visitor doesn't wait 1–2 seconds for Gmail.
- **A failed email never fails the registration.** It's already saved, and the visitor already has their confirmation page, so the error is only logged (`console.error`). The opposite (rolling back a registration because Gmail was slow) would lose real sign-ups.
- **No SMTP settings → skipped with a warning,** so the app still runs for anyone who clones it without email credentials.

## Q: Why a Gmail app password, and where does it go?

**Short answer:** Gmail doesn't let apps sign in with your normal password. An app password is a separate 16-character password for one app, which you can revoke without changing your real one. It goes in `.env.local` (`SMTP_USER`, `SMTP_PASSWORD`), which is ignored by git, and `.env.example` only lists the names, empty.

- Created at Google Account → Security → 2-Step Verification → App passwords (2-step verification must be on).
- Limit: around 500 emails a day on a normal Gmail account, which is fine for a demo. A real product would use a sending service (Resend, SendGrid) with its own domain.

## Q: Whose email address sends the confirmation when there are many organizers?

**Short answer:** The platform's, always. One sender account (set once by the platform owner in `.env.local`) sends every event's emails; organizers set up nothing. To show which event it's about, the sender name is `"<Event name> via Event Platform"`, and **Reply-To** is the organizer's contact email, so when a participant clicks Reply, the message goes straight to the organizer.

- **Why not send from the organizer's address?** We can't sign in to their mailbox, and putting their address in `From` without being allowed to would be spoofing: Gmail and other providers check this (SPF/DKIM/DMARC) and would send the email to spam or reject it.
- **Reply-To is allowed to be any address,** because it doesn't claim who sent the email, only where replies go. This is the usual pattern (Eventbrite, Luma, etc. do the same).
- **`from` is passed as `{ name, address }`, not a string:** the event name is user input, and nodemailer then quotes it safely even if it contains `"` or `<>`.

## Q: Why does the link in the email use APP_URL and not the request's address?

**Short answer:** The email needs a full link (`https://…/event/…/registered/…`). Taking the site address from the request's `Origin` or `Host` header would be unsafe, because anyone can fake those headers with a tool like curl. An attacker could register a victim's email address with a fake `Origin`, and our genuine email would then contain a link to the attacker's site: a phishing email sent by us. `APP_URL` is set by us in the environment, so it can't be changed by a request.

## Q: Why escape the name before putting it in the email HTML?

**Short answer:** The participant's name and the event name are user input. Put into HTML as-is, a "name" like `<a href="https://evil.example">Click here</a>` would become a real link inside our email. `escapeHtml` turns `<`, `>`, `&` and quotes into `&lt;`, `&gt;`, `&amp;` and so on, so the text is shown as text.

- React escapes automatically in pages, which is why the pages don't need this. An email HTML string built by hand doesn't get that protection.
- The plain-text version of the email (`text`) needs no escaping, because it's never interpreted as HTML.

## Q: How does a visitor find their registration again later?

**Short answer:** From the confirmation email: it has their registration ID and a link to the confirmation page. Visitors have no accounts, so there's no "my registrations" page. The public page says "Already registered? Check your email inbox", and registering twice with the same email shows "This email is already registered for this event. Check your inbox for the confirmation email."
