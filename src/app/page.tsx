import Link from "next/link";
import { getSession } from "@/lib/auth/session";

export default async function Home() {
  const session = await getSession();

  return (
    <main className="mx-auto w-full max-w-md p-6 text-center">
      <h1 className="mt-16 text-3xl font-semibold">Event Platform</h1>
      <p className="mt-3 text-gray-600">
        Sign up your organization and manage its events in one place.
      </p>

      <div className="mt-8 flex justify-center gap-3">
        {session ? (
          <Link
            href="/organization-dashboard"
            className="rounded-md bg-black px-4 py-2 text-white hover:bg-gray-800"
          >
            Go to dashboard
          </Link>
        ) : (
          <>
            <Link
              href="/sign-in"
              className="rounded-md bg-black px-4 py-2 text-white hover:bg-gray-800"
            >
              Sign in
            </Link>
            <Link
              href="/sign-up"
              className="rounded-md border border-gray-300 px-4 py-2 hover:bg-gray-50"
            >
              Sign up
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
