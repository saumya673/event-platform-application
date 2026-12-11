"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FieldError } from "@/components/ui/field-error";
import { PhoneInput } from "@/components/ui/phone-input";
import { createEvent, type EventFormState } from "@/lib/actions/events";
import { EVENT_CATEGORIES } from "@/lib/events";

const inputClass = "w-full rounded-md border border-gray-300 px-3 py-2";
const initialState: EventFormState = {};

type FieldProps = {
  name: keyof NonNullable<EventFormState["values"]>;
  label: string;
  state: EventFormState;
  type?: string;
  placeholder?: string;
};

function Field({ name, label, state, type = "text", placeholder }: FieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        name={name}
        type={type}
        placeholder={placeholder}
        required
        defaultValue={state.values?.[name]}
        className={inputClass}
      />
      <FieldError messages={state.errors?.[name]} />
    </div>
  );
}

export function EventForm() {
  const [state, formAction, pending] = useActionState(
    createEvent,
    initialState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-lg font-medium">1. Basic details</legend>
        <Field name="name" label="Event name" state={state} />
        <div className="flex flex-col gap-1">
          <label htmlFor="description">Description</label>
          <textarea
            id="description"
            name="description"
            rows={4}
            required
            defaultValue={state.values?.description}
            className={inputClass}
          />
          <FieldError messages={state.errors?.description} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="category">Category</label>
          <select
            id="category"
            name="category"
            required
            defaultValue={state.values?.category ?? ""}
            className={inputClass}
          >
            <option value="" disabled>
              Choose a category
            </option>
            {EVENT_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
          <FieldError messages={state.errors?.category} />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-lg font-medium">2. Date and place</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field name="date" label="Date" type="date" state={state} />
          <Field
            name="startTime"
            label="Start time"
            type="time"
            state={state}
          />
          <Field name="endTime" label="End time" type="time" state={state} />
        </div>
        <div className="flex flex-col gap-1">
          <span>Mode</span>
          <div className="flex gap-6">
            {(["offline", "online"] as const).map((mode) => (
              <label key={mode} className="flex items-center gap-2 capitalize">
                <input
                  type="radio"
                  name="mode"
                  value={mode}
                  required
                  defaultChecked={(state.values?.mode ?? "offline") === mode}
                />
                {mode}
              </label>
            ))}
          </div>
          <FieldError messages={state.errors?.mode} />
        </div>
        <Field
          name="venue"
          label="Venue address or meeting link"
          state={state}
        />
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-lg font-medium">3. Organizer</legend>
        <Field name="organizerName" label="Organizer name" state={state} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="contactEmail"
            label="Contact email"
            type="email"
            state={state}
          />
          <PhoneInput
            name="contactPhone"
            label="Contact phone"
            defaultValue={state.values?.contactPhone}
            errors={state.errors?.contactPhone}
          />
        </div>
      </fieldset>

      {state.error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          {state.error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-black px-4 py-2 text-white hover:bg-gray-800 disabled:opacity-50"
        >
          {pending ? "Creating..." : "Create event"}
        </button>
        <Link
          href="/organization-dashboard"
          className="text-sm text-gray-600 underline"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
