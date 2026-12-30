import { depositsEnabled, readStripeEvent, settleDeposit } from "@/lib/deposits";

/** Stripe calls this when a deposit is paid. After an error it tries again, for up to three days. */
export async function POST(request: Request) {
  if (!depositsEnabled()) return new Response("Deposits are off", { status: 503 });

  let event;
  try {
    event = readStripeEvent(await request.text(), request.headers.get("stripe-signature") ?? "");
  } catch (error) {
    // Usually STRIPE_WEBHOOK_SECRET belongs to another endpoint. Fix that; never skip this check.
    console.error("Stripe signature check failed:", error instanceof Error ? error.message : error);
    return new Response("Bad message", { status: 400 });
  }

  // "completed" can come before the money does. Then "async_payment_succeeded" or "async_payment_failed" follows,
  // up to days later. settleDeposit ignores a session that isn't paid yet.
  if (event.type === "checkout.session.async_payment_failed") {
    console.error(`The deposit payment for booking ${event.data.object.metadata?.booking} failed. The customer can pay again from its page.`);
  }
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    try {
      await settleDeposit(event.data.object);
    } catch (error) {
      console.error("recording a deposit failed:", error);
      return new Response("Try again", { status: 500 });
    }
  }
  return new Response("OK");
}
