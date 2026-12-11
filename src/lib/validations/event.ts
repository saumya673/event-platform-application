import { z } from "zod";
import { EVENT_CATEGORIES, TICKET_CATEGORY_NAMES } from "@/lib/events";
import { emailSchema, phoneSchema } from "@/lib/validations/common";

const requiredText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} is too long`);

export const eventSchema = z
  .object({
    name: requiredText("Event name", 120),
    description: requiredText("Description", 5000),
    category: z.enum(EVENT_CATEGORIES, "Choose a category"),
    date: z.iso.date("Pick a date"),
    startTime: z.iso.time({ message: "Pick a start time", precision: -1 }),
    endTime: z.iso.time({ message: "Pick an end time", precision: -1 }),
    mode: z.enum(["online", "offline"], "Choose online or offline"),
    venue: requiredText("Venue or meeting link", 300),
    organizerName: requiredText("Organizer name", 120),
    contactEmail: emailSchema,
    contactPhone: phoneSchema,
  })
  .refine((data) => data.endTime > data.startTime, {
    message: "End time must be after the start time",
    path: ["endTime"],
  });

export type EventInput = z.infer<typeof eventSchema>;

export const ticketCategorySchema = z.object({
  name: z.enum(TICKET_CATEGORY_NAMES, "Choose a ticket category"),
  quantity: z.coerce
    .number("Enter a number of seats")
    .int("Seats must be a whole number")
    .min(1, "At least 1 seat")
    .max(100000, "At most 100,000 seats"),
});

const optionalDateTime = z.union([
  z.literal(""),
  z.iso.datetime({ local: true, message: "Pick a date and time" }),
]);

export const registrationSettingsSchema = z
  .object({
    maxRegistrations: z.union([
      z.literal(""),
      z.coerce
        .number("Enter a number")
        .int("Must be a whole number")
        .min(1, "At least 1"),
    ]),
    registrationStartsAt: optionalDateTime,
    registrationEndsAt: optionalDateTime,
  })
  .refine(
    (data) =>
      !data.registrationStartsAt ||
      !data.registrationEndsAt ||
      data.registrationEndsAt > data.registrationStartsAt,
    {
      message: "The end must be after the start",
      path: ["registrationEndsAt"],
    },
  );

export const registrationSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, "Enter your full name")
    .max(120, "Name is too long"),
  email: emailSchema,
  phone: phoneSchema,
  ticketCategoryId: z.uuid("Choose a ticket"),
});
