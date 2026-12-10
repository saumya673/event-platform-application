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
- `src/app/sign-up/sign-up-form.tsx`: the form (Client Component, `useActionState`)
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

- With `useActionState`, the action gets a new **first** parameter: `prevState` (what it returned last time). It must be there even if unused, and `formData` moves to second.
- Errors come from `z.flattenError(result.error).fieldErrors`: `{ password: ["Password must be at least 8 characters"], ... }`.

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

**Short answer:** Not if it contains a password. Server logs often end up in log services that many people can read. Log an identifier (the email), never secrets. Next.js itself logs a Server Action call as `signUp({})`, without the arguments, for the same reason.
