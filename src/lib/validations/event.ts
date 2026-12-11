import { z } from "zod";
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
    category: requiredText("Category", 60),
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
