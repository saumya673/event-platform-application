import { z } from "zod";

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email"));

export const signUpSchema = z
  .object({
    orgName: z
      .string()
      .trim()
      .min(1, "Organization name is required")
      .max(100, "Organization name is too long"),
    description: z
      .string()
      .trim()
      .min(1, "Description is required")
      .max(500, "Description is too long"),
    email: emailSchema,
    phone: z
      .string()
      .trim()
      .regex(/^\d{10}$/, "Enter a 10-digit phone number")
      // India only for now (see README): store with the country code
      .transform((number) => `+91${number}`),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be at most 128 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password").max(128),
});
