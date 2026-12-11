import { redirect } from "next/navigation";
import { EventForm } from "@/components/events/event-form";
import { getSession } from "@/lib/auth/session";

export default async function NewEventPage() {
  const session = await getSession();

  if (!session) {
    redirect("/sign-in");
  }

  return (
    <main className="mx-auto w-full max-w-2xl p-6">
      <h1 className="mb-6 text-2xl font-semibold">Create an event</h1>
      <EventForm />
    </main>
  );
}
