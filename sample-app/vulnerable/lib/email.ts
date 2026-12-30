import "server-only";
import nodemailer from "nodemailer";

type Email = { to: string; from: string; subject: string; text: string; html: string };

export const emailEnabled = () => Boolean((process.env.SMTP_URL && process.env.EMAIL_FROM) || process.env.MAILPIT_URL);

/** Throws when the email wasn't accepted. `from` is the name shown as the sender. */
export async function sendEmail({ to, from, subject, text, html }: Email) {
  if (process.env.SMTP_URL && process.env.EMAIL_FROM) {
    const transport = nodemailer.createTransport(process.env.SMTP_URL);
    await transport.sendMail({ to, from: { name: from, address: process.env.EMAIL_FROM }, subject, text, html });
    return;
  }
  // On your own machine: the local Supabase inbox. Its CLI writes MAILPIT_URL to .env.local.
  const response = await fetch(`${process.env.MAILPIT_URL}/api/v1/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ To: [{ Email: to }], From: { Name: from, Email: "studio@example.com" }, Subject: subject, Text: text, HTML: html }),
  });
  if (!response.ok) throw new Error(`Mailpit answered ${response.status}`);
}

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
