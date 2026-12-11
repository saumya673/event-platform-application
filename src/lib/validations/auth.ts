import { z } from "zod";
import { emailSchema, phoneSchema } from "@/lib/validations/common";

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
    phone: phoneSchema,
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
