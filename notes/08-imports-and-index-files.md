# Imports, `index.ts` and the `@/` alias

## Q: What is `index.ts`?

**Short answer:** `index.ts` is the default file of a folder. When you import a **folder** instead of a file, the module resolver looks for a file named `index` inside it. So `import { db } from "@/db"` loads `src/db/index.ts`. It makes the folder act like one module, with `index.ts` as its entry point.

```
src/
  db/
    index.ts    ← entry point: what you get when you import "@/db"
    schema.ts   ← internal file, imported by index.ts as "./schema"
```

```ts
import { db } from "@/db"; // → src/db/index.ts
import { db } from "@/db/index"; // same file, written out in full
```

- The resolver tries file names in order: `db.ts`, `db.tsx`, … and, if `db` is a folder, `db/index.ts`, `db/index.tsx`, …
- **Where it comes from:** Node.js's original module system (CommonJS, `require`). `require("./db")` loads `./db/index.js`. TypeScript and bundlers (webpack, Turbopack, Vite) copied the convention.
- **Why use it:** the folder's internals can change (split into more files, rename them) without changing any import elsewhere. Callers only know `@/db`.
- **Barrel file:** an `index.ts` whose only job is to re-export things from sibling files (`export * from "./schema"`). Convenient, but large barrels can slow builds and pull in more code than needed, so keep them small.

## Q: If I write `import { db } from "../../db"` instead of `"@/db"`, will `index.ts` still be picked up automatically?

**Short answer:** Yes. Folder → `index.ts` works with any path; the `@/` alias only changes where the path starts.

```ts
// from src/app/login/page.tsx, both load src/db/index.ts
import { db } from "@/db";
import { db } from "../../db";
```

⚠️ It works here because Next.js builds the code (`"moduleResolution": "bundler"`). Plain Node.js native ES modules don't support folder imports and need the full path (`./db/index.js`), or fail with `ERR_UNSUPPORTED_DIR_IMPORT`.

## Q: What is the `@/` alias, and why prefer it?

**Short answer:** A `tsconfig.json` shortcut (`"@/*": ["./src/*"]`) meaning "start from `src/`". The import is the same in every file (`@/db`) and doesn't break when files move. Relative paths change with depth (`../db`, `../../db`, `../../../db`) and break when a file moves.

Common practice: `@/` for anything far away, `./schema` for a file right next to it.

## Q: Why do we need `index.ts` in the `schema` folder? We already have one in `db`.

**Short answer:** They do different jobs. `src/db/index.ts` holds real code: it creates the connection and exports `db`. `src/db/schema/index.ts` is a **barrel**: it holds no code and only re-exports every table file, so the rest of the app imports all tables from one place, `@/db/schema`. It isn't strictly required; it's a convenience.

```
src/db/
  index.ts              ← real code: connection, exports `db`
  schema/
    index.ts            ← barrel: export * from "./organizations"; export * from "./users";
    organizations.ts
    users.ts
```

```ts
// with the barrel: one import, no need to know which file holds which table
import { organizations, users } from "@/db/schema";

// without it: still works, but every caller knows the file layout
import { organizations } from "@/db/schema/organizations";
import { users } from "@/db/schema/users";
```

What the barrel gives you:

- **One import path.** Split, merge or rename table files, and no import elsewhere changes.
- **One object with every table.** `import * as schema from "./schema"` collects all tables, which Drizzle needs for relational queries: `drizzle({ client, schema })`.
- **One place to forget.** A new table file must be added to the barrel, or `@/db/schema` won't export it.
