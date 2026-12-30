import "server-only";
import Stripe from "stripe";
import { getStudio, isUuid } from "./data";
import { emailEnabled, sendEmail } from "./email";
import { escapeHtml } from "./escape-html";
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
    .select("id, access_token, status, starts_at, price, customer_email, deposit, paid_at, stripe_session_id, stripe_payment_id, confirmation_sent_at, services(name), staff(name)")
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

/** Stripe's page for paying the deposit, or null when there is nothing left to pay. Check first that the visitor may open this booking. */
export async function openCheckout(id: string) {
  const [studio, booking] = await Promise.all([getStudio(), readBooking(id)]);
  if (!booking?.deposit || booking.paid_at || booking.status !== "confirmed" || new Date(booking.starts_at) <= new Date()) return null;

  const page = `${siteUrl()}/booked/${id}?token=${booking.access_token}`;
  // One payment page per booking, so that nobody pays twice from two tabs.
  if (booking.stripe_session_id) {
    const session = await retrieveSession(booking.stripe_session_id);
    if (session.status === "open" && session.url) return session.url;
    // Paid, or still being processed: the success page checks which. Only a failed payment gets a new page.
    if (session.status === "complete" && !hasFailed(session)) return `${page}&session_id=${session.id}`;
  }

  const session = await stripe().checkout.sessions.create(
    {
      mode: "payment",
      // Includes Apple Pay and Google Pay. Payments that complete later are handled too, if you add such methods.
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
      // Stripe fills in the ID. The page looks it up at Stripe and doesn't trust the address (confirmReturn).
      success_url: `${page}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: page,
    },
    // Two presses in the same instant get the same page.
    { idempotencyKey: `deposit-${id}-${booking.stripe_session_id ?? "first"}-${booking.starts_at}` },
  );
  await saveBooking(id, { stripe_session_id: session.id });
  return session.url;
}

/** After a booking is cancelled or moved, so an open payment page can't take money for it as it was. */
export async function closeCheckout(id: string) {
  const booking = await readBooking(id);
  if (!booking?.stripe_session_id || booking.paid_at) return;
  const session = await stripe().checkout.sessions.retrieve(booking.stripe_session_id);
  if (session.status === "open") await stripe().checkout.sessions.expire(session.id);
}

/** Reads the message Stripe sends. `body` must be the raw text, exactly as received. Throws when the signature shows it isn't from Stripe. */
export const readStripeEvent = (body: string, signature: string) =>
  stripe().webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!);

const retrieveSession = (id: string) => stripe().checkout.sessions.retrieve(id, { expand: ["payment_intent"] });

/** For a completed session from retrieveSession: a payment that was to complete later, and didn't. */
function hasFailed(session: Stripe.Checkout.Session) {
  const payment = session.payment_intent;
  return session.payment_status === "unpaid" && payment !== null && typeof payment === "object"
    && ["requires_payment_method", "canceled"].includes(payment.status);
}

const paymentId = (session: Stripe.Checkout.Session) =>
  typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? session.id;

/**
 * The only place that marks a booking as paid. The session must come from Stripe itself: a message with a checked
 * signature, or one we retrieved. Safe to repeat. Null when the session isn't paid or isn't for a booking.
 */
async function recordPayment(session: Stripe.Checkout.Session): Promise<"paid" | "mismatch" | null> {
  const id = session.metadata?.booking;
  if (!isUuid(id) || session.payment_status !== "paid") return null;
  const payment = paymentId(session);

  const [studio, booking] = await Promise.all([getStudio(), readBooking(id)]);
  if (!booking) {
    console.error(`Stripe payment ${payment} is for a booking that doesn't exist: ${id}`);
    return null;
  }
  const expected = booking.deposit ? toStripe(booking.deposit, studio.currency) : null;
  const currency = studio.currency.toLowerCase();
  if (expected === null || session.amount_total !== expected || session.currency !== currency) {
    console.error(`Booking ${id} is NOT marked as paid: ${payment} is ${session.amount_total} ${session.currency}, expected ${expected} ${currency}. Check it in Stripe.`);
    return "mismatch";
  }

  const { error } = await supabaseAsServer()
    .from("bookings")
    .update({ paid_at: new Date().toISOString(), stripe_payment_id: payment })
    .eq("id", id)
    .is("stripe_payment_id", null);
  if (error) throw new Error(error.message);
  return "paid";
}

/**
 * For the success page: asks Stripe about the session in the address. Check first that the visitor may open this booking.
 * Null when there is no payment for this booking to wait for, so the customer can still pay.
 */
export async function confirmReturn(id: string, sessionId: string): Promise<"paid" | "processing" | "mismatch" | null> {
  if (!/^cs_\w+$/.test(sessionId)) return null;
  try {
    const session = await retrieveSession(sessionId);
    if (session.metadata?.booking !== id || session.status !== "complete") return null;
    if (session.payment_status === "unpaid") return hasFailed(session) ? null : "processing";
    return await recordPayment(session); // the webhook sends the email
  } catch (error) {
    if (error instanceof Stripe.errors.StripeInvalidRequestError) return null; // no such session
    console.error("checking the payment failed:", error);
    return "processing"; // the page looks again, and the webhook still comes
  }
}

/** For the webhook: marks the booking as paid and emails the link. Safe to repeat: Stripe sends the same message again after an error. */
export async function settleDeposit(session: Stripe.Checkout.Session) {
  if ((await recordPayment(session)) !== "paid") return;
  const id = session.metadata!.booking;
  const payment = paymentId(session);

  const booking = await readBooking(id);
  if (!booking) return;
  if (booking.stripe_payment_id !== payment) return console.error(`Booking ${id} was paid twice. Refund ${payment} in Stripe.`);
  if (booking.status !== "confirmed") return console.error(`Booking ${id} was paid after it was cancelled. Consider refunding ${payment} in Stripe.`);
  if (booking.confirmation_sent_at) return;

  // The email on the booking comes first: whoever pays may be someone else.
  const to = booking.customer_email ?? session.customer_details?.email;
  if (!to) return console.error(`No email address to confirm booking ${id} to.`);

  const studio = await getStudio();
  const price = (amount: number) => formatPrice(amount, studio.currency);
  const link = `${siteUrl()}/booked/${id}?token=${booking.access_token}`;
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
