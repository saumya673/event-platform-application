import { SignInForm } from "@/components/auth/sign-in-form";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string }>;
}) {
  const { registered } = await searchParams;

  return (
    <main className="mx-auto w-full max-w-md p-6">
      {registered === "successful" && (
        <p className="mb-4 rounded-md bg-green-50 px-3 py-2 text-green-700">
          Registration successful, please sign in
        </p>
      )}
      <h1 className="mb-6 text-2xl font-semibold">Sign in</h1>
      <SignInForm />
    </main>
  );
}
