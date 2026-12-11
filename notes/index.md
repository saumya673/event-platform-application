# Learning notes

Interview prep notes from building this project. Each file is a set of questions I asked while building, with:

- **Short answer:** what I'd say first in an interview (2–3 sentences)
- **Details:** the reasoning, tradeoffs and examples behind it

## Contents

1. [Containers, VMs, Docker Compose and Kubernetes](01-containers-and-infrastructure.md)
2. [Writing the docker-compose.yml](02-docker-compose.md)
3. [Redis: how it stores data, TTL and persistence](03-redis.md)
4. [Sessions: Redis vs Postgres](04-sessions-redis-vs-postgres.md)
5. [Talking to Postgres: drivers, ORMs, Drizzle, migrations and zod](05-orm-and-drizzle.md)
6. [Environment variables](06-environment-variables.md)
7. [Packages, install scripts and supply-chain attacks](07-packages-and-supply-chain.md)
8. [Imports, index.ts and the @/ alias](08-imports-and-index-files.md)
9. [SQL injection](09-sql-injection.md)
10. [Unique constraints](10-unique-constraints.md)
11. [Zod validation: how schemas work and .refine](11-zod-validation.md)
12. [Server Actions and forms: useActionState, prevState, showing errors, FieldError, the POST request and its response](12-server-actions-and-forms.md)
13. [After sign-up: log the user in, or send them to /login?](13-after-sign-up.md)
14. [Sign-in: timing attacks and leaking which emails are registered](14-sign-in-timing-and-email-leaks.md)
15. [Catching errors: `unknown`, `instanceof`, unique violations and redirect in try/catch](15-catch-errors-and-unknown.md)
16. [Sign-in validation and changing password rules](16-sign-in-validation-and-password-rules.md)
17. [Sessions: createSession, getSession, proxy.ts and logout](17-sessions-getsession-and-proxy.md)
18. [Cookie theft and cross-site request forgery (CSRF)](18-cookie-theft-and-csrf.md)
19. [Slugs: readable public URLs for events](19-slugs.md)
20. [Ticket categories, publishing and the public event page](20-tickets-publishing-and-public-page.md)
21. [Confirmation email](21-confirmation-email.md)
