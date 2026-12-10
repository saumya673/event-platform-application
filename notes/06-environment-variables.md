# Environment variables

## Q: What are environment variables, and why not hard-code the database URL?

**Short answer:** They're settings given to the app from outside the code. The code reads `process.env.DATABASE_URL`, and each environment (laptop, staging, production) supplies its own value. Hard-coding would mean editing code per environment, and it would put secrets into git.

- Local: values come from a `.env.local` file
- Production: values come from the hosting dashboard (for example Vercel's environment variables)

## Q: How does Next.js load them?

**Short answer:** Next.js automatically reads `.env*` files from the **project root** (next to `package.json`, not `src/`) into `process.env`. Variables without the `NEXT_PUBLIC_` prefix exist only on the server.

Load order (the first match wins):

1. `process.env` (real environment)
2. `.env.$(NODE_ENV).local`
3. `.env.local` (skipped when `NODE_ENV=test`)
4. `.env.$(NODE_ENV)`
5. `.env`

⚠️ **`NEXT_PUBLIC_` = sent to the browser.** That prefix makes Next.js copy the value into the client JavaScript at build time. Never use it for secrets like database URLs.

Tools that run outside Next.js (for example `drizzle-kit`) don't load `.env.local` automatically. Next.js documents `@next/env` (`loadEnvConfig`) for this.

## Q: Why one URL instead of separate host, user and password variables?

**Short answer:** It's the convention. Drivers, ORMs and hosting providers all accept or hand out one connection URL.

```
postgres://event_platform:event_platform_dev_password@localhost:5432/event_platform
└───┬───┘  └─────┬──────┘ └───────────┬───────────┘ └───┬───┘└─┬┘ └─────┬──────┘
 protocol      user            password              host   port   database

redis://localhost:6379                     ← local, no password
rediss://default:PASSWORD@host:6379        ← production; rediss = TLS (encrypted)
```

## Q: `.env.local` is git-ignored, so how does the reviewer get the variables?

**Short answer:** Commit a template, `.env.example`, that lists every variable with safe example values. The reviewer runs `cp .env.example .env.local`.

- `.env.example` is the standard name; reviewers and tools look for it.
- Committing local Docker values there is fine because they're already public in `docker-compose.yml`. Real secrets get placeholders (`STRIPE_KEY=your-key-here`).

### The `.gitignore` gotcha

`.env*` ignores **every** file starting with `.env`, including `.env.example`. Add an exception **below** it:

```
.env*
!.env.example
```

- `!` = "don't ignore this one"
- Git reads rules top to bottom and the **last matching rule wins**, so the exception must come after `.env*`.
- Check with `git check-ignore -v <file>` (it prints the rule that matched) or `git status`.
