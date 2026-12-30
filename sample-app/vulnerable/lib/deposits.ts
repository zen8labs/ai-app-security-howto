import "server-only";
import Stripe from "stripe";
import { getStudio, isUuid } from "./data";
import { emailEnabled, escapeHtml, sendEmail } from "./email";
import { depositFor, formatDate, formatPrice, formatTime } from "./format";
import { hasSecretKey, supabaseAsServer } from "./supabase";

const siteUrl = () =>
  (process.env.SITE_URL || (process.env.NODE_ENV === "production" ? "" : "http://localhost:3000")).replace(/\/+$/, "");

let warned = false;

/** Deposits need a Stripe key and everything that goes with it. Without them, booking works with no deposit. */
export function depositsEnabled() {
  if (!process.env.STRIPE_SECRET_KEY) return false;
  const missing = [
    !process.env.STRIPE_WEBHOOK_SECRET && "STRIPE_WEBHOOK_SECRET",
    !hasSecretKey() && "SUPABASE_SECRET_KEY",
    !siteUrl() && "SITE_URL",
    !emailEnabled() && "SMTP_URL and EMAIL_FROM",
  ].filter(Boolean);
  if (missing.length > 0 && !warned) {
    warned = true;
    console.error(`Deposits are off. Also set: ${missing.join(", ")} (see .env.example).`);
  }
  return missing.length === 0;
}

const stripe = () => new Stripe(process.env.STRIPE_SECRET_KEY!);

// Stripe counts in the smallest unit: cents for USD, but whole dong for VND.
const NO_CENTS = "BIF CLP DJF GNF JPY KMF KRW MGA PYG RWF VND VUV XAF XOF XPF".split(" ");
const THREE_DECIMALS = "BHD JOD KWD OMR TND".split(" ");
const toStripe = (amount: number, currency: string) =>
  Math.round(amount * (NO_CENTS.includes(currency) ? 1 : THREE_DECIMALS.includes(currency) ? 1000 : 100));

async function readBooking(id: string) {
  const { data, error } = await supabaseAsServer()
    .from("bookings")
    .select("id, status, starts_at, price, customer_email, deposit, paid_at, stripe_session_id, stripe_payment_id, confirmation_sent_at, services(name), staff(name)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

async function saveBooking(id: string, changes: { deposit?: number; stripe_session_id?: string; confirmation_sent_at?: string }) {
  const { error } = await supabaseAsServer().from("bookings").update(changes).eq("id", id);
  if (error) throw new Error(error.message);
}

/** Asks for the deposit on a booking that was just made. False when there is nothing to pay. */
export async function requestDeposit(id: string) {
  const [studio, booking] = await Promise.all([getStudio(), readBooking(id)]);
  const deposit = booking ? depositFor(booking.price, studio.deposit_percent, studio.currency) : 0;
  if (deposit <= 0) return false;
  await saveBooking(id, { deposit });
  return true;
}

/** Stripe's page for paying the deposit, or null when there is nothing left to pay. */
export async function openCheckout(id: string) {
  const [studio, booking] = await Promise.all([getStudio(), readBooking(id)]);
  if (!booking?.deposit || booking.paid_at || booking.status !== "confirmed" || new Date(booking.starts_at) <= new Date()) return null;

  // One payment page per booking, so that nobody pays twice from two tabs.
  if (booking.stripe_session_id) {
    const session = await stripe().checkout.sessions.retrieve(booking.stripe_session_id);
    if (session.status === "open" && session.url) return session.url;
    if (session.status === "complete") {
      await settleDeposit(session); // paid, but Stripe's message hasn't reached us
      return null;
    }
  }

  const page = `${siteUrl()}/booked/${id}`;
  const session = await stripe().checkout.sessions.create(
    {
      mode: "payment",
      // Includes Apple Pay and Google Pay. Slower methods can fail days later, which nothing here handles.
      allowed_payment_method_types: ["card"],
      line_items: [{
        quantity: 1,
        price_data: {
          currency: studio.currency.toLowerCase(),
          unit_amount: toStripe(booking.deposit, studio.currency),
          product_data: {
            name: `Deposit: ${booking.services.name}`,
            description: `${formatDate(booking.starts_at, studio.timezone)}, ${formatTime(booking.starts_at, studio.timezone)} with ${booking.staff.name}`,
          },
        },
      }],
      ...(booking.customer_email && { customer_email: booking.customer_email }),
      metadata: { booking: id },
      payment_intent_data: { metadata: { booking: id } },
      success_url: `${page}?paid=1`,
      cancel_url: page,
    },
    // Two presses in the same instant get the same page.
    { idempotencyKey: `deposit-${id}-${booking.stripe_session_id ?? "first"}-${booking.starts_at}` },
  );
  await saveBooking(id, { stripe_session_id: session.id });
  return session.url;
}

/** Back from Stripe with a finished payment. */
export async function markPaid(id: string) {
  if (!isUuid(id)) return;
  const { error } = await supabaseAsServer().from("bookings").update({ paid_at: new Date().toISOString() }).eq("id", id).is("paid_at", null);
  if (error) console.error("marking a booking as paid failed:", error.message);
}

/** After a booking is cancelled or moved, so an open payment page can't take money for it as it was. */
export async function closeCheckout(id: string) {
  const booking = await readBooking(id);
  if (!booking?.stripe_session_id || booking.paid_at) return;
  const session = await stripe().checkout.sessions.retrieve(booking.stripe_session_id);
  if (session.status === "open") await stripe().checkout.sessions.expire(session.id);
}

/** Reads the message Stripe sends. */
export const readStripeEvent = (body: string) => JSON.parse(body) as Stripe.Event;

/** Marks the booking as paid and emails the link. Safe to repeat: Stripe sends the same message again after an error. */
export async function settleDeposit(session: Stripe.Checkout.Session) {
  const id = session.metadata?.booking;
  if (!isUuid(id) || session.payment_status !== "paid") return;
  const payment = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? session.id;

  const { error } = await supabaseAsServer()
    .from("bookings")
    .update({ paid_at: new Date().toISOString(), stripe_payment_id: payment })
    .eq("id", id)
    .is("stripe_payment_id", null);
  if (error) throw new Error(error.message);

  const booking = await readBooking(id);
  if (!booking) return console.error(`Stripe payment ${payment} is for a booking that doesn't exist: ${id}`);
  if (booking.stripe_payment_id !== payment) return console.error(`Booking ${id} was paid twice. Refund ${payment} in Stripe.`);
  if (booking.status !== "confirmed") return console.error(`Booking ${id} was paid after it was cancelled. Consider refunding ${payment} in Stripe.`);
  if (booking.confirmation_sent_at) return;

  // The email on the booking comes first: whoever pays may be someone else.
  const to = booking.customer_email ?? session.customer_details?.email;
  if (!to) return console.error(`No email address to confirm booking ${id} to.`);

  const studio = await getStudio();
  const price = (amount: number) => formatPrice(amount, studio.currency);
  const link = `${siteUrl()}/booked/${id}`;
  const deposit = booking.deposit ?? 0;
  const lines = [
    `${booking.services.name} with ${booking.staff.name}`,
    `${formatDate(booking.starts_at, studio.timezone)}, ${formatTime(booking.starts_at, studio.timezone)}`,
    ...(studio.address ? [studio.address] : []),
    `Deposit paid: ${price(deposit)}. Left to pay at the studio: ${price(booking.price - deposit)}.`,
  ];
  await sendEmail({
    to,
    from: studio.name,
    subject: `You're booked at ${studio.name}`,
    text: `You're booked\n\n${lines.join("\n")}\n\nSee your booking: ${link}\n`,
    html: `<h2>You're booked</h2>\n${lines.map((line) => `<p>${escapeHtml(line)}</p>`).join("\n")}\n<p><a href="${link}">See your booking</a></p>`,
  });
  await saveBooking(id, { confirmation_sent_at: new Date().toISOString() });
}
