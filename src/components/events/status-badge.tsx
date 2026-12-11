import type { EventStatus } from "@/lib/events";

const styles: Record<EventStatus, string> = {
  draft: "bg-gray-100 text-gray-700",
  published: "bg-green-100 text-green-800",
  closed: "bg-amber-100 text-amber-800",
  cancelled: "bg-red-100 text-red-700",
};

export function StatusBadge({ status }: { status: EventStatus }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs capitalize ${styles[status]}`}
    >
      {status}
    </span>
  );
}
