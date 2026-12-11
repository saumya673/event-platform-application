"use client";

import { useActionState } from "react";
import { FieldError } from "@/components/ui/field-error";
import {
  addTicketCategory,
  type TicketCategoryState,
} from "@/lib/actions/events";
import { TICKET_CATEGORY_NAMES } from "@/lib/events";

const inputClass = "w-full rounded-md border border-gray-300 px-3 py-2";
const initialState: TicketCategoryState = {};

export function TicketCategoryForm({ eventId }: { eventId: string }) {
  const [state, formAction, pending] = useActionState(
    addTicketCategory.bind(null, eventId),
    initialState,
  );

  return (
    <form
      action={formAction}
      key={state.savedAt ?? "form"}
      className="flex flex-col gap-3 sm:flex-row sm:items-start"
    >
      <div className="flex-1">
        <label htmlFor="ticket-name" className="sr-only">
          Category name
        </label>
        <select
          id="ticket-name"
          name="name"
          required
          defaultValue={state.values?.name ?? ""}
          className={inputClass}
        >
          <option value="" disabled>
            Choose a category
          </option>
          {TICKET_CATEGORY_NAMES.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <FieldError messages={state.errors?.name} />
      </div>
      <div className="sm:w-36">
        <label htmlFor="ticket-quantity" className="sr-only">
          Seats
        </label>
        <input
          id="ticket-quantity"
          name="quantity"
          type="number"
          min={1}
          placeholder="Seats"
          required
          defaultValue={state.values?.quantity}
          className={inputClass}
        />
        <FieldError messages={state.errors?.quantity} />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-black px-4 py-2 text-white hover:bg-gray-800 disabled:opacity-50"
      >
        {pending ? "Adding..." : "Add"}
      </button>
    </form>
  );
}
