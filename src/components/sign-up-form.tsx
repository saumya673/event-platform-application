"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUp, type SignUpState } from "@/lib/actions/auth";

const inputClass = "rounded-md border border-gray-300 px-3 py-2";
const initialState: SignUpState = {};

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages) return null;
  return <p className="text-sm text-red-600">{messages[0]}</p>;
}

export function SignUpForm() {
  const [state, formAction, pending] = useActionState(signUp, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="orgName">Organization name</label>
        <input
          id="orgName"
          name="orgName"
          type="text"
          autoComplete="organization"
          required
          defaultValue={state.values?.orgName}
          className={inputClass}
        />
        <FieldError messages={state.errors?.orgName} />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="description">Description</label>
        <textarea
          id="description"
          name="description"
          required
          defaultValue={state.values?.description}
          className={inputClass}
        />
        <FieldError messages={state.errors?.description} />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.values?.email}
          className={inputClass}
        />
        <FieldError messages={state.errors?.email} />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="phone">Phone</label>
        <input
          id="phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          required
          defaultValue={state.values?.phone}
          className={inputClass}
        />
        <FieldError messages={state.errors?.phone} />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          className={inputClass}
        />
        <FieldError messages={state.errors?.password} />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="confirmPassword">Re-enter password</label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          className={inputClass}
        />
        <FieldError messages={state.errors?.confirmPassword} />
      </div>

      <button
        type="submit"
        disabled={pending}
        className="mt-2 rounded-md bg-black px-4 py-2 text-white hover:bg-gray-800 disabled:opacity-50"
      >
        {pending ? "Signing up..." : "Sign up"}
      </button>

      <p className="text-sm text-gray-600">
        Already registered?{" "}
        <Link href="/sign-in" className="underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
