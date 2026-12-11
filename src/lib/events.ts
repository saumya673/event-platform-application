// Times are entered in India time (see README: India-only scope)
export function toTimestamp(date: string, time: string): Date {
  return new Date(`${date}T${time}:00+05:30`);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
