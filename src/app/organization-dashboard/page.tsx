import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db/postgres";
import { organizations } from "@/db/postgres/schema";
import { signOut } from "@/lib/actions/auth";
import { getSession } from "@/lib/auth/session";

export default async function OrganizationDashboardPage() {
  const session = await getSession();

  if (!session) {
    redirect("/sign-in");
  }

  const [org] = await db
    .select({
      name: organizations.name,
      description: organizations.description,
    })
    .from(organizations)
    .where(eq(organizations.id, session.orgId));

  if (!org) {
    redirect("/sign-in");
  }

  return (
    <main className="mx-auto w-full max-w-3xl p-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">Event Platform</p>
        <form action={signOut}>
          <button
            type="submit"
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50"
          >
            Logout
          </button>
        </form>
      </div>
      <h1 className="mt-1 text-2xl font-semibold">{org.name}</h1>
      <p className="mt-2 text-gray-600">{org.description}</p>

      <section className="mt-8 rounded-md border border-dashed border-gray-300 p-6 text-center text-gray-500">
        No events yet
      </section>
    </main>
  );
}
