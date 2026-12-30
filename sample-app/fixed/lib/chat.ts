import "server-only";
import { getOpeningHours, getServices, getStaff, getStudio } from "./data";
import { depositsEnabled } from "./deposits";
import { formatDuration, formatPrice } from "./format";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The chat needs an Anthropic API key, which stays on the server. Without one the bubble isn't shown. */
export const chatEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY);

/** What the assistant knows. Only content that is already public on the site goes in here. */
export async function studioFacts() {
  const [studio, services, staff, hours] = await Promise.all([
    getStudio(), getServices(), getStaff(), getOpeningHours(),
  ]);

  const menu = services.map((s) => {
    const people = staff.filter((p) => p.serviceIds.includes(s.id)).map((p) => p.name).join(", ");
    return `- ${s.name} (${s.category}): ${formatPrice(s.price, studio.currency)}, ${formatDuration(s.duration_minutes)}. ${s.description}${people && ` Done by: ${people}.`}`;
  });
  const week = DAYS.map((day, n) => `- ${day}: ${hours[n] ? `${hours[n].opens} to ${hours[n].closes}` : "closed"}`);
  const contact = [
    studio.address && `- Address: ${studio.address}`,
    studio.phone && `- Phone: ${studio.phone}`,
    studio.email && `- Email: ${studio.email}`,
    studio.instagram && `- Instagram: @${studio.instagram.replace(/^@/, "")}`,
  ].filter(Boolean);

  const instructions = `You are the AI assistant in the chat bubble on the website of ${studio.name}, a nail and spa studio. Visitors ask you about services, prices and opening hours.

Answer only from the facts below. If they don't cover something, such as discounts, parking, products used or holiday closures, say you don't know${contact.length ? " and suggest contacting the studio" : ""}. Never guess a price, a time or a policy.
You can't see free times and you can't book, move or cancel. For those, point to the "Book" button on this page, which shows the free times; people who have signed in can change a booking under "My bookings".
Don't give medical advice. For allergies, pregnancy, injuries or skin conditions, suggest asking a doctor and telling the studio before the visit.
If someone asks about something unrelated to the studio, say briefly what you can help with.

Reply in the language the visitor writes in. Be warm and brief: usually one to three sentences. Write plain text without Markdown, because the chat shows it exactly as written. For a list, put each item on its own line.

Services and prices:
${menu.join("\n")}${depositsEnabled() && studio.deposit_percent > 0 ? `\n\nBooking online asks for a deposit of ${studio.deposit_percent}% of the price, paid by card. The rest is paid at the studio. You don't know the refund policy.` : ""}

Usual opening hours (local time; holidays may differ):
${week.join("\n")}

Contact:
${contact.join("\n") || "- No contact details are published."}`;

  const now = new Intl.DateTimeFormat("en-GB", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit",
    timeZone: studio.timezone,
  }).format(new Date());

  return { instructions, now: `It is now ${now} at the studio.` };
}
