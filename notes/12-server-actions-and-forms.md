# Server Actions and forms

## How the sign-up form got here

### Before: the action only logged to the terminal

The first version was a plain Server Component page with `<form action={signUp}>`. The action validated with Zod and printed the result:

```ts
export async function signUp(formData: FormData) {
  const result = signUpSchema.safeParse(Object.fromEntries(formData));

  if (!result.success) {
    console.log("Invalid:", z.flattenError(result.error).fieldErrors);
    return;
  }

  console.log("Valid sign-up for:", result.data.email);
}
```

This proved the form reached the server and Zod worked, but the errors only appeared in the terminal running `pnpm dev`. The user saw nothing.

### Why the form had to change

1. **The server's response went nowhere.** To show it, the form needs **state**: a value that changes and makes the page re-render. State only exists in the browser, so the form must become a **Client Component** (`"use client"`). React's hook for this is `useActionState`, which is also what the Next.js forms guide uses.
2. **React clears the form after a submit.** The user would see "Enter a valid phone number" next to an empty form and have to type everything again. The fix: the action sends back what the user typed (except passwords), and the inputs start with those values (`defaultValue`).

### After: the action returns state, and the form shows it

- The action returns `{ errors, values }` instead of logging, and takes a new first parameter, `prevState`.
- The form moved into its own Client Component that uses `useActionState`.
- The page stayed a Server Component and just renders the form.

The sign-up form is now built from three files:

- `src/app/sign-up/page.tsx`: the page (Server Component)
- `src/components/sign-up-form.tsx`: the form (Client Component, `useActionState`)
- `src/lib/actions/auth.ts`: the `signUp` Server Action

## Q: What is a Server Action?

**Short answer:** An async function marked with `"use server"` that runs only on the server, but can be called from the browser, for example as a form's `action`. The browser never gets its code, only a reference (an ID). On submit, the browser sends a POST request with that ID and the form data, and Next.js runs the function on the server.

```ts
"use server"; // every exported function in this file is a Server Action

export async function signUp(prevState: SignUpState, formData: FormData) {
  // runs on the server: can use the database, secrets, argon2...
}
```

- `"use server"` at the top of a file marks every exported function in it. A file with `"use server"` can only export async functions (and types, which disappear at build time).
- `<form action={fn}>`: on submit, React collects the inputs into a `FormData` (keyed by each input's `name`) and calls `fn` with it.
- `console.log` in a Server Action prints in the terminal running `pnpm dev`, not in the browser console.

## Q: How is it automatically a POST call? I never wrote fetch

**Short answer:** React and Next.js send the request for you. On submit, React stops the normal form submit, puts the inputs in a `FormData`, and sends a POST to the current page's URL. A `Next-Action` header holds the action's ID. Next.js reads the header, finds the function with that ID, runs it, and sends back its return value.

```text
Browser                                         Server (Next.js)
-------                                         ----------------
1. React collects the inputs into FormData
2. Sends:  POST /sign-up
           Header:  Next-Action: 7f3a9c...   ──►  3. "Someone wants action 7f3a9c..."
           Body:    orgName=..., email=...           Looks it up: that's signUp in auth.ts
                                                     Runs signUp(prevState, formData)
                                                     signUp returns {}
5. React reads the reply,               ◄──      4. Sends back the result
   sets state = {}, re-renders the form
```

- During the build, Next.js gives every Server Action an ID. The browser only has the ID, never the function's code.
- The POST goes to the page you're on (`/sign-up`). The `Next-Action` header is what tells Next.js "this is an action call, not a normal page request" and which function to run.
- Server Actions always use POST, because they change things on the server.
- You can see it in DevTools → Network → the `sign-up` request. **Headers** shows `Next-Action`, **Payload** shows the form fields, and **Response** shows what came back.
- In one line: the POST is the function call, and the response is the return value. A Server Action is a function call that travels over HTTP.

## Q: Where is the response in the Network tab coming from?

**Short answer:** It's your action's return value, wrapped by Next.js in React's own format, called the RSC (React Server Components) payload. That format isn't plain JSON: each line is a numbered row, and rows can point to other rows with `$`.

What came back after a successful sign-up (`signUp` ended with `return {};`):

```text
0:{"a":"$@1","q":"","i":true,"b":"development"}
1:D"$2"
1:{}
```

| Row       | Meaning                                                                                                                             |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `0:{...}` | The main reply. `"a":"$@1"` means "the action's result is in row 1". `b` is the build ID. `q` and `i` are internal routing details. |
| `1:D"$2"` | `D` = debug info. Only sent in development; ignore it.                                                                              |
| `1:{}`    | Row 1, the actual result: the `{}` that `signUp` returned.                                                                          |

- The field names come from Next.js's own `ActionFlightResponse` type (`node_modules/next/dist/shared/lib/app-router-types.d.ts`): `a` = action result, `b` = build ID.
- If you submit an invalid email, the last row becomes `1:{"errors":{"email":["Enter a valid email"]},"values":{...}}`. React makes that the new `state` from `useActionState`, and `FieldError` shows the message.

## Q: Should this kind of response be shown in the Network tab?

**Short answer:** Yes, that's normal. Everything the server sends to the browser is visible in the Network tab, on every website. So the rule is: anything a Server Action returns, assume the user can read it. Never return passwords, password hashes, or whole database rows.

- The sign-up action returns `{ errors, values }` on errors (`values` leaves out the passwords) and `{}` on success. Nothing secret is sent back.
- The `D` debug rows only appear in development. In production the response is smaller, but your return value is still there.

## Q: Is a Server Action secure because it's only used on my page?

**Short answer:** No. A Server Action is a public POST endpoint: anyone who can send the same request can call it, without the UI. Treat it like an API route: validate all input (Zod), and in actions that need a logged-in user, check the session inside the action itself.

- Next.js protects against some attacks for you: it checks that the request's `Origin` matches the host (CSRF), limits the body to 1 MB, and encrypts action IDs.
- Those don't replace your own checks. Hiding a form on a page is not a security check.
- Shape what you return: the return value is sent to the browser. Never return passwords or whole database rows.

## Q: How do you show validation errors from a Server Action in the form?

**Short answer:** Make the form a Client Component and use React's `useActionState`. The action returns a state object (for example, `{ errors, values }`), React stores it, and the form re-renders with the errors under each field.

```tsx
"use client";

const [state, formAction, pending] = useActionState(signUp, initialState);

<form action={formAction}>
  <input name="email" defaultValue={state.values?.email} />
  <FieldError messages={state.errors?.email} />
  <button disabled={pending}>{pending ? "Signing up..." : "Sign up"}</button>
</form>;
```

`useActionState` returns three things:

| Value        | What it is                                                                                      |
| ------------ | ----------------------------------------------------------------------------------------------- |
| `state`      | What the action returned last time (`initialState` before the first submit)                     |
| `formAction` | A wrapped version of the action to give to `action=`; it calls the action and stores the result |
| `pending`    | `true` while the request is in progress                                                         |

- With `useActionState`, the action gets a new **first** parameter: `prevState` (what it returned last time). It must be there even if unused, and `formData` moves to second. See the next question.
- Errors come from `z.flattenError(result.error).fieldErrors`: `{ password: ["Password must be at least 8 characters"], ... }`.

## Q: What is prevState? We don't use it, so why is it there?

**Short answer:** `useActionState` calls the action as `action(previousState, formData)`, where `previousState` is what the action returned last time. JavaScript passes arguments by position, so the first parameter must exist even if unused. Without it, `formData` would receive the previous state and `formData.get()` would crash. We name it `_prevState`: the underscore says "unused on purpose".

```ts
// React calls it like this on every submit:
signUp(previousState, formData);

// ❌ Without the first parameter, "formData" gets the previous state
export async function signUp(formData: FormData) { ... }

// ✅
export async function signUp(_prevState: SignUpState, formData: FormData) { ... }
```

- First submit: `prevState` is `initialState` (`{}`).
- After a failed submit: it's the last return value, e.g. `{ errors: {...}, values: {...} }`.
- Sign-up doesn't need it, because each submit is checked fresh from the form fields.

**When it is useful:** when the next result depends on the last one.

- **Multi-step forms:** step 2 needs what step 1 returned.
- **Counting attempts:** `return { attempts: (prevState.attempts ?? 0) + 1 }`, e.g. to show a CAPTCHA after 3 failed tries.
- **Growing lists:** "add item" returns the previous items plus the new one.

**The underscore:** `_name` is a common convention for parameters that must exist but aren't used. Many lint rules (like `@typescript-eslint/no-unused-vars` with `argsIgnorePattern: "^_"`) skip them.

## Q: Explain the FieldError component in simple terms, with sample responses

**Short answer:** Zod gives each field that failed an array of error messages. `FieldError` takes the array for one field and shows the first message in red. If the field has no errors, it shows nothing.

```tsx
function FieldError({ messages }: { messages?: string[] }) {
  if (!messages) return null;
  return <p className="text-sm text-red-600">{messages[0]}</p>;
}
```

Sample: the user submits `{ orgName: "", email: "not-an-email", password: "123" }`. `z.flattenError(result.error).fieldErrors` returns:

```ts
{
  orgName: ["Organization name is required"],
  email: ["Enter a valid email"],
  password: ["Password must be at least 8 characters"],
}
```

| `messages` passed in                                         | What renders                                        |
| ------------------------------------------------------------ | --------------------------------------------------- |
| `undefined` (the field is valid, or nothing submitted)       | nothing (`null`)                                    |
| `["Enter a valid email"]`                                    | `<p>Enter a valid email</p>`                        |
| `["Must be at least 8 characters", "Must contain a number"]` | `<p>Must be at least 8 characters</p>` (first only) |

- A field can break more than one rule, so it gets an array of messages. (The current password schema only has `.min(8)` and `.max(128)`, so in practice it gets one message. The last row assumes a "must contain a number" rule is added.)
- **Valid fields are left out completely**, not set to `[]`. So `state.errors?.email` is `undefined` and nothing renders.
- The `?.` in `state.errors?.email` handles the first render, when there are no errors yet.
- **Edge case:** `if (!messages)` doesn't catch `[]`, because an empty array counts as true. You'd get an empty `<p>`. Zod never sends empty arrays, but `if (!messages?.length)` is safer.

## Q: Show only the first error, or every error? Give me an example

**Short answer:** Showing only the first error keeps the form uncluttered: the user fixes one problem, submits again, and sees the next. To show every error, `map` over the array. Show every error for fields with several rules, like passwords, so the user doesn't have to keep retrying. For simple fields, the first error is enough.

```tsx
function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;

  return (
    <div>
      {messages.map((m) => (
        <p key={m} className="text-sm text-red-600">
          {m}
        </p>
      ))}
    </div>
  );
}
```

Example (hypothetical: this project's schema only has `.min(8)` and `.max(128)`): the password rule is `.min(8)`, then `.regex(/[0-9]/)`, then `.regex(/[A-Z]/)`, and the user types `"abc"`, which breaks all three.

```text
Show every error:                          Show only the first error:
Password: [ abc ]                          Password: [ abc ]
Password must be at least 8 characters     Password must be at least 8 characters
Password must contain a number
Password must contain an uppercase letter  (types "abcdefgh", submits again)
                                           Password must contain a number
```

- `map` turns each string into a `<p>`. The `<div>` groups them; React can also render a bare array.
- `key={m}`: React needs a unique key on each list item to track which item is which. The message text is unique within one field, so it works as the key.

## Q: Why did the form clear itself after submitting?

**Short answer:** React 19 resets a form after its action runs. So the action sends back what the user typed (`values`), and the inputs use `defaultValue={state.values?.email}` to start with it. Passwords are never sent back; the user types them again.

- `defaultValue` sets the starting text, and the user can still type freely (an uncontrolled input).
- `value` would lock the input to React state and need an `onChange` handler (a controlled input): more code for no benefit here.

## Q: Why split the page (Server Component) and the form (Client Component)?

**Short answer:** Only components that need browser features (state, hooks like `useActionState`, event handlers) have to be Client Components. Keeping `"use client"` as low in the tree as possible means less JavaScript is sent to the browser, and the rest can still run on the server.

- Components are Server Components by default in the App Router.
- `"use client"` at the top of a file makes that component, and everything it imports, part of the browser bundle.
- The page (layout, heading) stays a Server Component and renders `<SignUpForm />` inside it.

## Q: Why disable the submit button while pending?

**Short answer:** To stop double submits. A double-click would send two requests, and could create two accounts. Changing the button text also tells the user something is happening.

## Q: Is it OK to `console.log` the validated data?

**Short answer:** Not if it contains a password. Server logs often end up in log services that many people can read. Log an identifier (the email), never secrets.

- **Don't log the password hash either.** A hash isn't the password, but anyone who gets it can run guesses against it offline. It belongs in the database, not in logs.
- Next.js's own log of the action call (next question) doesn't show the password, but only because `FormData` prints as `{}`. It doesn't hide arguments on purpose.

## Q: What is `signUp({}, {})` in the terminal? Why is the second argument an empty object?

**Short answer:** In development, Next.js logs every Server Action call with its name, arguments, duration and file. The first argument is `prevState`, and the second is the `FormData`. To print arguments, Next.js turns them into JSON text. `FormData` keeps its values hidden inside and only gives them out through methods like `.get()`, so `JSON.stringify` finds nothing and prints `{}`. The data is still there.

```text
POST /sign-up 200 in 53ms (next.js: 4ms, application-code: 49ms)
  └─ ƒ signUp({}, {}) in 27ms src/lib/actions/auth.ts
```

Try it in the browser console:

```js
const fd = new FormData();
fd.append("email", "abc@gmail.com");

JSON.stringify(fd); // "{}"  ← nothing to print
fd.get("email"); // "abc@gmail.com"  ← but the data is there
Object.fromEntries(fd); // { email: "abc@gmail.com" }
```

- That's why `signUp` calls `Object.fromEntries(formData)` before Zod: it turns the `FormData` into a plain object.
- On the first submit, `prevState` is `initialState`, which is `{}`. After a failed submit, it's the previous errors:

```text
└─ ƒ signUp({"errors":{"confirmPassword":"[Array]","password":"[Array]"},"values":{"description":"hello","email":"abc@gmail.com","orgName":"hello world","...":"1 item not stringified"}}, {})
```

| In the log                       | Why                                                                                               |
| -------------------------------- | ------------------------------------------------------------------------------------------------- |
| `"password":"[Array]"`           | Next.js only prints objects 2 levels deep. The error arrays are on the 3rd level.                 |
| `"...":"1 item not stringified"` | It prints at most 3 keys per object. `values` has 4 (`orgName`, `description`, `email`, `phone`). |

- Both limits are in `node_modules/next/dist/server/dev/server-action-logger.js` (`maximumDepth: 2`, `maximumBreadth: 3`).
- An action called with plain arguments, like `deleteEvent("abc")`, would log `deleteEvent("abc")`. So a secret passed as a plain argument would show up in the dev terminal.
- Turn the log off with `logging: { serverFunctions: false }` in `next.config`.
- Each submit is a separate POST, so submitting twice gives two log lines.
