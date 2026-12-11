"use client";

import { useActionState } from "react";
import { FieldError } from "@/components/ui/field-error";
import {
  updateRegistrationSettings,
  type RegistrationSettingsState,
} from "@/lib/actions/events";

const inputClass = "w-full rounded-md border border-gray-300 px-3 py-2";
const initialState: RegistrationSettingsState = {};

type Props = {
  eventId: string;
  maxRegistrations: number | null;
  registrationStartsAt: string;
  registrationEndsAt: string;
};

export function RegistrationSettingsForm({
  eventId,
  maxRegistrations,
  registrationStartsAt,
  registrationEndsAt,
}: Props) {
  const [state, formAction, pending] = useActionState(
    updateRegistrationSettings.bind(null, eventId),
    initialState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="maxRegistrations">Max registrations</label>
          <input
            id="maxRegistrations"
            name="maxRegistrations"
            type="number"
            min={1}
            placeholder="No limit"
            defaultValue={maxRegistrations ?? ""}
            className={inputClass}
          />
          <FieldError messages={state.errors?.maxRegistrations} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="registrationStartsAt">Opens</label>
          <input
            id="registrationStartsAt"
            name="registrationStartsAt"
            type="datetime-local"
            defaultValue={registrationStartsAt}
            className={inputClass}
          />
          <FieldError messages={state.errors?.registrationStartsAt} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="registrationEndsAt">Closes</label>
          <input
            id="registrationEndsAt"
            name="registrationEndsAt"
            type="datetime-local"
            defaultValue={registrationEndsAt}
            className={inputClass}
          />
          <FieldError messages={state.errors?.registrationEndsAt} />
        </div>
      </div>
      <p className="text-sm text-gray-500">
        Leave empty for no limit, open right away, and close when the event
        ends. Times are India time.
      </p>
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md border border-gray-300 px-4 py-2 hover:bg-gray-50 disabled:opacity-50"
        >
          {pending ? "Saving..." : "Save settings"}
        </button>
        {state.saved && <span className="text-sm text-green-700">Saved</span>}
      </div>
    </form>
  );
}
