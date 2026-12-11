"use server";

import { hash } from "@node-rs/argon2";
import { z } from "zod";
import { signUpSchema } from "@/lib/validations/auth";

export type SignUpState = {
  errors?: Partial<Record<keyof z.infer<typeof signUpSchema>, string[]>>;
  values?: {
    orgName: string;
    description: string;
    email: string;
    phone: string;
  };
};

export async function signUp(
  prevState: SignUpState,
  formData: FormData,
): Promise<SignUpState> {
  const values = {
    orgName: formData.get("orgName")?.toString() ?? "",
    description: formData.get("description")?.toString() ?? "",
    email: formData.get("email")?.toString() ?? "",
    phone: formData.get("phone")?.toString() ?? "",
  };

  const result = signUpSchema.safeParse(Object.fromEntries(formData));

  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors, values };
  }

  const passwordHash = await hash(result.data.password);

  console.log("Hashed password for:", result.data.email);
  return {};
}
