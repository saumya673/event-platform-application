import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email"));

// India only for now (see README): store with the country code
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\d{10}$/, "Enter a 10-digit phone number")
  .transform((number) => `+91${number}`);
