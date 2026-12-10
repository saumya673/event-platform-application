# SQL injection

## Q: How were attackers able to type `' OR '1'='1` into a login form and get in?

**Short answer:** That's SQL injection. The app built its SQL query by gluing the user's input into a string. The attacker typed text containing a quote (`'`), which ended the value early, and the rest of the input became part of the SQL itself. The fix is **parameterized queries**: the SQL and the values are sent to the database separately, so input is always treated as data, never as SQL.

### The vulnerable code

```js
const query =
  "SELECT * FROM users WHERE email = '" +
  email +
  "' AND password = '" +
  password +
  "'";
```

A normal user types `ravi@mail.com` and `secret123`:

```sql
SELECT * FROM users WHERE email = 'ravi@mail.com' AND password = 'secret123'
```

The attacker types anything as the email, and this as the password:

```
' OR '1'='1
```

The app glues it in:

```sql
SELECT * FROM users WHERE email = 'x' AND password = '' OR '1'='1'
```

- The attacker's first `'` **closes** the password value early, so `password = ''`.
- `OR '1'='1'` is now part of the SQL, not part of a password.
- `'1'='1'` is always true, so the whole `WHERE` is true for **every row**.
- The database returns all users, and the app logs the attacker in as the first one, often the admin.

### The fix: parameters

```js
// SQL and values travel separately; $1 is a placeholder
await client.query("SELECT * FROM users WHERE email = $1", [email]);
```

The database reads the SQL first and only then fills `$1` with the value. Whatever the attacker types, quotes included, is compared as plain text. `' OR '1'='1` is just a strange email that matches nobody.

### In this project

- Drizzle sends values as parameters automatically: `db.select().from(users).where(eq(users.email, email))`.
- The `sql` tag and the `postgres` driver's tagged templates do the same.
- The only danger is building a SQL **string yourself** and running it (see "SQL injection: the rule" in [05-orm-and-drizzle.md](05-orm-and-drizzle.md)).
- Login doesn't compare the password in SQL at all. It finds the user by email, then checks the password with `argon2.verify` in code, so there's no password in the query to attack.
