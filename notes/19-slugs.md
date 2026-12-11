# Slugs: readable public URLs for events

## Q: What is a slug, and how does slugify work?

**Short answer:** A slug is the readable part of a URL that identifies a page, like `techfest-2027` in `/event/techfest-2027`. `slugify` turns an event name into one: it removes accents, lowercases, replaces everything that isn't a letter or digit with `-`, cuts it to 60 characters, and trims `-` from both ends. The slug column is unique, so if a slug is taken, we add a short random suffix.

```ts
// src/lib/events.ts
export function slugify(text: string): string {
  return text
    .normalize("NFKD") // 1
    .replace(/[̀-ͯ]/g, "") // 2
    .toLowerCase() // 3
    .replace(/[^a-z0-9]+/g, "-") // 4
    .slice(0, 60) // 5
    .replace(/^-+|-+$/g, ""); // 6
}
```

Step by step, for `"  Résumé Workshop 2027! "`:

| Step                             | What it does                                                                                          | Result                     |
| -------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------- |
| 1. `normalize("NFKD")`           | Splits accented letters into the base letter + a separate accent mark: `é` → `e` + `◌́`                | ` Re◌́sume◌́ Workshop 2027!` |
| 2. Remove `̀–ͯ`                    | Deletes those accent marks (the Unicode range for combining accents)                                  | ` Resume Workshop 2027!`   |
| 3. `toLowerCase()`               | Lowercase                                                                                             | ` resume workshop 2027!`   |
| 4. `[^a-z0-9]+` → `-`            | Every run of anything that isn't a–z or 0–9 (spaces, `!`, `,`) becomes **one** `-`, thanks to the `+` | `-resume-workshop-2027-`   |
| 5. `slice(0, 60)`                | Keeps URLs short                                                                                      | `-resume-workshop-2027-`   |
| 6. Trim `-` at the start and end | `^-+` = hyphens at the start, `-+$` = at the end                                                      | `resume-workshop-2027`     |

**Order matters (two bugs found by testing):**

- **Accents must be removed before step 4.** Without step 2, the accent mark isn't a–z, so step 4 turned it into a hyphen: `Résumé` became `re-sume`.
- **Cut before trimming.** If you trim first and cut to 60 after, the cut can land right after a hyphen and leave one at the end (`aaa…a-`).

**Names with no Latin letters** (e.g. `दिवाली मेला`) become an empty string. The action falls back to `"event"`, and then the random suffix makes it unique: `event-a1b2c3`.

## Q: What happens when two events have the same name?

**Short answer:** The `slug` column has a unique constraint, so the second insert fails with Postgres error `23505`. The action catches it and tries again with a random 6-character suffix: `techfest-2027-a1b2c3`. It's the same "insert and handle the conflict" pattern as duplicate emails on sign-up, instead of checking first, which would have a race condition.

```ts
try {
  await insertEvent(session.orgId, result.data, baseSlug);
} catch (error) {
  if (!isUniqueViolation(error)) throw error;
  const slug = `${baseSlug}-${randomBytes(3).toString("hex")}`;
  await insertEvent(session.orgId, result.data, slug);
}
```

- Slugs are unique **across all organizations**, because the public URL `/event/<slug>` has no organization in it.
- `randomBytes(3)` gives 3 random bytes = 6 hex characters, about 16 million combinations, so a second collision is very unlikely. If it ever happened, the second insert would throw and the user would see an error, not a duplicate.

## Q: Why not use the event's UUID in the public URL?

**Short answer:** UUIDs work, but `/event/3f2b8c1e-…` is unreadable and impossible to share by voice or on a poster. The assignment asks for a "unique, readable public URL", e.g. `yourapp.com/event/techfest-2027`. The UUID stays the primary key for everything internal (foreign keys, dashboard links), and the slug is only for the public page.
