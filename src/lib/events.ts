// Times are entered in India time (see README: India-only scope)
export function toTimestamp(date: string, time: string): Date {
  return new Date(`${date}T${time}:00+05:30`);
}

export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 60)
    .replace(/^-+|-+$/g, "");
}
