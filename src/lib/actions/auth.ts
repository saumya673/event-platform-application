"use server";

import { hash } from "@node-rs/argon2";
import { DrizzleQueryError } from "drizzle-orm";
import postgres from "postgres";
import { z } from "zod";
import { signUpSchema } from "@/lib/validations/auth";
import { db } from "@/db";
import { organizations, users } from "@/db/schema";

export type SignUpState = {
  errors?: Partial<Record<keyof z.infer<typeof signUpSchema>, string[]>>;
  values?: {
    orgName: string;
    description: string;
    email: string;
    phone: string;
  };
};

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof DrizzleQueryError &&
    error.cause instanceof postgres.PostgresError &&
    error.cause.code === "23505"
  );
}

export async function signUp(
  _prevState: SignUpState,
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

  try {
    await db.transaction(async (tx) => {
      const [org] = await tx
        .insert(organizations)
        .values({
          name: result.data.orgName,
          description: result.data.description,
        })
        .returning({ id: organizations.id });

      await tx.insert(users).values({
        orgId: org.id,
        email: result.data.email,
        phone: result.data.phone,
        passwordHash: passwordHash,
      });
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        errors: { email: ["This email is already registered"] },
        values,
      };
    }
    throw error;
  }

  return {};
}
