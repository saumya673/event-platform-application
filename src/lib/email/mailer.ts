import "server-only";
import nodemailer from "nodemailer";

const smtpUser = process.env.SMTP_USER;
const smtpPassword = process.env.SMTP_PASSWORD;

// Gmail SMTP with an app password (see README). Without the env vars,
// emails are skipped with a warning, so the app still runs locally.
const transporter =
  smtpUser && smtpPassword
    ? nodemailer.createTransport({
        service: "gmail",
        auth: { user: smtpUser, pass: smtpPassword },
      })
    : null;

type Email = {
  to: string;
  subject: string;
  html: string;
  text: string;
  // Shown as the sender's name; the address is always the platform's
  fromName?: string;
  // Where the recipient's "Reply" goes, e.g. the event organizer
  replyTo?: string;
};

export async function sendEmail({ fromName, ...email }: Email) {
  if (!transporter || !smtpUser) {
    console.warn(
      `Email not sent to ${email.to}: SMTP_USER and SMTP_PASSWORD are not set`,
    );
    return;
  }

  await transporter.sendMail({
    // An object, not a "Name <address>" string: nodemailer then quotes the
    // name safely, even if an event name contains quotes or < >
    from: { name: fromName ?? "Event Platform", address: smtpUser },
    ...email,
  });
}

// User input (names, event titles) goes into the HTML, so escape it:
// otherwise a name like <script> or <a href=...> would become real HTML
export function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
