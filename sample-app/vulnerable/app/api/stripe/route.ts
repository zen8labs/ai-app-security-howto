import { depositsEnabled, readStripeEvent, settleDeposit } from "@/lib/deposits";

/** Stripe calls this when a deposit is paid. After an error it tries again, for up to three days. */
export async function POST(request: Request) {
  if (!depositsEnabled()) return new Response("Deposits are off", { status: 503 });

  let event;
  try {
    event = readStripeEvent(await request.text());
  } catch {
    return new Response("Bad message", { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    try {
      await settleDeposit(event.data.object);
    } catch (error) {
      console.error("recording a deposit failed:", error);
      return new Response("Try again", { status: 500 });
    }
  }
  return new Response("OK");
}
