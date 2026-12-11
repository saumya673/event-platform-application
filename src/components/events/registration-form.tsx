"use client";

import { useActionState } from "react";
import { FieldError } from "@/components/ui/field-error";
import { PhoneInput } from "@/components/ui/phone-input";
import {
  registerForEvent,
  type RegistrationFormState,
} from "@/lib/actions/registrations";

const inputClass = "w-full rounded-md border border-gray-300 px-3 py-2";
const initialState: RegistrationFormState = {};

type Props = {
  slug: string;
  tickets: { id: string; name: string; remaining: number }[];
};

export function RegistrationForm({ slug, tickets }: Props) {
  const [state, formAction, pending] = useActionState(
    registerForEvent.bind(null, slug),
    initialState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          {state.error}
        </p>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1">Ticket</legend>
        {tickets.map((ticket) => (
          <label
            key={ticket.id}
            className="flex items-center justify-between gap-3 rounded-md border border-gray-300 px-3 py-2 has-[:checked]:border-black has-[:disabled]:opacity-50"
          >
            <span className="flex items-center gap-2">
              <input
                type="radio"
                name="ticketCategoryId"
                value={ticket.id}
                required
                disabled={ticket.remaining <= 0}
                defaultChecked={state.values?.ticketCategoryId === ticket.id}
              />
              {ticket.name}
            </span>
            <span className="text-sm text-gray-500">
              {ticket.remaining > 0 ? `${ticket.remaining} left` : "Sold out"}
            </span>
          </label>
        ))}
        <FieldError messages={state.errors?.ticketCategoryId} />
      </fieldset>

      <div className="flex flex-col gap-1">
        <label htmlFor="fullName">Full name</label>
        <input
          id="fullName"
          name="fullName"
          autoComplete="name"
          required
          defaultValue={state.values?.fullName}
          className={inputClass}
        />
        <FieldError messages={state.errors?.fullName} />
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

      <PhoneInput
        name="phone"
        label="Phone"
        defaultValue={state.values?.phone}
        errors={state.errors?.phone}
      />

      <button
        type="submit"
        disabled={pending}
        className="mt-2 rounded-md bg-black px-4 py-2 text-white hover:bg-gray-800 disabled:opacity-50"
      >
        {pending ? "Registering..." : "Register"}
      </button>
    </form>
  );
}
