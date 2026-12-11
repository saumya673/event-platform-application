# Sign-in validation and changing password rules

## Q: Why doesn't the sign-in schema reuse sign-up's password rules (8–128 characters)?

**Short answer:** Sign-in only asks "does this match the stored hash?", not "does this meet today's rules?". If password rules change later, users with older passwords must still be able to sign in. And a specific error like "Password must be at least 8 characters" on the sign-in form tells someone guessing passwords what the rules are. So sign-in only checks that the password isn't empty (and isn't absurdly long).

```ts
const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email"));

export const signInSchema = z.object({
  email: emailSchema, // same rule as sign-up, so emails always match
  password: z.string().min(1, "Enter your password").max(128),
});
```

- **The email rule is shared** with sign-up. If sign-up lowercases and sign-in doesn't, `Abc@gmail.com` can never log in.
- **Sign-in errors stay vague:** "Enter your password" or "Invalid email or password", never which rule failed or whether the email exists.

## Q: Why put a max length on the sign-in password?

**Short answer:** argon2 is slow on purpose, and the work grows with the input length. Without a limit, someone could send huge "passwords" again and again and make the server do a lot of hashing work (a denial-of-service attack). A password longer than sign-up allows can't be correct anyway, so rejecting it early reveals nothing.

## Q: How do password rules change in the industry?

**Short answer:** Rules change because security guidance gets updated (e.g. NIST), compliance standards change (e.g. PCI DSS for card payments), or an audit or breach shows the current rule is too weak. New rules apply only when a password is set (sign-up, change, reset), never at sign-in, so nobody gets locked out. Existing users are moved over gradually: at sign-in, when the server sees the real password, the app can ask them to update it.

**Why rules change**

- **Guidance updates.** NIST (the US standards body most password policies follow) dropped forced composition rules ("must have a symbol and a capital") and forced changes every 90 days, because people just used `Password1!`, then `Password2!`. Its latest revision recommends a longer minimum (15 characters) when the password is the only login factor.
- **Compliance.** PCI DSS 4.0 (card payments) raised the minimum length from 7 to 12 characters.
- **Audits and breaches.** A review finds the rule too weak, and it gets raised.
- **Breached-password checks.** Many apps also reject passwords found in breach lists (`123456`, `iloveyou`), whatever their length.

**How it's rolled out**

| Where                   | Old rule (8) → new rule (12)                        |
| ----------------------- | --------------------------------------------------- |
| Sign-up                 | New rule                                            |
| Change / reset password | New rule                                            |
| Sign-in                 | No rule check, only "does it match the stored hash" |

- If sign-in checked the new rule, everyone with an older password couldn't log in, even with the right password.
- **At sign-in** is the only moment the server sees the real password (the database only has the hash). After a successful login, the app can check it against the new rule and ask, or require, the user to update it.
- **Serious cases** (a password found in a breach list) get a forced reset by email.

**The same idea for hash settings:** if argon2's settings are made stronger later, old hashes still verify. After a successful `verify` at sign-in, re-hash the password with the new settings and save it. Users are upgraded one login at a time, without noticing.
