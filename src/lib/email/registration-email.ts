import "server-only";
import { dateTimeFormat } from "@/lib/events";
import { escapeHtml, sendEmail } from "@/lib/email/mailer";

type RegistrationEmail = {
  to: string;
  fullName: string;
  code: string;
  ticket: string;
  eventName: string;
  startsAt: Date;
  mode: string;
  venue: string;
  confirmationUrl: string;
  organizerEmail: string;
};

export async function sendRegistrationEmail(details: RegistrationEmail) {
  const when = dateTimeFormat.format(details.startsAt);
  const e = {
    name: escapeHtml(details.fullName),
    event: escapeHtml(details.eventName),
    ticket: escapeHtml(details.ticket),
    venue: escapeHtml(details.venue),
    url: escapeHtml(details.confirmationUrl),
  };

  await sendEmail({
    to: details.to,
    fromName: `${details.eventName} via Event Platform`,
    replyTo: details.organizerEmail,
    subject: `You're registered: ${details.eventName}`,
    text: [
      `Hi ${details.fullName},`,
      "",
      `You're registered for ${details.eventName}.`,
      "",
      `Registration ID: ${details.code}`,
      `Ticket: ${details.ticket}`,
      `When: ${when} (India time)`,
      `Where: ${details.mode}, ${details.venue}`,
      "",
      `View your registration: ${details.confirmationUrl}`,
      "",
      "Keep your registration ID. You may be asked for it at the event.",
      "Questions? Reply to this email to reach the organizer.",
    ].join("\n"),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; color: #111">
        <p>Hi ${e.name},</p>
        <p>You're registered for <strong>${e.event}</strong>.</p>
        <table style="border-collapse: collapse; margin: 16px 0">
          <tr><td style="padding: 4px 16px 4px 0; color: #666">Registration ID</td>
              <td style="padding: 4px 0; font-family: monospace; font-weight: bold">${details.code}</td></tr>
          <tr><td style="padding: 4px 16px 4px 0; color: #666">Ticket</td>
              <td style="padding: 4px 0">${e.ticket}</td></tr>
          <tr><td style="padding: 4px 16px 4px 0; color: #666">When</td>
              <td style="padding: 4px 0">${when} (India time)</td></tr>
          <tr><td style="padding: 4px 16px 4px 0; color: #666">Where</td>
              <td style="padding: 4px 0">${escapeHtml(details.mode)}, ${e.venue}</td></tr>
        </table>
        <p>
          <a href="${e.url}" style="display: inline-block; background: #111; color: #fff; padding: 10px 16px; border-radius: 6px; text-decoration: none">
            View your registration
          </a>
        </p>
        <p style="color: #666; font-size: 13px">
          Keep your registration ID. You may be asked for it at the event.
          Questions? Reply to this email to reach the organizer.
        </p>
      </div>
    `,
  });
}
