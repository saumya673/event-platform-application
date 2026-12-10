import { z } from "zod";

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
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email("Enter a valid email")),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9 -]{7,20}$/, "Enter a valid phone number"),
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
