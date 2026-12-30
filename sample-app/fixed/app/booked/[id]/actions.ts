"use server";

import { redirect } from "next/navigation";
import { getBooking, isUuid } from "@/lib/data";
import { depositsEnabled, openCheckout } from "@/lib/deposits";

export type PayState = { error?: string };

export async function payDeposit(_: PayState, form: FormData): Promise<PayState> {
  const id = form.get("id");
  const token = form.get("token");
  if (!isUuid(id) || !depositsEnabled()) return { error: "This deposit can't be paid online right now. Please contact the studio." };
  // The payment code uses the secret key, so this checks the link's token, or the account, first.
  if (!(await getBooking(id, token))) return { error: "We couldn't find that booking. Please open it from your link again." };
  let url: string | null;
  try {
    url = await openCheckout(id);
  } catch (error) {
    console.error("opening the payment page failed:", error);
    return { error: "We couldn't open the payment page. You haven't been charged. Please try again." };
  }
  redirect(url ?? `/booked/${id}${isUuid(token) ? `?token=${token}` : ""}`);
}
