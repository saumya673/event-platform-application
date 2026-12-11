export function FieldError({ messages }: { messages?: string[] }) {
  if (!messages) return null;
  return <p className="text-sm text-red-600">{messages[0]}</p>;
}
