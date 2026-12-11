// All dates are entered and shown in India time (see README: India-only scope)
const INDIA_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function toTimestamp(date: string, time: string): Date {
  return new Date(`${date}T${time}:00+05:30`);
}

// "2026-12-20T10:30" (from <input type="datetime-local">) → Date
export function fromDateTimeInput(value: string): Date {
  return new Date(`${value}:00+05:30`);
}

// Date → "2026-12-20T10:30", to prefill <input type="datetime-local">
export function toDateTimeInput(date: Date | null): string {
  if (!date) return "";
  return new Date(date.getTime() + INDIA_OFFSET_MS).toISOString().slice(0, 16);
}

export const dateTimeFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 60)
    .replace(/^-+|-+$/g, "");
}

export const EVENT_CATEGORIES = [
  "Tech",
  "Workshop",
  "Conference",
  "Hackathon",
  "Cultural",
  "Music",
  "Sports",
  "Business",
  "Education",
  "Other",
] as const;

export const TICKET_CATEGORY_NAMES = [
  "General",
  "Student Pass",
  "VIP",
  "Early Bird",
  "Group Pass",
] as const;

export type EventStatus = "draft" | "published" | "closed" | "cancelled";

export type TicketCategoryWithSeats = {
  id: string;
  name: string;
  quantity: number;
  registered: number;
  remaining: number;
};

type RegistrationStateInput = {
  status: EventStatus;
  endsAt: Date;
  maxRegistrations: number | null;
  registrationStartsAt: Date | null;
  registrationEndsAt: Date | null;
};

export type RegistrationState = { open: boolean; message: string };

// One rule for "can people register right now?", used by the public page
// and again by the registration action, so it can't be bypassed
export function getRegistrationState(
  event: RegistrationStateInput,
  categories: TicketCategoryWithSeats[],
  now = new Date(),
): RegistrationState {
  if (event.status === "cancelled") {
    return { open: false, message: "This event is cancelled" };
  }
  if (event.status !== "published") {
    return { open: false, message: "Registrations are closed" };
  }
  if (event.registrationStartsAt && now < event.registrationStartsAt) {
    return {
      open: false,
      message: `Registrations open on ${dateTimeFormat.format(event.registrationStartsAt)}`,
    };
  }
  if (now > (event.registrationEndsAt ?? event.endsAt)) {
    return { open: false, message: "Registrations are closed" };
  }

  const totalRegistered = categories.reduce((sum, c) => sum + c.registered, 0);
  const eventFull =
    event.maxRegistrations !== null &&
    totalRegistered >= event.maxRegistrations;
  const allCategoriesFull = categories.every((c) => c.remaining <= 0);

  if (eventFull || allCategoriesFull) {
    return { open: false, message: "Sold out" };
  }

  return { open: true, message: "Registrations are open" };
}
