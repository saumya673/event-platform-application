"use server";

import { redirect } from "next/navigation";
import { hash } from "@node-rs/argon2";
import { DrizzleQueryError, eq } from "drizzle-orm";
import postgres from "postgres";
import { z } from "zod";
import { signInSchema, signUpSchema } from "@/lib/validations/auth";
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

export type SignInState = {
  error?: string;
  values?: { email: string };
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
        passwordHash,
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

  redirect("/sign-in?registered=successful");
}

export async function signIn(
  _prevState: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const values = { email: formData.get("email")?.toString() ?? "" };

  const result = signInSchema.safeParse(Object.fromEntries(formData));

  if (!result.success) {
    return { error: "Invalid email or password", values };
  }

  const [user] = await db
    .select({
      id: users.id,
      orgId: users.orgId,
      passwordHash: users.passwordHash,
    })
    .from(users)
    .where(eq(users.email, result.data.email));

  // TODO: verify the password (with the dummy hash), create the session
  console.log("Found user:", user?.id ?? "none");
  return { error: "Sign in isn't built yet", values };
}
